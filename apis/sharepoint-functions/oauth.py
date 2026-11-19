"""OAuth core for SharePoint connection setup.

This module is the only place that coordinates Microsoft authorization flows,
single-use Firestore transactions and Phase 13 token envelopes. It never
imports MSAL or Graph at module scope: those adapters are resolved lazily and
can be injected in tests. No secret, code, state, nonce, PKCE verifier or
serialized cache ever reaches a response, a URL or a log line.
"""
from __future__ import annotations

import hashlib
import json
import logging
import secrets
from collections.abc import Mapping
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import parse_qs, urlsplit

import config
import crypto
import logging_utils
import responses
from responses import ErrorKind
from stores import sharepoint_store

logger = logging.getLogger(__name__)

_QUERY_CREDENTIAL_KEYS = ("code", "state", "id_token", "session_state", "code_verifier")

OAUTH_TRANSACTION_TTL_SECONDS = 600
OAUTH_CALLBACK_PATH = "/settings"
MSAL_CACHE_PURPOSE = "msal-cache-v1"
OAUTH_STATUS_PENDING = "pending"
OAUTH_STATUS_CONSUMED = "consumed"
SHAREPOINT_CONNECTION_FIELD = "sharepointConnection"
CONNECTION_STATUS_CONNECTED = "connected"

_AUTHORITY_HOSTS = frozenset({"login.microsoftonline.com"})


class OAuthError(Exception):
    """Base class for OAuth failures. Messages are sanitized codes only."""


class OAuthFlowError(OAuthError):
    """The authorization flow could not be started safely."""


class OAuthValidationError(OAuthError):
    """The callback failed one or more required validations."""


def _hash(value: str) -> str:
    if not isinstance(value, str) or not value:
        raise OAuthError("invalid_hash_input")
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _timestamp(moment: datetime | None = None) -> str:
    current = moment or datetime.now(timezone.utc)
    return current.isoformat().replace("+00:00", "Z")


def _default_msal() -> Any:
    # Resolved lazily so tests never import MSAL and main.py never imports it.
    import msal_client

    return msal_client


def _default_graph() -> Any:
    import graph_client

    return graph_client


def _validate_authorization_url(value: Any) -> str:
    if not isinstance(value, str) or not value:
        raise OAuthFlowError("invalid_authorization_url")
    parsed = urlsplit(value)
    if parsed.scheme != "https" or parsed.hostname not in _AUTHORITY_HOSTS:
        raise OAuthFlowError("invalid_authorization_url")
    return value


class _FirestoreOAuthStore:
    """Default store: transaction collection plus the existing repository writes."""

    def __init__(self, repository: Any | None = None) -> None:
        self._repo = repository if repository is not None else sharepoint_store.SharePointStore()

    @property
    def _db(self) -> Any:
        return self._repo._db

    def create_transaction(
        self, company_id: str, state_hash: str, document: Mapping[str, Any]
    ) -> dict[str, Any]:
        stored = dict(document)
        stored[sharepoint_store.TENANT_FIELD] = company_id
        self._db.collection(sharepoint_store.COL_OAUTH_TRANSACTIONS).document(state_hash).set(
            stored
        )
        return stored

    def get_transaction(self, state_hash: str) -> dict[str, Any] | None:
        snapshot = (
            self._db.collection(sharepoint_store.COL_OAUTH_TRANSACTIONS)
            .document(state_hash)
            .get()
        )
        if not getattr(snapshot, "exists", False):
            return None
        data = snapshot.to_dict()
        return dict(data) if isinstance(data, Mapping) else {}

    def get_connection(self, company_id: str) -> dict[str, Any] | None:
        try:
            return self._repo.get_settings(company_id)
        except sharepoint_store.NotFoundError:
            return None

    def consume_transaction(self, state_hash: str, consumed_at: str) -> dict[str, Any] | None:
        from firebase_admin import firestore

        @firestore.transactional
        def _consume(transaction: Any) -> dict[str, Any] | None:
            reference = (
                self._db.collection(sharepoint_store.COL_OAUTH_TRANSACTIONS)
                .document(state_hash)
            )
            snapshot = transaction.get(reference)
            if not getattr(snapshot, "exists", False):
                return None
            data = snapshot.to_dict()
            if not isinstance(data, Mapping) or data.get("status") != OAUTH_STATUS_PENDING:
                return None
            transaction.update(
                reference, {"status": OAUTH_STATUS_CONSUMED, "consumedAt": consumed_at}
            )
            return dict(data)

        return _consume(self._db.transaction())

    def save_token_envelope(
        self, company_id: str, purpose: str, envelope: Mapping[str, Any]
    ) -> dict[str, Any]:
        return self._repo.save_token_envelope(company_id, purpose, envelope)

    def save_settings(self, company_id: str, payload: Mapping[str, Any]) -> dict[str, Any]:
        return self._repo.save_settings(company_id, payload)


def start_oauth_flow(
    ctx: Any,
    settings: config.SharePointSettings | None = None,
    store: Any | None = None,
    msal_module: Any | None = None,
) -> str:
    """Create a short-lived, single-use transaction and return the HTTPS URL.

    The returned URL is the only value safe for the browser. State, nonce and
    the MSAL flow (including the PKCE verifier) stay in Firestore; the client
    secret is resolved only inside the isolated MSAL adapter.
    """
    settings = settings if settings is not None else config.get_settings()
    settings.require_identifiers()
    adapter = msal_module if msal_module is not None else _default_msal()
    repository = store if store is not None else _FirestoreOAuthStore()

    state = secrets.token_urlsafe(32)
    nonce = secrets.token_urlsafe(32)
    flow = adapter.initiate_auth_code_flow(settings, state, nonce)
    if not isinstance(flow, Mapping):
        raise OAuthFlowError("invalid_flow")

    authorization_url = _validate_authorization_url(flow.get("auth_uri"))
    state_hash = _hash(state)
    now = datetime.now(timezone.utc)
    document: dict[str, Any] = {
        "uid": ctx.uid,
        sharepoint_store.TENANT_FIELD: ctx.company_id,
        "stateHash": state_hash,
        "nonceHash": _hash(nonce),
        "flow": dict(flow),
        "status": OAUTH_STATUS_PENDING,
        "createdAt": _timestamp(now),
        "expiresAt": _timestamp(now + timedelta(seconds=OAUTH_TRANSACTION_TTL_SECONDS)),
    }
    repository.create_transaction(ctx.company_id, state_hash, document)
    return authorization_url


def _nonempty(value: Any) -> str:
    return value.strip() if isinstance(value, str) and value.strip() else ""


def extract_form_fields(request: Any) -> dict[str, str]:
    """Read a Microsoft ``form_post`` body without trusting the query string."""
    args = getattr(request, "args", None)
    if isinstance(args, Mapping) and any(key in args for key in _QUERY_CREDENTIAL_KEYS):
        raise OAuthValidationError("query_credentials_rejected")

    form = getattr(request, "form", None)
    if isinstance(form, Mapping) and form:
        return {str(key): str(value) for key, value in form.items()}

    getter = getattr(request, "get_data", None)
    raw = getter(as_text=True) if callable(getter) else getattr(request, "body", b"")
    if isinstance(raw, bytes):
        raw = raw.decode("utf-8", errors="replace")
    if not isinstance(raw, str) or not raw.strip():
        return {}
    parsed = parse_qs(raw, keep_blank_values=True)
    return {key: values[0] for key, values in parsed.items() if values}


def _https_response(status: int, body: Any, headers: Mapping[str, str], mimetype: str) -> Any:
    from firebase_functions.https.https_fn import Response

    return Response(json.dumps(body), status=status, headers=dict(headers), mimetype=mimetype)


def _private_error(kind: ErrorKind, status: int | None = None) -> Any:
    code, body, headers = responses.private_error(kind, status=status)
    return _https_response(code, body, headers, "application/json")


def private_redirect(path: str = OAUTH_CALLBACK_PATH) -> Any:
    """Fixed local redirect: no query, fragment, credential or identity data."""
    headers = dict(responses.PRIVATE_NO_STORE_HEADERS)
    headers["location"] = path
    return _https_response(302, "", headers, "text/plain")


def _log_callback_outcome(outcome: str, status: int, error_kind: str | None = None) -> None:
    fields: dict[str, Any] = {
        "endpoint": "sharepoint_oauth_callback",
        "outcome": outcome,
        "status": status,
    }
    if error_kind is not None:
        fields["error_kind"] = error_kind
    logging_utils.log_event(logger, "sharepoint_oauth_callback", **fields)


def _refuse(outcome: str, *, status: int = 400) -> Any:
    """Emit a sanitized refusal with allow-listed log fields only."""
    kind = ErrorKind.INTERNAL if status >= 500 else ErrorKind.INVALID_REQUEST
    _log_callback_outcome(outcome, status, kind.value)
    return _private_error(kind, status=status)


def handle_oauth_callback(
    form_fields: Mapping[str, str],
    settings: config.SharePointSettings | None = None,
    store: Any | None = None,
    msal_module: Any | None = None,
    graph_module: Any | None = None,
) -> Any:
    """Validate the protocol response atomically, then complete the binding.

    ``graph_module`` is part of the shared adapter contract; it is used by the
    success path in the next task. No request value is ever logged or echoed.
    """
    settings = settings if settings is not None else config.get_settings()
    try:
        settings.require_identifiers()
    except config.ConfigurationError:
        return _refuse("configuration_unavailable", status=500)

    if not isinstance(form_fields, Mapping):
        return _refuse("invalid_form")
    code = _nonempty(form_fields.get("code"))
    state = _nonempty(form_fields.get("state"))
    if not code or not state:
        return _refuse("missing_fields")

    repository = store if store is not None else _FirestoreOAuthStore()
    adapter = msal_module if msal_module is not None else _default_msal()

    state_hash = _hash(state)
    transaction = repository.get_transaction(state_hash)
    if not isinstance(transaction, Mapping):
        return _refuse("state_unknown")
    if transaction.get("stateHash") != state_hash:
        return _refuse("state_mismatch")
    if transaction.get("status") != OAUTH_STATUS_PENDING:
        return _refuse("transaction_consumed")

    expires_at = _nonempty(transaction.get("expiresAt"))
    try:
        deadline = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
    except (AttributeError, ValueError):
        return _refuse("expired")
    if deadline <= datetime.now(timezone.utc):
        return _refuse("expired")

    uid = _nonempty(transaction.get("uid"))
    company_id = _nonempty(transaction.get(sharepoint_store.TENANT_FIELD))
    if not uid or not company_id:
        return _refuse("binding_invalid")
    connection = repository.get_connection(company_id)
    if isinstance(connection, Mapping):
        existing = connection.get(SHAREPOINT_CONNECTION_FIELD)
        if isinstance(existing, Mapping):
            expected_uid = _nonempty(existing.get("firebaseUid"))
            expected_company = _nonempty(connection.get(sharepoint_store.TENANT_FIELD))
            if (expected_uid and expected_uid != uid) or (
                expected_company and expected_company != company_id
            ):
                return _refuse("binding_mismatch")

    flow = transaction.get("flow")
    if not isinstance(flow, Mapping):
        return _refuse("flow_invalid")

    consumed = repository.consume_transaction(state_hash, _timestamp())
    if consumed is None:
        return _refuse("replayed")

    redemption = adapter.redeem_auth_code(
        dict(flow), {"code": code, "state": state}, settings
    )
    if not isinstance(redemption, Mapping) or "error" in redemption:
        return _refuse("redemption_failed")
    access_token = _nonempty(redemption.get("access_token"))
    claims = redemption.get("id_token_claims")
    if not access_token or not isinstance(claims, Mapping):
        return _refuse("redemption_invalid")

    claim_nonce = _nonempty(claims.get("nonce"))
    if not claim_nonce or _hash(claim_nonce) != transaction.get("nonceHash"):
        return _refuse("nonce_mismatch")
    if _nonempty(claims.get("tid")) not in settings.ms_allowed_tenant_ids:
        return _refuse("tenant_not_allowed")
    if not _nonempty(claims.get("oid")):
        return _refuse("identity_invalid")

    object_id = _nonempty(claims.get("oid"))
    tenant_id = _nonempty(claims.get("tid"))

    graph = graph_module if graph_module is not None else _default_graph()
    try:
        profile = graph.get_me(access_token)
    except Exception as exc:
        if getattr(exc, "code", None) != "graph_http_403":
            return _refuse("graph_unavailable")
        # D-05 is sovereign: Graph may lack User.Read, so derive the display
        # email from the already-verified ID-token claims. No scope widening.
        profile = None
    if isinstance(profile, Mapping):
        account_email = _nonempty(profile.get("mail")) or _nonempty(
            profile.get("userPrincipalName")
        )
    else:
        account_email = ""
    if not account_email:
        account_email = _nonempty(claims.get("preferred_username")) or _nonempty(
            claims.get("email")
        )

    serialized_cache = _nonempty(redemption.get("serialized_cache"))
    if not serialized_cache:
        return _refuse("cache_unavailable")
    try:
        envelope = crypto.encrypt_blob(
            serialized_cache,
            company_id,
            MSAL_CACHE_PURPOSE,
            settings.active_crypto_key_version,
        )
    except (crypto.CryptoError, config.ConfigurationError):
        return _refuse("encryption_failed", status=500)

    prior_connection = (
        connection.get(SHAREPOINT_CONNECTION_FIELD)
        if isinstance(connection, Mapping)
        else None
    )
    binding = dict(prior_connection) if isinstance(prior_connection, Mapping) else {}
    binding.update(
        {
            "enabled": True,
            "status": CONNECTION_STATUS_CONNECTED,
            "firebaseUid": uid,
            "msObjectId": object_id,
            "msTenantId": tenant_id,
            "accountEmail": account_email,
            "connectedAt": _timestamp(),
        }
    )
    try:
        repository.save_token_envelope(company_id, MSAL_CACHE_PURPOSE, envelope.to_dict())
        repository.save_settings(
            company_id, {SHAREPOINT_CONNECTION_FIELD: binding}
        )
    except Exception:
        return _refuse("persistence_failed", status=500)

    _log_callback_outcome("success", 302)
    return private_redirect()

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
CONNECTION_STATUS_DISABLED = "disabled"
CONNECTION_STATUS_DISCONNECTED = "disconnected"
CONNECTION_STATUS_CONNECTED = "connected"
CONNECTION_STATUS_PROBLEMS = "problems"
CONNECTION_STATUSES = (
    "disabled",
    "disconnected",
    "connected",
    "syncing",
    CONNECTION_STATUS_PROBLEMS,
)
STATUS_RECONNECT_REASON = "reconnect_required"

# Only these MSAL codes prove the cached refresh credential can no longer be
# used. Anything else is transport noise and must not reclassify the binding.
_TOKEN_FAILURE_CODES = frozenset(
    {"invalid_grant", "expired_token", "consent_required", "interaction_required"}
)

_AUTHORITY_HOSTS = frozenset({"login.microsoftonline.com"})


class OAuthError(Exception):
    """Base class for OAuth failures. Messages are sanitized codes only."""


class OAuthFlowError(OAuthError):
    """The authorization flow could not be started safely."""


class OAuthValidationError(OAuthError):
    """The callback failed one or more required validations."""


class DelegatedTokenError(OAuthError):
    """No backend-owned delegated Graph token is available."""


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

        # The document is deleted inside the same transaction: a consumed
        # marker would keep the raw MSAL state/nonce/PKCE verifier on disk.
        # consumed_at stays in the shared signature for callers but is not
        # persisted once the document is gone.
        _ = consumed_at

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
            transaction.delete(reference)
            return dict(data)

        return _consume(self._db.transaction())

    def save_token_envelope(
        self, company_id: str, purpose: str, envelope: Mapping[str, Any]
    ) -> dict[str, Any]:
        return self._repo.save_token_envelope(company_id, purpose, envelope)

    def get_token_envelope(self, company_id: str, purpose: str) -> dict[str, Any] | None:
        try:
            return self._repo.get_token_envelope(company_id, purpose)
        except sharepoint_store.NotFoundError:
            return None

    def delete_token_envelope(self, company_id: str, purpose: str) -> None:
        doc_id = sharepoint_store.SharePointStore._doc_id(company_id, purpose)
        self._db.collection(sharepoint_store.COL_TOKENS).document(doc_id).delete()

    def save_settings(self, company_id: str, payload: Mapping[str, Any]) -> dict[str, Any]:
        return self._repo.save_settings(company_id, payload)


FirestoreOAuthStore = _FirestoreOAuthStore


def _connection_text(value: Any) -> str | None:
    return value.strip() if isinstance(value, str) and value.strip() else None


def _log_status_outcome(outcome: str, ctx: Any | None = None) -> None:
    fields: dict[str, Any] = {
        "endpoint": "sharepoint_connection_status",
        "outcome": outcome,
    }
    if ctx is not None:
        fields["uid_hash"] = logging_utils.hash_identifier(ctx.uid)
    logging_utils.log_event(logger, "sharepoint_connection_status", **fields)


def _persist_refreshed_cache(
    repository: Any,
    adapter: Any,
    client: Any,
    envelope: Mapping[str, Any],
    ctx: Any,
    previous: str,
) -> None:
    """Write back MSAL's refreshed cache, reusing the envelope's key version.

    A silent call can rotate refresh tokens. Dropping the mutated cache forces
    every later check to start from stale state and can turn a healthy binding
    into a spurious ``problems`` status. Persistence is best-effort: a failure
    never changes the status projection and never leaks cache material to logs.
    """
    try:
        updated = adapter.serialize_token_cache(client)
        if not isinstance(updated, str) or not updated or updated == previous:
            return
        key_version = crypto.EncryptedBlob.from_dict(envelope).key_version
        blob = crypto.encrypt_blob(
            updated, ctx.company_id, MSAL_CACHE_PURPOSE, key_version
        )
        repository.save_token_envelope(
            ctx.company_id, MSAL_CACHE_PURPOSE, blob.to_dict()
        )
    except Exception:
        _log_status_outcome("cache_persist_failed", ctx)


def get_connection_status(
    ctx: Any,
    store: Any | None = None,
    msal_module: Any | None = None,
    settings: config.SharePointSettings | None = None,
) -> dict[str, Any]:
    """Return the backend-owned connection projection, refreshing token state.

    Only the closed status enum, the backend-owned email/timestamp and a
    generic reconnect reason leave this function. No Microsoft error string,
    token, cache, tenant or object id is ever returned or logged.
    """
    repository = store if store is not None else _FirestoreOAuthStore()
    adapter = msal_module if msal_module is not None else _default_msal()
    disabled: dict[str, Any] = {"enabled": False, "status": "disabled"}
    try:
        document = repository.get_settings(ctx.company_id)
    except sharepoint_store.NotFoundError:
        return dict(disabled)
    except Exception:
        _log_status_outcome("store_unavailable", ctx)
        return {"enabled": False, "status": CONNECTION_STATUS_PROBLEMS}

    connection = (
        document.get(SHAREPOINT_CONNECTION_FIELD) if isinstance(document, Mapping) else None
    )
    if not isinstance(connection, Mapping):
        return dict(disabled)

    stored = connection.get("status")
    if stored == "disabled" or connection.get("enabled") is not True:
        return dict(disabled)

    status = stored if stored in CONNECTION_STATUSES else CONNECTION_STATUS_PROBLEMS
    payload: dict[str, Any] = {"enabled": True, "status": status}
    account_email = _connection_text(connection.get("accountEmail"))
    if account_email is not None:
        payload["accountEmail"] = account_email
    sync_at = _connection_text(connection.get("lastSuccessfulSyncAt"))
    if sync_at is not None:
        payload["lastSuccessfulSyncAt"] = sync_at

    if status != CONNECTION_STATUS_CONNECTED:
        return payload

    # A persisted "connected" binding is revalidated against the encrypted
    # cache. Only known refresh/consent failures reclassify it as problems;
    # transport failures and missing envelopes never alter the binding.
    try:
        envelope = repository.get_token_envelope(ctx.company_id, MSAL_CACHE_PURPOSE)
        if not isinstance(envelope, Mapping):
            return payload
        serialized = crypto.decrypt_blob(envelope, ctx.company_id, MSAL_CACHE_PURPOSE)
        if not isinstance(serialized, str) or not serialized:
            return payload
        effective_settings = settings if settings is not None else config.get_settings()
        client = adapter.build_confidential_client(effective_settings, serialized)
        result = adapter.acquire_token_silent(client, effective_settings)
    except (crypto.CryptoError, config.ConfigurationError):
        return payload
    except Exception:
        return payload

    if not isinstance(result, Mapping):
        return payload
    error = result.get("error")
    if error is None:
        # No refresh failure: write back a rotated/refreshed cache before the
        # status projection is returned. The envelope keeps its key version.
        _persist_refreshed_cache(repository, adapter, client, envelope, ctx, serialized)
        return payload
    if not isinstance(error, str) or error.strip().lower() not in _TOKEN_FAILURE_CODES:
        return payload

    # Preserve the entire binding and mutate only the status field: no account
    # switching, no identity overwrite and no fabricated timestamps.
    updated = dict(connection)
    updated["status"] = CONNECTION_STATUS_PROBLEMS
    try:
        repository.save_settings(
            ctx.company_id, {SHAREPOINT_CONNECTION_FIELD: updated}
        )
    except Exception:
        _log_status_outcome("status_persist_failed", ctx)
    payload["status"] = CONNECTION_STATUS_PROBLEMS
    payload["reason"] = STATUS_RECONNECT_REASON
    _log_status_outcome("reconnect_required", ctx)
    return payload


def get_delegated_graph_token(
    ctx: Any,
    store: Any | None = None,
    msal_module: Any | None = None,
    settings: config.SharePointSettings | None = None,
) -> str:
    connection = get_connection_status(ctx, store, msal_module, settings)
    if connection.get("status") != CONNECTION_STATUS_CONNECTED:
        raise DelegatedTokenError("connection_required")

    repository = store if store is not None else _FirestoreOAuthStore()
    adapter = msal_module if msal_module is not None else _default_msal()
    try:
        envelope = repository.get_token_envelope(ctx.company_id, MSAL_CACHE_PURPOSE)
        if not isinstance(envelope, Mapping):
            raise DelegatedTokenError("delegated_read_unavailable")
        serialized = crypto.decrypt_blob(envelope, ctx.company_id, MSAL_CACHE_PURPOSE)
        if not isinstance(serialized, str) or not serialized:
            raise DelegatedTokenError("delegated_read_unavailable")
        effective_settings = settings if settings is not None else config.get_settings()
        client = adapter.build_confidential_client(effective_settings, serialized)
        result = adapter.acquire_token_silent(client, effective_settings)
    except DelegatedTokenError:
        raise
    except (crypto.CryptoError, config.ConfigurationError):
        raise DelegatedTokenError("delegated_read_unavailable") from None
    except Exception:
        raise DelegatedTokenError("delegated_read_unavailable") from None

    if not isinstance(result, Mapping):
        raise DelegatedTokenError("delegated_read_unavailable")
    error = result.get("error")
    if error in _TOKEN_FAILURE_CODES:
        raise DelegatedTokenError("delegated_read_unavailable")
    access_token = result.get("access_token")
    if not isinstance(access_token, str) or not access_token:
        raise DelegatedTokenError("delegated_read_unavailable")

    _persist_refreshed_cache(repository, adapter, client, envelope, ctx, serialized)
    return access_token


def _log_disconnect_outcome(outcome: str, ctx: Any | None = None) -> None:
    fields: dict[str, Any] = {
        "endpoint": "sharepoint_disconnect",
        "outcome": outcome,
    }
    if ctx is not None:
        fields["uid_hash"] = logging_utils.hash_identifier(ctx.uid)
    logging_utils.log_event(logger, "sharepoint_disconnect", **fields)


def disconnect(
    ctx: Any,
    store: Any | None = None,
    msal_module: Any | None = None,
    graph_module: Any | None = None,
) -> dict[str, Any]:
    """Best-effort revoke, then delete only the local credential link.

    Business documents, upload queues and authorship are never touched: this
    is a credential-only disconnect (D-08). Revocation failures are swallowed
    and never surface in the response or in log fields.
    """
    repository = store if store is not None else _FirestoreOAuthStore()
    adapter = msal_module if msal_module is not None else _default_msal()
    graph = graph_module if graph_module is not None else _default_graph()

    # Obtain a silent token solely to attempt remote revocation. Any failure
    # here is treated as "no revocation" and never blocks local cleanup.
    try:
        envelope = repository.get_token_envelope(ctx.company_id, MSAL_CACHE_PURPOSE)
        if isinstance(envelope, Mapping):
            serialized = crypto.decrypt_blob(envelope, ctx.company_id, MSAL_CACHE_PURPOSE)
            if isinstance(serialized, str) and serialized:
                settings = config.get_settings()
                client = adapter.build_confidential_client(settings, serialized)
                result = adapter.acquire_token_silent(client, settings)
                if isinstance(result, Mapping):
                    access_token = _nonempty(result.get("access_token"))
                    if access_token:
                        try:
                            graph.revoke_sign_in_sessions(access_token)
                        except Exception:
                            _log_disconnect_outcome("revoke_unavailable", ctx)
    except Exception:
        _log_disconnect_outcome("revoke_unavailable", ctx)

    # Local cleanup is unconditional: delete the encrypted cache and strip
    # Microsoft account identity while preserving every business field.
    repository.delete_token_envelope(ctx.company_id, MSAL_CACHE_PURPOSE)
    document = repository.get_connection(ctx.company_id)
    prior = (
        document.get(SHAREPOINT_CONNECTION_FIELD) if isinstance(document, Mapping) else None
    )
    binding = dict(prior) if isinstance(prior, Mapping) else {}
    binding.pop("accountEmail", None)
    binding.pop("msObjectId", None)
    binding.pop("msTenantId", None)
    binding["enabled"] = False
    binding["status"] = "disconnected"
    repository.save_settings(
        ctx.company_id, {SHAREPOINT_CONNECTION_FIELD: binding}
    )
    _log_disconnect_outcome("success", ctx)
    return {"enabled": False, "status": "disconnected"}


def _log_enabled_outcome(outcome: str, ctx: Any | None = None) -> None:
    fields: dict[str, Any] = {
        "endpoint": "sharepoint_set_enabled",
        "outcome": outcome,
    }
    if ctx is not None:
        fields["uid_hash"] = logging_utils.hash_identifier(ctx.uid)
    logging_utils.log_event(logger, "sharepoint_set_enabled", **fields)


def set_integration_enabled(
    ctx: Any, enabled: bool, store: Any | None = None
) -> dict[str, Any]:
    """Flip only the integration flag and its status projection.

    Credentials, token envelopes, token documents and business documents are
    neither read nor written here. Re-enabling keeps a stored non-disabled
    status when one exists; otherwise the binding starts as ``disconnected``
    so the UI can offer an explicit OAuth start. Only booleans and the closed
    status enum leave this function.
    """
    if not isinstance(enabled, bool):
        raise ValueError("enabled must be a bool")

    repository = store if store is not None else _FirestoreOAuthStore()
    try:
        document = repository.get_settings(ctx.company_id)
    except sharepoint_store.NotFoundError:
        document = {}

    connection = (
        document.get(SHAREPOINT_CONNECTION_FIELD) if isinstance(document, Mapping) else None
    )
    binding = dict(connection) if isinstance(connection, Mapping) else {}

    if enabled:
        prior_status = binding.get("status")
        binding["status"] = (
            prior_status
            if prior_status in CONNECTION_STATUSES
            and prior_status != CONNECTION_STATUS_DISABLED
            else CONNECTION_STATUS_DISCONNECTED
        )
    else:
        binding["status"] = CONNECTION_STATUS_DISABLED
    binding["enabled"] = enabled

    repository.save_settings(ctx.company_id, {SHAREPOINT_CONNECTION_FIELD: binding})
    _log_enabled_outcome("success", ctx)
    return {"enabled": enabled, "status": binding["status"]}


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
    flow = adapter.initiate_auth_code_flow(settings, state)
    if not isinstance(flow, Mapping):
        raise OAuthFlowError("invalid_flow")

    # MSAL stores its own raw nonce in the flow. The ID-token nonce claim will
    # be sha256(raw nonce), so persist that hash for the callback comparison.
    # Never generate or inject a separate application nonce here: overwriting
    # flow["nonce"] corrupts MSAL's redemption-time validation.
    flow_nonce = _nonempty(flow.get("nonce"))
    if not flow_nonce:
        raise OAuthFlowError("invalid_flow")

    authorization_url = _validate_authorization_url(flow.get("auth_uri"))
    state_hash = _hash(state)
    now = datetime.now(timezone.utc)
    document: dict[str, Any] = {
        "uid": ctx.uid,
        sharepoint_store.TENANT_FIELD: ctx.company_id,
        "stateHash": state_hash,
        "nonceHash": _hash(flow_nonce),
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

    # The persisted hash is sha256(MSAL's raw flow nonce), which is exactly the
    # nonce claim MSAL sends in the ID token. Compare the claim directly.
    claim_nonce = _nonempty(claims.get("nonce"))
    if not claim_nonce or claim_nonce != transaction.get("nonceHash"):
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

"""OAuth core for SharePoint connection setup.

This module is the only place that coordinates Microsoft authorization flows,
single-use Firestore transactions and Phase 13 token envelopes. It never
imports MSAL or Graph at module scope: those adapters are resolved lazily and
can be injected in tests. No secret, code, state, nonce, PKCE verifier or
serialized cache ever reaches a response, a URL or a log line.
"""
from __future__ import annotations

import hashlib
import secrets
from collections.abc import Mapping
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import urlsplit

import config
from stores import sharepoint_store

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

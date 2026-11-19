"""Mock-proof for the authenticated OAuth start and its single-use transaction.

Every identifier below is synthetic and non-secret: no real credential, token,
code, state, nonce, PKCE verifier or cache is present in this file.
"""
from __future__ import annotations

import hashlib
import importlib
import json
import secrets
import sys
import types
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import urlsplit

import pytest

import config
import oauth
import responses
from stores import sharepoint_store

AUTH_URL = "https://login.microsoftonline.com/test-tenant-id/oauth2/v2.0/authorize"
SYNTHETIC_CODE_VERIFIER = "synthetic-pkce-verifier-value"
SYNTHETIC_SECRET = "synthetic-secret-value"


class _FakeResponse:
    def __init__(self, body: str, status: int, headers: dict, mimetype: str | None = None):
        self.body = body
        self.status = status
        self.headers = dict(headers)
        self.mimetype = mimetype

    def json(self) -> Any:
        return json.loads(self.body)


class _Request:
    def __init__(self, headers=None, method="POST"):
        self.headers = dict(headers or {})
        self.method = method


class _FakeMsal:
    def __init__(self, auth_uri: str = AUTH_URL) -> None:
        self.auth_uri = auth_uri
        self.calls: list[tuple[Any, str]] = []
        self.nonces: list[str] = []

    def initiate_auth_code_flow(self, settings: Any, state: str) -> dict[str, Any]:
        self.calls.append((settings, state))
        # Mirror msal 1.39.0: the library generates its own raw nonce and puts
        # it in the flow; the caller supplies no nonce at all.
        raw_nonce = secrets.token_urlsafe(16)
        self.nonces.append(raw_nonce)
        return {
            "auth_uri": self.auth_uri,
            "state": state,
            "code_verifier": SYNTHETIC_CODE_VERIFIER,
            "nonce": raw_nonce,
        }


class _FakeStore:
    def __init__(self) -> None:
        self.transactions: dict[str, dict[str, Any]] = {}
        self.tokens: dict[str, dict[str, Any]] = {}
        self.settings: dict[str, Any] = {}

    def create_transaction(self, company_id: str, state_hash: str, document: dict[str, Any]):
        stored = dict(document)
        stored["companyId"] = company_id
        self.transactions[state_hash] = stored
        return stored

    def get_transaction(self, state_hash: str):
        document = self.transactions.get(state_hash)
        return dict(document) if document is not None else None

    def save_token_envelope(self, company_id: str, purpose: str, envelope: Any):
        self.tokens[purpose] = dict(envelope)
        return dict(envelope)

    def save_settings(self, company_id: str, payload: dict[str, Any]):
        self.settings = {**self.settings, **dict(payload)}
        return dict(self.settings)


def _context() -> Any:
    return types.SimpleNamespace(
        uid="uid-start-1",
        email="user@example.test",
        company_id="company-start",
        is_admin=False,
        role=None,
        claims={"uid": "uid-start-1", "companyId": "company-start"},
    )


@pytest.fixture
def main_module(monkeypatch):
    https_fn = types.ModuleType("firebase_functions.https.https_fn")
    https_fn.on_request = lambda **_kwargs: (lambda fn: fn)
    https_fn.Response = _FakeResponse

    https_pkg = types.ModuleType("firebase_functions.https")
    https_pkg.https_fn = https_fn

    firebase_functions = types.ModuleType("firebase_functions")
    firebase_functions.https_fn = https_fn
    firebase_functions.https = https_pkg
    firebase_functions.options = types.SimpleNamespace(
        MemoryOption=types.SimpleNamespace(MB_256="MB_256")
    )

    monkeypatch.setitem(sys.modules, "firebase_functions", firebase_functions)
    monkeypatch.setitem(sys.modules, "firebase_functions.https", https_pkg)
    monkeypatch.setitem(sys.modules, "firebase_functions.https.https_fn", https_fn)
    monkeypatch.delitem(sys.modules, "main", raising=False)
    module = importlib.import_module("main")
    monkeypatch.setitem(sys.modules, "main", module)
    try:
        yield module
    finally:
        sys.modules.pop("main", None)


def _patch_start(main_module, monkeypatch, store, msal, settings):
    monkeypatch.setattr(
        main_module.auth, "resolve_auth_context", lambda *_args, **_kwargs: _context()
    )
    original = oauth.start_oauth_flow

    def _stub(ctx):
        return original(ctx, settings=settings, store=store, msal_module=msal)

    monkeypatch.setattr(main_module.oauth, "start_oauth_flow", _stub)


def _start(ctx, store, msal, settings=None):
    return oauth.start_oauth_flow(
        ctx,
        settings=settings,
        store=store,
        msal_module=msal,
    )


def _assert_private(response):
    for key, value in responses.PRIVATE_NO_STORE_HEADERS.items():
        assert response.headers[key] == value


def test_start_flow_returns_https_microsoft_authorization_url(fake_settings):
    store, msal = _FakeStore(), _FakeMsal()

    url = _start(_context(), store, msal, settings=fake_settings)

    parsed = urlsplit(url)
    assert parsed.scheme == "https"
    assert parsed.hostname == "login.microsoftonline.com"
    assert url == AUTH_URL
    assert len(msal.calls) == 1


def test_transaction_binds_uid_tenant_hashes_expiry_pkce_and_pending(fake_settings):
    store, msal = _FakeStore(), _FakeMsal()

    _start(_context(), store, msal, settings=fake_settings)

    assert len(store.transactions) == 1
    state, raw_nonce = msal.calls[0][1], msal.nonces[0]
    document = store.transactions[hashlib.sha256(state.encode()).hexdigest()]
    assert document["uid"] == "uid-start-1"
    assert document[sharepoint_store.TENANT_FIELD] == "company-start"
    assert document["stateHash"] == hashlib.sha256(state.encode()).hexdigest()
    # MSAL's ID-token nonce claim is sha256(raw flow nonce); that is the hash
    # persisted for the callback to compare against.
    assert document["nonceHash"] == hashlib.sha256(raw_nonce.encode()).hexdigest()
    assert document["flow"]["code_verifier"] == SYNTHETIC_CODE_VERIFIER
    assert document["status"] == "pending"
    expires_at = datetime.fromisoformat(document["expiresAt"].replace("Z", "+00:00"))
    assert expires_at > datetime.now(timezone.utc) + timedelta(seconds=590)
    assert expires_at < datetime.now(timezone.utc) + timedelta(seconds=610)


def test_response_and_transaction_never_contain_sensitive_values(fake_settings):
    store, msal = _FakeStore(), _FakeMsal()

    url = _start(_context(), store, msal, settings=fake_settings)
    document = next(iter(store.transactions.values()))

    state, raw_nonce = msal.calls[0][1], msal.nonces[0]
    # State, MSAL's raw nonce and PKCE verifier exist only in the short-lived
    # backend transaction (MSAL needs them to redeem). They never reach the URL.
    assert state in document["flow"].values()
    assert raw_nonce in document["flow"].values()
    assert state not in url
    assert raw_nonce not in url
    assert SYNTHETIC_CODE_VERIFIER in document["flow"].values()
    assert SYNTHETIC_CODE_VERIFIER not in url
    joined = url + json.dumps(document)
    assert SYNTHETIC_SECRET not in joined
    assert "access_token" not in joined
    assert "serialized_cache" not in joined


def test_missing_identifiers_fail_closed_with_environment_names_only(fake_settings):
    store, msal = _FakeStore(), _FakeMsal()
    broken = replace(
        fake_settings,
        ms_redirect_uri="",
        ms_allowed_tenant_ids=(),
    )

    with pytest.raises(config.MissingConfigError) as exc_info:
        _start(_context(), store, msal, settings=broken)

    message = str(exc_info.value)
    assert "SHAREPOINT_MS_REDIRECT_URI" in message
    assert "SHAREPOINT_MS_ALLOWED_TENANTS" in message
    assert "test-app.example.com" not in message
    assert not store.transactions


def test_non_https_authorization_url_is_refused(fake_settings):
    store, msal = _FakeStore(), _FakeMsal(auth_uri="http://login.microsoftonline.com/authorize")

    with pytest.raises(oauth.OAuthFlowError):
        _start(_context(), store, msal, settings=fake_settings)

    assert not store.transactions


def test_start_endpoint_returns_only_authorization_url(main_module, monkeypatch, fake_settings):
    store, msal = _FakeStore(), _FakeMsal()
    _patch_start(main_module, monkeypatch, store, msal, fake_settings)

    response = main_module.sharepoint_oauth_start(
        _Request(headers={"Authorization": "Bearer token-value"})
    )

    assert response.status == 200
    assert set(response.json()) == {"authorizationUrl"}
    assert response.json()["authorizationUrl"] == AUTH_URL
    assert SYNTHETIC_CODE_VERIFIER not in response.body
    _assert_private(response)


@pytest.mark.parametrize("method", ["GET", "PUT", "DELETE"])
def test_start_endpoint_rejects_non_post(main_module, monkeypatch, method):
    def must_not_start(*_args, **_kwargs):
        raise AssertionError("start must not run for a non-POST request")

    monkeypatch.setattr(main_module.auth, "resolve_auth_context", lambda *_a, **_k: _context())
    monkeypatch.setattr(main_module.oauth, "start_oauth_flow", must_not_start)

    response = main_module.sharepoint_oauth_start(
        _Request(headers={"Authorization": "Bearer token-value"}, method=method)
    )

    assert response.status == 405
    assert response.json()["error"]["code"] == "invalid_request"
    _assert_private(response)


def test_start_endpoint_requires_firebase_bearer(main_module, monkeypatch):
    def must_not_start(*_args, **_kwargs):
        raise AssertionError("start must not run for an unauthenticated request")

    monkeypatch.setattr(main_module.auth, "resolve_auth_context", must_not_start)
    monkeypatch.setattr(main_module.oauth, "start_oauth_flow", must_not_start)

    response = main_module.sharepoint_oauth_start(_Request(headers={}))

    assert response.status == 401
    assert response.json() == responses.private_error(responses.ErrorKind.UNAUTHORIZED)[1]
    _assert_private(response)

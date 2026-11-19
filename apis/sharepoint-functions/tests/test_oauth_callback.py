"""Mock-proof for the public SharePoint OAuth form_post callback.

All identifiers and payloads below are synthetic. No real credential, token,
code, state, nonce, PKCE verifier or cache is present in this file.
"""
from __future__ import annotations

import hashlib
import importlib
import json
import secrets
import sys
import types
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import graph_client
import oauth
import pytest
import responses
from dataclasses import replace
from stores import sharepoint_store

SYNTHETIC_ACCESS = "synthetic-access-token-value"
SYNTHETIC_CACHE = "synthetic-serialized-cache-value"
SYNTHETIC_CODE = "synthetic-authorization-code-value"
AUTH_URL = "https://login.microsoftonline.com/test-tenant-id/oauth2/v2.0/authorize"


class _FakeResponse:
    def __init__(self, body: str, status: int, headers: dict, mimetype: str | None = None):
        self.body = body
        self.status = status
        self.headers = dict(headers)
        self.mimetype = mimetype

    def json(self) -> Any:
        return json.loads(self.body)


class _FakeMsal:
    def __init__(self, claims=None, redeem_error=None) -> None:
        self.calls: list[tuple[Any, str]] = []
        self.redeem_calls: list[tuple[Any, dict[str, str]]] = []
        self.claims = claims or {}
        self.redeem_error = redeem_error
        self.flow_result: dict[str, Any] = {}
        self.flow_nonce: str = ""

    def initiate_auth_code_flow(self, settings: Any, state: str) -> dict[str, Any]:
        self.calls.append((settings, state))
        # Mirror msal 1.39.0: the library generates its own raw nonce and puts
        # it in the flow; no caller-supplied nonce is accepted.
        self.flow_nonce = secrets.token_urlsafe(16)
        self.flow_result = {
            "auth_uri": AUTH_URL,
            "state": state,
            "code_verifier": "synthetic-pkce-verifier-value",
            "nonce": self.flow_nonce,
        }
        return dict(self.flow_result)

    def redeem_auth_code(self, flow: Any, form_response: Any, settings: Any) -> dict[str, Any]:
        self.redeem_calls.append((dict(flow), dict(form_response)))
        if self.redeem_error:
            return {"error": self.redeem_error}
        claims = dict(self.claims)
        # Mirror MSAL: the ID-token nonce claim is sha256(raw flow nonce). An
        # explicit claims["nonce"] from a mismatch test takes precedence.
        claims.setdefault(
            "nonce", hashlib.sha256(str(flow["nonce"]).encode("utf-8")).hexdigest()
        )
        return {
            "access_token": SYNTHETIC_ACCESS,
            "id_token_claims": claims,
            "serialized_cache": SYNTHETIC_CACHE,
        }


class _FakeGraph:
    def __init__(self, profile=None, error=None) -> None:
        self.profile = profile or {
            "id": "ms-object-id",
            "mail": "graph-user@example.test",
            "userPrincipalName": "graph-user@example.test",
        }
        self.error = error
        self.tokens: list[str] = []

    def get_me(self, access_token: str) -> dict[str, Any]:
        self.tokens.append(access_token)
        if self.error is not None:
            raise graph_client.GraphClientError(self.error)
        return dict(self.profile)


class _FakeStore:
    def __init__(self, connection=None) -> None:
        self.transactions: dict[str, dict[str, Any]] = {}
        self.tokens: dict[str, dict[str, Any]] = {}
        self.settings: dict[str, Any] = {}
        self.connection = connection
        self.consume_calls: list[str] = []
        self.events: list[str] = []

    def create_transaction(self, company_id: str, state_hash: str, document: dict[str, Any]):
        stored = dict(document)
        stored["companyId"] = company_id
        self.transactions[state_hash] = stored
        return stored

    def get_transaction(self, state_hash: str):
        document = self.transactions.get(state_hash)
        return dict(document) if document is not None else None

    def get_connection(self, company_id: str):
        return dict(self.connection) if self.connection is not None else None

    def consume_transaction(self, state_hash: str, consumed_at: str):
        self.consume_calls.append(state_hash)
        document = self.transactions.get(state_hash)
        if document is None or document.get("status") != "pending":
            return None
        # Mirror the production transaction: the document is removed, leaving
        # no raw state, nonce or PKCE verifier behind.
        return self.transactions.pop(state_hash)

    def save_token_envelope(self, company_id: str, purpose: str, envelope: Any):
        self.events.append("token_envelope")
        self.tokens[purpose] = dict(envelope)
        return dict(envelope)

    def save_settings(self, company_id: str, payload: dict[str, Any]):
        self.events.append("settings")
        self.settings = {**self.settings, **dict(payload)}
        return dict(self.settings)


@pytest.fixture
def firebase_stub(monkeypatch):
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
    yield firebase_functions


@pytest.fixture
def main_module(firebase_stub, monkeypatch):
    monkeypatch.delitem(sys.modules, "main", raising=False)
    module = importlib.import_module("main")
    monkeypatch.setitem(sys.modules, "main", module)
    try:
        yield module
    finally:
        sys.modules.pop("main", None)


class _Request:
    def __init__(self, form=None, body=None, args=None, method="POST"):
        self.form = form
        self.body = body
        self.args = args or {}
        self.method = method

    def get_data(self, as_text=False):
        if isinstance(self.body, bytes):
            return self.body.decode("utf-8") if as_text else self.body
        return self.body


def _context() -> Any:
    return types.SimpleNamespace(
        uid="uid-start-1",
        email="user@example.test",
        company_id="company-start",
        is_admin=False,
        role=None,
        claims={"uid": "uid-start-1", "companyId": "company-start"},
    )


def _claims(nonce: str | None = None, *, tid="test-tenant-id", oid="ms-object-id", email="user@example.test"):
    claims = {
        "tid": tid,
        "oid": oid,
        "preferred_username": email,
        "email": email,
    }
    if nonce is not None:
        claims["nonce"] = nonce
    return claims


def _prepare(store, msal, settings, *, expires_delta=600, status="pending", claims_overrides=None):
    oauth.start_oauth_flow(_context(), settings=settings, store=store, msal_module=msal)
    state, raw_nonce = msal.calls[0][1], msal.flow_nonce
    state_hash = hashlib.sha256(state.encode()).hexdigest()
    transaction = store.transactions[state_hash]
    transaction["expiresAt"] = (
        datetime.now(timezone.utc) + timedelta(seconds=expires_delta)
    ).isoformat().replace("+00:00", "Z")
    if status != "pending":
        transaction["status"] = status
    # No explicit nonce: the fake redeem mirrors MSAL and derives the claim as
    # sha256(raw flow nonce), exactly what start_oauth_flow hashes into nonceHash.
    claims = _claims()
    if claims_overrides:
        claims.update(claims_overrides)
    msal.claims = claims
    fields = {"code": SYNTHETIC_CODE, "state": state, "session_state": "synthetic-session-state"}
    return {"state": state, "nonce": raw_nonce, "fields": fields, "state_hash": state_hash}


def _callback(store, msal, graph, settings, fields):
    return oauth.handle_oauth_callback(
        fields,
        settings=settings,
        store=store,
        msal_module=msal,
        graph_module=graph,
    )


def _assert_private(response):
    for key, value in responses.PRIVATE_NO_STORE_HEADERS.items():
        assert response.headers[key] == value


def _assert_refused(response, store, *, code=400):
    assert response.status == code
    assert "error" in response.json()
    assert store.tokens == {}
    assert store.settings == {}
    _assert_private(response)


def test_transaction_is_consumed_before_redemption(firebase_stub, fake_settings):
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph()
    prepared = _prepare(store, msal, fake_settings)

    _callback(store, msal, graph, fake_settings, prepared["fields"])

    assert store.consume_calls == [prepared["state_hash"]]
    assert msal.redeem_calls
    # The whole transaction (including the raw MSAL flow) is gone, not just
    # relabelled as consumed.
    assert prepared["state_hash"] not in store.transactions
    assert all("flow" not in document for document in store.transactions.values())


def test_success_redirects_to_settings_without_sensitive_parameters(
    firebase_stub, fake_settings, valid_key_b64, monkeypatch
):
    monkeypatch.setenv("SHAREPOINT_TOKEN_CRYPTO_KEY_V1", valid_key_b64)
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph()
    prepared = _prepare(store, msal, fake_settings)

    response = _callback(store, msal, graph, fake_settings, prepared["fields"])

    assert response.status == 302
    assert response.headers["location"] == "/settings"
    assert "?" not in response.headers["location"]
    for value in (SYNTHETIC_CODE, prepared["state"], prepared["nonce"], SYNTHETIC_ACCESS):
        assert value not in response.body
        assert value not in response.headers["location"]
    _assert_private(response)


def test_encrypted_cache_and_connection_are_persisted_without_last_sync(
    firebase_stub, fake_settings, valid_key_b64, monkeypatch
):
    monkeypatch.setenv("SHAREPOINT_TOKEN_CRYPTO_KEY_V1", valid_key_b64)
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph()
    prepared = _prepare(store, msal, fake_settings)

    _callback(store, msal, graph, fake_settings, prepared["fields"])

    envelope = store.tokens["msal-cache-v1"]
    assert envelope["algorithm"] == "AES-256-GCM"
    assert envelope["keyVersion"] == fake_settings.active_crypto_key_version
    assert envelope["ciphertext_b64"] != SYNTHETIC_CACHE
    assert SYNTHETIC_CACHE not in json.dumps(envelope)
    connection = store.settings["sharepointConnection"]
    assert connection["enabled"] is True
    assert connection["status"] == "connected"
    assert connection["firebaseUid"] == "uid-start-1"
    assert connection["msObjectId"] == "ms-object-id"
    assert connection["msTenantId"] == "test-tenant-id"
    assert connection["accountEmail"] == "graph-user@example.test"
    assert connection["connectedAt"]
    assert "lastSuccessfulSyncAt" not in connection
    assert store.events == ["token_envelope", "settings"]


def test_graph_403_falls_back_to_id_token_email(
    firebase_stub, fake_settings, valid_key_b64, monkeypatch
):
    monkeypatch.setenv("SHAREPOINT_TOKEN_CRYPTO_KEY_V1", valid_key_b64)
    store, msal = _FakeStore(), _FakeMsal()
    prepared = _prepare(
        store,
        msal,
        fake_settings,
        claims_overrides={"preferred_username": "claims@example.test"},
    )
    graph = _FakeGraph(error="graph_http_403")

    response = _callback(store, msal, graph, fake_settings, prepared["fields"])

    assert response.status == 302
    assert store.settings["sharepointConnection"]["accountEmail"] == "claims@example.test"


def test_graph_transport_error_is_refused_without_credential(
    firebase_stub, fake_settings, valid_key_b64, monkeypatch
):
    monkeypatch.setenv("SHAREPOINT_TOKEN_CRYPTO_KEY_V1", valid_key_b64)
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph(error="graph_transport_error")
    prepared = _prepare(store, msal, fake_settings)

    response = _callback(store, msal, graph, fake_settings, prepared["fields"])

    _assert_refused(response, store)


def test_scope_constant_is_not_widened():
    import msal_client

    assert msal_client.SHAREPOINT_SCOPES == (
        "Files.ReadWrite",
        "Sites.Read.All",
        "offline_access",
    )
    source = (
        importlib.import_module("msal_client").__file__
    )
    text = open(source, encoding="utf-8").read() if source else ""
    for banned in ("User.Read", "Directory.Read", "app-only"):
        assert banned not in text


def test_tampered_state_is_refused_without_redeeming(firebase_stub, fake_settings):
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph()
    prepared = _prepare(store, msal, fake_settings)
    fields = {**prepared["fields"], "state": "tampered-" + prepared["state"]}

    response = _callback(store, msal, graph, fake_settings, fields)

    _assert_refused(response, store)
    assert msal.redeem_calls == []
    assert store.consume_calls == []


def test_unknown_state_is_refused(firebase_stub, fake_settings):
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph()
    _prepare(store, msal, fake_settings)

    response = _callback(
        store,
        msal,
        graph,
        fake_settings,
        {"code": SYNTHETIC_CODE, "state": "unknown-synthetic-state"},
    )

    _assert_refused(response, store)
    assert msal.redeem_calls == []


def test_expired_transaction_is_refused(firebase_stub, fake_settings):
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph()
    prepared = _prepare(store, msal, fake_settings, expires_delta=-10)

    response = _callback(store, msal, graph, fake_settings, prepared["fields"])

    _assert_refused(response, store)
    assert msal.redeem_calls == []
    assert store.consume_calls == []


def test_abandoned_transactions_have_a_firestore_ttl_policy():
    repo_root = Path(__file__).resolve().parents[3]
    config_data = json.loads(
        (repo_root / "firestore.indexes.json").read_text(encoding="utf-8")
    )

    assert any(
        entry.get("collectionGroup") == sharepoint_store.COL_OAUTH_TRANSACTIONS
        and entry.get("fieldPath") == "expiresAt"
        and entry.get("ttl") is True
        for entry in config_data["fieldOverrides"]
    )


def test_replayed_transaction_is_refused(firebase_stub, fake_settings):
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph()
    prepared = _prepare(store, msal, fake_settings, status="consumed")

    response = _callback(store, msal, graph, fake_settings, prepared["fields"])

    _assert_refused(response, store)
    assert msal.redeem_calls == []
    assert store.consume_calls == []


def test_nonce_mismatch_is_refused_without_persisting(
    firebase_stub, fake_settings, valid_key_b64, monkeypatch
):
    monkeypatch.setenv("SHAREPOINT_TOKEN_CRYPTO_KEY_V1", valid_key_b64)
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph()
    prepared = _prepare(store, msal, fake_settings)
    msal.claims = _claims("wrong-synthetic-nonce")

    response = _callback(store, msal, graph, fake_settings, prepared["fields"])

    _assert_refused(response, store)


def test_unallowed_microsoft_tenant_is_refused(
    firebase_stub, fake_settings, valid_key_b64, monkeypatch
):
    monkeypatch.setenv("SHAREPOINT_TOKEN_CRYPTO_KEY_V1", valid_key_b64)
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph()
    prepared = _prepare(store, msal, fake_settings, claims_overrides={"tid": "other-tenant-id"})

    response = _callback(store, msal, graph, fake_settings, prepared["fields"])

    _assert_refused(response, store)


def test_uid_mismatch_against_existing_connection_is_refused_without_writes(
    firebase_stub, fake_settings
):
    connection = {
        "companyId": "company-start",
        "sharepointConnection": {"firebaseUid": "different-uid", "status": "connected"},
    }
    store, msal, graph = _FakeStore(connection), _FakeMsal(), _FakeGraph()
    prepared = _prepare(store, msal, fake_settings)

    response = _callback(store, msal, graph, fake_settings, prepared["fields"])

    _assert_refused(response, store)
    assert store.consume_calls == []
    assert msal.redeem_calls == []


def test_company_mismatch_against_existing_connection_is_refused(firebase_stub, fake_settings):
    connection = {
        "companyId": "another-company",
        "sharepointConnection": {"firebaseUid": "uid-start-1"},
    }
    store, msal, graph = _FakeStore(connection), _FakeMsal(), _FakeGraph()
    prepared = _prepare(store, msal, fake_settings)

    response = _callback(store, msal, graph, fake_settings, prepared["fields"])

    _assert_refused(response, store)
    assert msal.redeem_calls == []


def test_msal_redeem_error_is_refused_without_credential(
    firebase_stub, fake_settings, valid_key_b64, monkeypatch
):
    monkeypatch.setenv("SHAREPOINT_TOKEN_CRYPTO_KEY_V1", valid_key_b64)
    store = _FakeStore()
    msal = _FakeMsal(redeem_error="invalid_grant")
    graph = _FakeGraph()
    prepared = _prepare(store, msal, fake_settings)

    response = _callback(store, msal, graph, fake_settings, prepared["fields"])

    _assert_refused(response, store)


def test_code_or_state_missing_is_refused(firebase_stub, fake_settings):
    store, msal, graph = _FakeStore(), _FakeMsal(), _FakeGraph()
    _prepare(store, msal, fake_settings)

    for fields in ({"state": "x"}, {"code": SYNTHETIC_CODE}, {}):
        response = _callback(store, msal, graph, fake_settings, fields)
        assert response.status == 400
        _assert_private(response)
    assert msal.redeem_calls == []


def test_query_string_parameters_are_rejected(firebase_stub):
    request = _Request(args={"code": SYNTHETIC_CODE, "state": "synthetic-state"})

    with pytest.raises(oauth.OAuthValidationError):
        oauth.extract_form_fields(request)


def test_form_post_parser_prefers_form_then_encoded_body(firebase_stub):
    form_request = _Request(form={"code": SYNTHETIC_CODE, "state": "synthetic-state"})
    assert oauth.extract_form_fields(form_request) == form_request.form

    encoded = "code=synthetic-code&state=synthetic-state"
    body_request = _Request(body=encoded.encode("utf-8"))
    assert oauth.extract_form_fields(body_request) == {
        "code": "synthetic-code",
        "state": "synthetic-state",
    }


def test_callback_endpoint_is_public_post_only(main_module, monkeypatch):
    seen = {}

    def _stub(fields, **_kwargs):
        seen["fields"] = dict(fields)
        return oauth.private_redirect()

    monkeypatch.setattr(main_module.oauth, "handle_oauth_callback", _stub)
    request = _Request(form={"code": SYNTHETIC_CODE, "state": "synthetic-state"})

    response = main_module.sharepoint_oauth_callback(request)

    assert response.status == 302
    assert seen["fields"] == request.form
    _assert_private(response)

    bad = _Request(form={"code": SYNTHETIC_CODE}, method="GET")
    refusal = main_module.sharepoint_oauth_callback(bad)
    assert refusal.status == 405
    _assert_private(refusal)


def test_callback_endpoint_rejects_sensitive_query_string(main_module, monkeypatch):
    def must_not_run(*_args, **_kwargs):
        raise AssertionError("callback must not process query-string credentials")

    monkeypatch.setattr(main_module.oauth, "handle_oauth_callback", must_not_run)
    request = _Request(args={"code": SYNTHETIC_CODE, "state": "synthetic-state"})

    response = main_module.sharepoint_oauth_callback(request)

    assert response.status == 400
    _assert_private(response)


def test_callback_endpoint_wraps_oauth_errors_with_sanitized_400(main_module, monkeypatch):
    def _raise(_fields, **_kwargs):
        raise oauth.OAuthValidationError("synthetic_validation_failure")

    monkeypatch.setattr(main_module.oauth, "handle_oauth_callback", _raise)
    request = _Request(form={"code": SYNTHETIC_CODE, "state": "synthetic-state"})

    response = main_module.sharepoint_oauth_callback(request)

    assert response.status == 400
    assert response.json()["error"]["code"] == "invalid_request"
    assert "synthetic" not in response.body
    _assert_private(response)


def test_callback_endpoint_wraps_unexpected_errors_with_sanitized_500(
    main_module, monkeypatch, caplog
):
    sentinel = "synthetic-secret-that-must-never-be-logged"

    def _raise(_fields, **_kwargs):
        raise RuntimeError(sentinel)

    monkeypatch.setattr(main_module.oauth, "handle_oauth_callback", _raise)
    request = _Request(form={"code": SYNTHETIC_CODE, "state": "synthetic-state"})

    response = main_module.sharepoint_oauth_callback(request)

    assert response.status == 500
    assert response.json()["error"]["code"] == "internal"
    assert sentinel not in response.body
    _assert_private(response)
    # Only allow-listed fields reach the log; the exception, form data and
    # credentials are never interpolated into a message.
    assert '"outcome":"internal"' in caplog.text
    assert '"error_kind":"internal"' in caplog.text
    assert '"status":500' in caplog.text
    assert "request_id" in caplog.text
    for token in (sentinel, "synthetic-authorization-code", "synthetic-state"):
        assert token not in caplog.text

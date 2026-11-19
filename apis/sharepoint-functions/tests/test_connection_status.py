"""Proof for the authenticated SharePoint connection-status endpoint.

No real credentials, network calls or Firebase runtime are used: the HTTPS
runtime is stubbed exactly as in ``test_endpoint_behavior.py`` while Firestore,
MSAL and cache decryption are replaced by in-memory fakes.
"""
from __future__ import annotations

import importlib
import json
import logging
import sys
import types
from collections.abc import Mapping
from typing import Any

import pytest

import auth
import oauth
import responses
from stores import sharepoint_store


class _FakeResponse:
    def __init__(self, body: str, status: int, headers: dict, mimetype: str | None = None):
        self.body = body
        self.status = status
        self.headers = dict(headers)
        self.mimetype = mimetype

    def json(self) -> Any:
        return json.loads(self.body)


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


class _Request:
    def __init__(self, headers=None, method="GET"):
        self.headers = dict(headers or {})
        self.method = method


def _context() -> auth.AuthContext:
    return auth.AuthContext(
        uid="uid-1",
        email="user@example.test",
        company_id="company-a",
        is_admin=False,
        role=None,
        claims={"uid": "uid-1", "companyId": "company-a"},
    )


class _FakeStore:
    def __init__(self, settings=None, envelope=None, error=None):
        self._settings = settings
        self._envelope = envelope
        self._error = error
        self.requested_companies: list[str] = []
        self.envelope_requests: list[tuple[str, str]] = []
        self.saved_settings: list[tuple[str, dict[str, Any]]] = []
        self.saved_envelopes: list[tuple[str, str, dict[str, Any]]] = []

    def get_settings(self, company_id: str) -> dict[str, Any]:
        self.requested_companies.append(company_id)
        if self._error is not None:
            raise self._error
        if self._settings is None:
            raise sharepoint_store.NotFoundError()
        return self._settings

    def get_token_envelope(self, company_id: str, purpose: str) -> dict[str, Any]:
        self.envelope_requests.append((company_id, purpose))
        if self._envelope is None:
            raise sharepoint_store.NotFoundError()
        return self._envelope

    def save_settings(self, company_id: str, payload: Mapping[str, Any]) -> dict[str, Any]:
        self.saved_settings.append((company_id, dict(payload)))
        return dict(self._settings or {})

    def save_token_envelope(self, company_id: str, purpose: str, envelope: Mapping[str, Any]):
        self.saved_envelopes.append((company_id, purpose, dict(envelope)))
        return dict(envelope)


class _FakeMsal:
    def __init__(self, result=None, build_error=None, cache_after=None):
        self._result = result if result is not None else {"access_token": "fake-access-token"}
        self._build_error = build_error
        self._cache_after = cache_after
        self.build_calls: list[str] = []
        self.serialize_calls = 0
        self.silent_calls = 0
        self.encrypt_calls: list[tuple[str, str, str, Any]] = []

    def build_confidential_client(self, settings, serialized_cache):
        self.build_calls.append(serialized_cache)
        if self._build_error is not None:
            raise self._build_error
        return types.SimpleNamespace()

    def acquire_token_silent(self, client, settings):
        self.silent_calls += 1
        return self._result

    def serialize_token_cache(self, client):
        self.serialize_calls += 1
        return (
            self._cache_after
            if self._cache_after is not None
            else "restored-serialized-cache"
        )


def _envelope(key_version: int = 2) -> dict[str, Any]:
    """Synthetic, well-formed envelope fixture (no real key material)."""
    return {
        "algorithm": "AES-256-GCM",
        "keyVersion": key_version,
        "nonce_b64": "AAAAAAAAAAAAAAAA",
        "ciphertext_b64": "AAAA",
        "aad": "v1|company-a|msal-cache-v1",
        "updatedAt": "2026-11-19T10:20:00Z",
    }


def _connection(status="connected") -> dict[str, Any]:
    return {
        "companyId": "company-a",
        "sharepointConnection": {
            "enabled": True,
            "status": status,
            "firebaseUid": "uid-1",
            "msObjectId": "object-id-bound",
            "msTenantId": "tenant-bound",
            "accountEmail": "sharepoint-user@example.test",
            "lastSuccessfulSyncAt": "2026-11-19T10:20:00Z",
        },
    }


def _authorized_request(method="GET"):
    return _Request(headers={"Authorization": "Bearer token-value"}, method=method)


def _patch_deps(
    main_module,
    monkeypatch,
    store,
    msal_result=None,
    build_error=None,
    decrypt_error=None,
    cache_after=None,
):
    monkeypatch.setattr(oauth, "_FirestoreOAuthStore", lambda: store)
    fake_msal = _FakeMsal(
        result=msal_result, build_error=build_error, cache_after=cache_after
    )
    monkeypatch.setattr(oauth, "_default_msal", lambda: fake_msal)
    decrypt_calls: list[tuple[Any, str, str]] = []

    def _decrypt(envelope, tenant, purpose):
        decrypt_calls.append((envelope, tenant, purpose))
        if decrypt_error is not None:
            raise decrypt_error
        return "restored-serialized-cache"

    def _encrypt(text, tenant, purpose, key_version=None):
        fake_msal.encrypt_calls.append((text, tenant, purpose, key_version))
        return types.SimpleNamespace(
            to_dict=lambda: {"ciphertext_marker": text, "keyVersion": key_version}
        )

    monkeypatch.setattr(oauth.crypto, "decrypt_blob", _decrypt)
    monkeypatch.setattr(oauth.crypto, "encrypt_blob", _encrypt)
    monkeypatch.setattr(
        main_module.auth,
        "resolve_auth_context",
        lambda *_args, **_kwargs: _context(),
    )
    return fake_msal, decrypt_calls


def _assert_private(response):
    for key, value in responses.PRIVATE_NO_STORE_HEADERS.items():
        assert response.headers[key] == value


def test_connection_status_no_record_returns_disabled(main_module, monkeypatch):
    store = _FakeStore()
    _patch_deps(main_module, monkeypatch, store)

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json() == {"enabled": False, "status": "disabled"}
    assert store.requested_companies == ["company-a"]
    _assert_private(response)


def test_connection_status_connected_with_valid_silent_token(main_module, monkeypatch):
    store = _FakeStore(_connection(), envelope={"algorithm": "AES-256-GCM"})
    msal, decrypt_calls = _patch_deps(
        main_module, monkeypatch, store, msal_result={"access_token": "fake-access-token"}
    )

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json() == {
        "enabled": True,
        "status": "connected",
        "accountEmail": "sharepoint-user@example.test",
        "lastSuccessfulSyncAt": "2026-11-19T10:20:00Z",
    }
    assert msal.silent_calls == 1
    assert msal.build_calls == ["restored-serialized-cache"]
    assert decrypt_calls[0][1:] == ("company-a", oauth.MSAL_CACHE_PURPOSE)
    assert store.saved_settings == []
    assert store.saved_envelopes == []
    assert msal.encrypt_calls == []
    _assert_private(response)


def test_connection_status_persists_refreshed_cache_with_original_key_version(
    main_module, monkeypatch
):
    store = _FakeStore(_connection(), envelope=_envelope(key_version=2))
    msal, _ = _patch_deps(
        main_module,
        monkeypatch,
        store,
        msal_result={"access_token": "fake-access-token"},
        cache_after="rotated-serialized-cache",
    )

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json()["status"] == "connected"
    assert msal.serialize_calls == 1
    assert msal.encrypt_calls == [
        ("rotated-serialized-cache", "company-a", oauth.MSAL_CACHE_PURPOSE, 2)
    ]
    assert store.saved_envelopes == [
        (
            "company-a",
            oauth.MSAL_CACHE_PURPOSE,
            {"ciphertext_marker": "rotated-serialized-cache", "keyVersion": 2},
        )
    ]
    assert store.saved_settings == []
    _assert_private(response)


def test_connection_status_cache_persist_failure_is_best_effort(
    main_module, monkeypatch, caplog
):
    sentinel = "INTERNAL_PERSIST_DETAIL_MUST_NOT_LEAK_4b8d"
    store = _FakeStore(_connection(), envelope=_envelope())

    def _fail(*_args, **_kwargs):
        raise RuntimeError(sentinel)

    monkeypatch.setattr(store, "save_token_envelope", _fail)
    _patch_deps(
        main_module,
        monkeypatch,
        store,
        msal_result={"access_token": "fake-access-token"},
        cache_after="rotated-serialized-cache",
    )

    with caplog.at_level(logging.INFO):
        response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json()["status"] == "connected"
    assert sentinel not in response.body
    assert sentinel not in caplog.text
    assert '"outcome":"cache_persist_failed"' in caplog.text
    assert store.saved_settings == []
    _assert_private(response)


@pytest.mark.parametrize(
    "error_code",
    ["invalid_grant", "expired_token", "consent_required", "interaction_required"],
)
def test_connection_status_token_failure_persists_problems(main_module, monkeypatch, error_code):
    settings = _connection()
    store = _FakeStore(settings, envelope={"algorithm": "AES-256-GCM"})
    _patch_deps(main_module, monkeypatch, store, msal_result={"error": error_code})

    response = main_module.sharepoint_connection_status(_authorized_request())

    body = response.json()
    assert body["enabled"] is True
    assert body["status"] == "problems"
    assert body.get("reason") == "reconnect_required"
    assert error_code not in response.body
    assert len(store.saved_settings) == 1
    persisted = store.saved_settings[0][1]["sharepointConnection"]
    assert persisted["status"] == "problems"
    assert persisted["firebaseUid"] == "uid-1"
    assert persisted["msObjectId"] == "object-id-bound"
    assert persisted["msTenantId"] == "tenant-bound"
    assert persisted["accountEmail"] == "sharepoint-user@example.test"
    assert persisted["lastSuccessfulSyncAt"] == "2026-11-19T10:20:00Z"
    _assert_private(response)


def test_connection_status_unknown_token_error_never_leaks_details(
    main_module, monkeypatch, caplog
):
    sentinel_email = "attacker@example.test"
    sentinel_tenant = "tenant-secret-4b8d"
    sentinel_error = (
        "AADSTS12345: invalid_grant for user@example.test tenant tenant-secret-4b8d"
    )
    store = _FakeStore(_connection(), envelope={"algorithm": "AES-256-GCM"})
    _patch_deps(main_module, monkeypatch, store, msal_result={"error": sentinel_error})

    with caplog.at_level(logging.INFO):
        response = main_module.sharepoint_connection_status(_authorized_request())

    body = response.json()
    assert body["status"] == "connected"
    assert body.get("reason") is None
    for sentinel in (sentinel_email, sentinel_tenant, sentinel_error, "AADSTS12345"):
        assert sentinel not in response.body
        assert sentinel not in caplog.text
    _assert_private(response)


def test_connection_status_syncing_is_read_through(main_module, monkeypatch):
    store = _FakeStore(_connection(status="syncing"), envelope={"algorithm": "AES-256-GCM"})
    msal, _ = _patch_deps(main_module, monkeypatch, store)

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json()["status"] == "syncing"
    assert msal.silent_calls == 0
    assert store.saved_settings == []
    _assert_private(response)


def test_connection_status_unknown_persisted_status_is_problems(main_module, monkeypatch):
    settings = {
        "companyId": "company-a",
        "sharepointConnection": {"enabled": True, "status": "stale-unexpected-value"},
    }
    _patch_deps(main_module, monkeypatch, _FakeStore(settings))

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    body = response.json()
    assert body["status"] == "problems"
    assert body["enabled"] is True
    assert "accountEmail" not in body
    assert "lastSuccessfulSyncAt" not in body
    _assert_private(response)


def test_connection_status_missing_sync_timestamp_stays_absent(main_module, monkeypatch):
    settings = {
        "companyId": "company-a",
        "sharepointConnection": {
            "enabled": True,
            "status": "connected",
            "accountEmail": "sharepoint-user@example.test",
        },
    }
    _patch_deps(main_module, monkeypatch, _FakeStore(settings))

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert "lastSuccessfulSyncAt" not in response.json()
    assert response.json()["status"] == "connected"
    _assert_private(response)


def test_connection_status_disabled_when_integration_is_off(main_module, monkeypatch):
    settings = {
        "companyId": "company-a",
        "sharepointConnection": {
            "enabled": False,
            "status": "connected",
            "accountEmail": "sharepoint-user@example.test",
        },
    }
    _patch_deps(main_module, monkeypatch, _FakeStore(settings))

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json() == {"enabled": False, "status": "disabled"}
    _assert_private(response)


def test_connection_status_store_failure_returns_neutral_problems(main_module, monkeypatch):
    sentinel = "INTERNAL_DETAIL_MUST_NOT_LEAK_4b8d"
    _patch_deps(main_module, monkeypatch, _FakeStore(error=RuntimeError(sentinel)))

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json() == {"enabled": False, "status": "problems"}
    assert sentinel not in response.body
    _assert_private(response)


def test_connection_status_returns_private_headers(main_module, monkeypatch):
    _patch_deps(main_module, monkeypatch, _FakeStore())

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    _assert_private(response)


@pytest.mark.parametrize("method", ["POST", "PUT", "DELETE"])
def test_connection_status_rejects_non_get_with_405(main_module, monkeypatch, method):
    _patch_deps(main_module, monkeypatch, _FakeStore())

    response = main_module.sharepoint_connection_status(
        _authorized_request(method=method)
    )

    assert response.status == 405
    assert response.json()["error"]["code"] == "invalid_request"
    _assert_private(response)


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Basic abc"}])
def test_connection_status_requires_authenticated_bearer(main_module, monkeypatch, headers):
    def must_not_resolve(*_args, **_kwargs):
        raise AssertionError("status must not be read for an unauthenticated request")

    monkeypatch.setattr(main_module.auth, "resolve_auth_context", must_not_resolve)

    response = main_module.sharepoint_connection_status(_Request(headers=headers))

    assert response.status == 401
    assert response.json() == responses.private_error(
        responses.ErrorKind.UNAUTHORIZED
    )[1]
    _assert_private(response)

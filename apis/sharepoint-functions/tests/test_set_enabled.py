"""Mock-proof for the authenticated SharePoint integration toggle endpoint.

Every identifier and payload is synthetic. The fake store fails loudly on any
token or business-document write, proving the toggle only flips the integration
flag and its status projection.
"""
from __future__ import annotations

import importlib
import json
import sys
import types
from collections.abc import Mapping
from typing import Any

import oauth
import pytest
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
    def __init__(self, headers=None, method="POST", body=None):
        self.headers = dict(headers or {})
        self.method = method
        self._body = body

    def get_json(self, silent=True):
        return self._body


def _context() -> Any:
    return types.SimpleNamespace(
        uid="uid-1",
        email="user@example.test",
        company_id="company-a",
        is_admin=False,
        role=None,
        claims={"uid": "uid-1", "companyId": "company-a"},
    )


def _settings(status="connected", enabled=True) -> dict[str, Any]:
    return {
        "companyId": "company-a",
        oauth.SHAREPOINT_CONNECTION_FIELD: {
            "enabled": enabled,
            "status": status,
            "firebaseUid": "uid-1",
            "msObjectId": "object-id-preserved",
            "msTenantId": "tenant-preserved",
            "accountEmail": "sharepoint-user@example.test",
            "lastSuccessfulSyncAt": "2026-11-19T10:20:00Z",
        },
        "businessDocumentField": "must-survive-toggle",
        "uploadMetadata": {"author": "uid-1", "jobId": "job-1"},
    }


class _FakeStore:
    def __init__(self, settings=None):
        self.settings: dict[str, Any] = dict(settings or {})
        self.saved: list[tuple[str, dict[str, Any]]] = []
        self.token_writes: list[str] = []

    def get_settings(self, company_id: str) -> dict[str, Any]:
        if not self.settings:
            raise sharepoint_store.NotFoundError()
        return dict(self.settings)

    def save_settings(self, company_id: str, payload: Mapping[str, Any]) -> dict[str, Any]:
        self.saved.append((company_id, dict(payload)))
        self.settings = {**self.settings, **dict(payload)}
        return dict(self.settings)

    def save_token_envelope(self, *_args, **_kwargs):
        self.token_writes.append("save")
        raise AssertionError("toggle must not write a token envelope")

    def delete_token_envelope(self, *_args, **_kwargs):
        self.token_writes.append("delete")
        raise AssertionError("toggle must not delete a token envelope")

    def enqueue_upload(self, *_args, **_kwargs):
        raise AssertionError("toggle must not touch upload documents")

    def record_audit_event(self, *_args, **_kwargs):
        raise AssertionError("toggle must not touch audit documents")


def _authorized_request(body=None, method="POST"):
    return _Request(
        headers={"Authorization": "Bearer token-value"},
        method=method,
        body=body,
    )


def _patch_deps(main_module, monkeypatch, store):
    monkeypatch.setattr(oauth, "_FirestoreOAuthStore", lambda: store)
    monkeypatch.setattr(
        main_module.auth, "resolve_auth_context", lambda *_a, **_k: _context()
    )


def _assert_private(response):
    for key, value in responses.PRIVATE_NO_STORE_HEADERS.items():
        assert response.headers[key] == value


def test_disable_marks_disabled_and_preserves_every_other_field(main_module, monkeypatch):
    store = _FakeStore(_settings())
    _patch_deps(main_module, monkeypatch, store)

    response = main_module.sharepoint_set_enabled(_authorized_request({"enabled": False}))

    assert response.status == 200
    assert response.json() == {"enabled": False, "status": "disabled"}
    connection = store.settings[oauth.SHAREPOINT_CONNECTION_FIELD]
    assert connection["enabled"] is False
    assert connection["status"] == "disabled"
    assert connection["accountEmail"] == "sharepoint-user@example.test"
    assert connection["msObjectId"] == "object-id-preserved"
    assert connection["msTenantId"] == "tenant-preserved"
    assert connection["lastSuccessfulSyncAt"] == "2026-11-19T10:20:00Z"
    assert store.settings["businessDocumentField"] == "must-survive-toggle"
    assert store.settings["uploadMetadata"] == {"author": "uid-1", "jobId": "job-1"}
    assert store.token_writes == []
    _assert_private(response)


def test_enable_from_disabled_returns_disconnected(main_module, monkeypatch):
    store = _FakeStore(_settings(status="disabled", enabled=False))
    _patch_deps(main_module, monkeypatch, store)

    response = main_module.sharepoint_set_enabled(_authorized_request({"enabled": True}))

    assert response.status == 200
    assert response.json() == {"enabled": True, "status": "disconnected"}
    connection = store.settings[oauth.SHAREPOINT_CONNECTION_FIELD]
    assert connection["enabled"] is True
    assert connection["status"] == "disconnected"
    assert connection["accountEmail"] == "sharepoint-user@example.test"
    assert store.token_writes == []
    _assert_private(response)


def test_enable_without_stored_settings_returns_disconnected(main_module, monkeypatch):
    store = _FakeStore()
    _patch_deps(main_module, monkeypatch, store)

    response = main_module.sharepoint_set_enabled(_authorized_request({"enabled": True}))

    assert response.status == 200
    assert response.json() == {"enabled": True, "status": "disconnected"}
    assert store.settings[oauth.SHAREPOINT_CONNECTION_FIELD] == {
        "enabled": True,
        "status": "disconnected",
    }
    _assert_private(response)


@pytest.mark.parametrize("status", ["disconnected", "connected", "syncing", "problems"])
def test_enable_preserves_prior_non_disabled_status(main_module, monkeypatch, status):
    store = _FakeStore(_settings(status=status, enabled=False))
    _patch_deps(main_module, monkeypatch, store)

    response = main_module.sharepoint_set_enabled(_authorized_request({"enabled": True}))

    assert response.json() == {"enabled": True, "status": status}
    assert store.settings[oauth.SHAREPOINT_CONNECTION_FIELD]["status"] == status
    _assert_private(response)


@pytest.mark.parametrize(
    "body",
    [
        None,
        [],
        {},
        {"enabled": "true"},
        {"enabled": 1},
        {"enabled": None},
    ],
)
def test_invalid_enabled_value_returns_400_without_writing(main_module, monkeypatch, body):
    store = _FakeStore(_settings())
    _patch_deps(main_module, monkeypatch, store)

    response = main_module.sharepoint_set_enabled(_authorized_request(body))

    assert response.status == 400
    assert response.json()["error"]["code"] == "invalid_request"
    assert store.saved == []
    _assert_private(response)


def test_helper_rejects_non_bool_enabled(main_module, monkeypatch):
    store = _FakeStore(_settings())
    with pytest.raises(ValueError):
        oauth.set_integration_enabled(_context(), "true", store=store)
    assert store.saved == []


@pytest.mark.parametrize("method", ["GET", "PUT", "DELETE"])
def test_set_enabled_rejects_non_post_with_405(main_module, monkeypatch, method):
    store = _FakeStore(_settings())
    _patch_deps(main_module, monkeypatch, store)

    response = main_module.sharepoint_set_enabled(
        _authorized_request({"enabled": True}, method=method)
    )

    assert response.status == 405
    assert response.json()["error"]["code"] == "invalid_request"
    assert store.saved == []
    _assert_private(response)


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Basic abc"}])
def test_set_enabled_requires_authenticated_bearer(main_module, monkeypatch, headers):
    def must_not_resolve(*_args, **_kwargs):
        raise AssertionError("toggle must not run for an unauthenticated request")

    monkeypatch.setattr(main_module.auth, "resolve_auth_context", must_not_resolve)

    response = main_module.sharepoint_set_enabled(
        _Request(headers=headers, body={"enabled": True})
    )

    assert response.status == 401
    assert response.json() == responses.private_error(
        responses.ErrorKind.UNAUTHORIZED
    )[1]
    _assert_private(response)

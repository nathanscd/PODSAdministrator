"""Tracer proof for the authenticated SharePoint connection-status endpoint.

No real credentials, network calls or Firebase runtime are used: the HTTPS
runtime is stubbed exactly as in ``test_endpoint_behavior.py`` and Firestore is
replaced by a small in-memory fake.
"""
from __future__ import annotations

import importlib
import json
import sys
import types
from typing import Any

import pytest

import auth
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
    def __init__(self, settings=None, error=None):
        self._settings = settings
        self._error = error
        self.requested_companies: list[str] = []

    def get_settings(self, company_id: str) -> dict[str, Any]:
        self.requested_companies.append(company_id)
        if self._error is not None:
            raise self._error
        if self._settings is None:
            raise sharepoint_store.NotFoundError()
        return self._settings


def _authorized_request(method="GET"):
    return _Request(headers={"Authorization": "Bearer token-value"}, method=method)


def _patch_store(main_module, monkeypatch, store):
    monkeypatch.setattr(
        main_module.sharepoint_store, "SharePointStore", lambda: store
    )
    monkeypatch.setattr(
        main_module.auth, "resolve_auth_context", lambda *_args, **_kwargs: _context()
    )


def _assert_private(response):
    for key, value in responses.PRIVATE_NO_STORE_HEADERS.items():
        assert response.headers[key] == value


def test_connection_status_no_record_returns_disabled(main_module, monkeypatch):
    store = _FakeStore()
    _patch_store(main_module, monkeypatch, store)

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json() == {"enabled": False, "status": "disabled"}
    assert store.requested_companies == ["company-a"]
    _assert_private(response)


def test_connection_status_connected_exposes_only_backend_values(main_module, monkeypatch):
    settings = {
        "companyId": "company-a",
        "sharepointConnection": {
            "enabled": True,
            "status": "connected",
            "accountEmail": "sharepoint-user@example.test",
            "lastSuccessfulSyncAt": "2026-11-19T10:20:00Z",
            "msObjectId": "object-id-must-not-leak",
        },
    }
    _patch_store(main_module, monkeypatch, _FakeStore(settings))

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json() == {
        "enabled": True,
        "status": "connected",
        "accountEmail": "sharepoint-user@example.test",
        "lastSuccessfulSyncAt": "2026-11-19T10:20:00Z",
    }
    assert "object-id-must-not-leak" not in response.body
    _assert_private(response)


def test_connection_status_unknown_persisted_status_is_problems(main_module, monkeypatch):
    settings = {
        "companyId": "company-a",
        "sharepointConnection": {"enabled": True, "status": "stale-unexpected-value"},
    }
    _patch_store(main_module, monkeypatch, _FakeStore(settings))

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
    _patch_store(main_module, monkeypatch, _FakeStore(settings))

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
    _patch_store(main_module, monkeypatch, _FakeStore(settings))

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json() == {"enabled": False, "status": "disabled"}
    _assert_private(response)


def test_connection_status_store_failure_returns_neutral_problems(main_module, monkeypatch):
    sentinel = "INTERNAL_DETAIL_MUST_NOT_LEAK_4b8d"
    store = _FakeStore(error=RuntimeError(sentinel))
    _patch_store(main_module, monkeypatch, store)

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    assert response.json() == {"enabled": False, "status": "problems"}
    assert sentinel not in response.body
    _assert_private(response)


def test_connection_status_returns_private_headers(main_module, monkeypatch):
    _patch_store(main_module, monkeypatch, _FakeStore())

    response = main_module.sharepoint_connection_status(_authorized_request())

    assert response.status == 200
    _assert_private(response)


@pytest.mark.parametrize("method", ["POST", "PUT", "DELETE"])
def test_connection_status_rejects_non_get_with_405(main_module, monkeypatch, method):
    _patch_store(main_module, monkeypatch, _FakeStore())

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

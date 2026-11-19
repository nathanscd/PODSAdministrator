"""Mock-proof for the authenticated SharePoint disconnect endpoint.

All identifiers and payloads are synthetic. No real credential, token, cache,
code, state, network call or Firebase runtime is used anywhere in this file.
"""
from __future__ import annotations

import importlib
import json
import logging
import sys
import types
from collections.abc import Mapping
from typing import Any

import graph_client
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
        self._body = body or {}

    def get_json(self, silent=False):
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


def _settings() -> dict[str, Any]:
    return {
        "companyId": "company-a",
        "sharepointConnection": {
            "enabled": True,
            "status": "connected",
            "firebaseUid": "uid-1",
            "msObjectId": "object-id-to-remove",
            "msTenantId": "tenant-to-remove",
            "accountEmail": "sharepoint-user@example.test",
            "connectedAt": "2026-11-19T10:00:00Z",
            "lastSuccessfulSyncAt": "2026-11-19T11:00:00Z",
        },
        "businessDocumentField": "must-survive-disconnect",
        "uploadMetadata": {"author": "uid-1", "jobId": "job-1"},
    }


class _FakeStore:
    def __init__(self, settings=None, envelope=None):
        self.settings: dict[str, Any] = dict(settings or {})
        self.tokens: dict[str, dict[str, Any]] = {}
        if envelope is not None:
            self.tokens[oauth.MSAL_CACHE_PURPOSE] = dict(envelope)
        self.events: list[str] = []
        self.deleted: list[tuple[str, str]] = []
        self.saved: list[tuple[str, dict[str, Any]]] = []
        self.business_writes: list[str] = []

    def get_settings(self, company_id: str) -> dict[str, Any]:
        if not self.settings:
            raise sharepoint_store.NotFoundError()
        return dict(self.settings)

    def get_connection(self, company_id: str) -> dict[str, Any] | None:
        return dict(self.settings) if self.settings else None

    def get_token_envelope(self, company_id: str, purpose: str) -> dict[str, Any]:
        if purpose not in self.tokens:
            raise sharepoint_store.NotFoundError()
        return dict(self.tokens[purpose])

    def delete_token_envelope(self, company_id: str, purpose: str) -> None:
        self.events.append("delete_token")
        self.deleted.append((company_id, purpose))
        self.tokens.pop(purpose, None)

    def save_settings(self, company_id: str, payload: Mapping[str, Any]) -> dict[str, Any]:
        self.events.append("save_settings")
        self.saved.append((company_id, dict(payload)))
        self.settings = {**self.settings, **dict(payload)}
        return dict(self.settings)

    def enqueue_upload(self, company_id, entry):
        self.business_writes.append("upload")
        raise AssertionError("disconnect must not touch upload collections")

    def record_audit_event(self, company_id, event):
        self.business_writes.append("audit")
        raise AssertionError("disconnect must not mutate authorship/audit fields")

    def save_token_envelope(self, company_id, purpose, envelope):
        self.business_writes.append("token_write")
        raise AssertionError("disconnect must not write a token envelope")


class _FakeMsal:
    def __init__(self, result=None):
        self.result = result
        self.build_calls: list[str] = []
        self.silent_calls = 0

    def build_confidential_client(self, settings, serialized_cache):
        self.build_calls.append(serialized_cache)
        return types.SimpleNamespace()

    def acquire_token_silent(self, client, settings):
        self.silent_calls += 1
        return self.result if self.result is not None else {"access_token": "synthetic-access"}


class _FakeGraph:
    def __init__(self, error=None):
        self.error = error
        self.revoked: list[str] = []

    def revoke_sign_in_sessions(self, access_token: str) -> None:
        self.revoked.append(access_token)
        if self.error is not None:
            raise graph_client.GraphClientError(self.error)


def _patch_deps(
    main_module,
    monkeypatch,
    store,
    msal=None,
    graph=None,
    decrypt_error=None,
):
    monkeypatch.setattr(oauth, "_FirestoreOAuthStore", lambda: store)
    monkeypatch.setattr(oauth, "_default_msal", lambda: msal or _FakeMsal())
    monkeypatch.setattr(oauth, "_default_graph", lambda: graph or _FakeGraph())

    def _decrypt(envelope, tenant, purpose):
        if decrypt_error is not None:
            raise decrypt_error
        return "restored-serialized-cache"

    monkeypatch.setattr(oauth.crypto, "decrypt_blob", _decrypt)
    monkeypatch.setattr(
        main_module.auth,
        "resolve_auth_context",
        lambda *_a, **_k: _context(),
    )


def _authorized_request(method="POST", body=None):
    return _Request(
        headers={"Authorization": "Bearer token-value"},
        method=method,
        body=body,
    )


def _assert_private(response):
    for key, value in responses.PRIVATE_NO_STORE_HEADERS.items():
        assert response.headers[key] == value


def test_disconnect_removes_envelope_and_marks_disconnected(main_module, monkeypatch):
    store = _FakeStore(_settings(), envelope={"algorithm": "AES-256-GCM"})
    _patch_deps(main_module, monkeypatch, store)

    response = main_module.sharepoint_disconnect(_authorized_request())

    assert response.status == 200
    assert response.json() == {"enabled": False, "status": "disconnected"}
    assert store.deleted == [("company-a", oauth.MSAL_CACHE_PURPOSE)]
    assert oauth.MSAL_CACHE_PURPOSE not in store.tokens
    connection = store.settings["sharepointConnection"]
    assert connection["enabled"] is False
    assert connection["status"] == "disconnected"
    assert "accountEmail" not in connection
    assert "msObjectId" not in connection
    assert "msTenantId" not in connection
    assert store.settings["businessDocumentField"] == "must-survive-disconnect"
    assert store.settings["uploadMetadata"] == {"author": "uid-1", "jobId": "job-1"}
    assert store.business_writes == []
    _assert_private(response)


def test_disconnect_revokes_before_local_cleanup(main_module, monkeypatch):
    store = _FakeStore(_settings(), envelope={"algorithm": "AES-256-GCM"})
    graph = _FakeGraph()
    events: list[str] = []
    original_revoke = graph.revoke_sign_in_sessions

    def _revoke(token):
        events.append("revoke")
        return original_revoke(token)

    monkeypatch.setattr(graph, "revoke_sign_in_sessions", _revoke)
    original_delete = store.delete_token_envelope

    def _delete(company, purpose):
        events.append("delete")
        return original_delete(company, purpose)

    monkeypatch.setattr(store, "delete_token_envelope", _delete)
    _patch_deps(main_module, monkeypatch, store, graph=graph)

    response = main_module.sharepoint_disconnect(_authorized_request())

    assert response.status == 200
    assert graph.revoked == ["synthetic-access"]
    assert events.index("revoke") < events.index("delete")
    _assert_private(response)


def test_disconnect_revocation_failure_does_not_block_or_leak(main_module, monkeypatch, caplog):
    sentinel = "AADSTS-SECRET-DETAIL-MUST-NOT-LEAK-4b8d"
    store = _FakeStore(_settings(), envelope={"algorithm": "AES-256-GCM"})
    graph = _FakeGraph(error=sentinel)
    _patch_deps(main_module, monkeypatch, store, graph=graph)

    with caplog.at_level(logging.INFO):
        response = main_module.sharepoint_disconnect(_authorized_request())

    assert response.status == 200
    assert response.json() == {"enabled": False, "status": "disconnected"}
    assert sentinel not in response.body
    assert sentinel not in caplog.text
    assert store.deleted == [("company-a", oauth.MSAL_CACHE_PURPOSE)]
    _assert_private(response)


def test_disconnect_without_silent_token_still_cleans_up(main_module, monkeypatch):
    store = _FakeStore(_settings())
    graph = _FakeGraph()
    _patch_deps(main_module, monkeypatch, store, graph=graph)

    response = main_module.sharepoint_disconnect(_authorized_request())

    assert response.status == 200
    assert graph.revoked == []
    assert store.deleted == [("company-a", oauth.MSAL_CACHE_PURPOSE)]
    assert store.settings["sharepointConnection"]["status"] == "disconnected"
    _assert_private(response)


def test_disconnect_ignores_credential_fields_in_body(main_module, monkeypatch):
    store = _FakeStore(_settings(), envelope={"algorithm": "AES-256-GCM"})
    graph = _FakeGraph()
    _patch_deps(main_module, monkeypatch, store, graph=graph)

    response = main_module.sharepoint_disconnect(
        _authorized_request(
            body={
                "code": "injected-code",
                "state": "injected-state",
                "token": "injected-token",
            }
        )
    )

    assert response.status == 200
    assert "injected-code" not in response.body
    assert "injected-state" not in response.body
    assert "injected-token" not in response.body
    assert graph.revoked == ["synthetic-access"]
    _assert_private(response)


@pytest.mark.parametrize("method", ["GET", "PUT", "DELETE"])
def test_disconnect_rejects_non_post_with_405(main_module, monkeypatch, method):
    store = _FakeStore(_settings())
    _patch_deps(main_module, monkeypatch, store)

    response = main_module.sharepoint_disconnect(_authorized_request(method=method))

    assert response.status == 405
    assert response.json()["error"]["code"] == "invalid_request"
    assert store.events == []
    _assert_private(response)


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Basic abc"}])
def test_disconnect_requires_authenticated_bearer(main_module, monkeypatch, headers):
    def must_not_resolve(*_args, **_kwargs):
        raise AssertionError("disconnect must not run for an unauthenticated request")

    monkeypatch.setattr(main_module.auth, "resolve_auth_context", must_not_resolve)

    response = main_module.sharepoint_disconnect(_Request(headers=headers))

    assert response.status == 401
    assert response.json() == responses.private_error(
        responses.ErrorKind.UNAUTHORIZED
    )[1]
    _assert_private(response)

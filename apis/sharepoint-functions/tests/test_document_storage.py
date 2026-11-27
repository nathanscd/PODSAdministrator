from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest

import document_storage
import graph_client
import oauth


class _OAuth:
    def __init__(self, status: str = "connected", token: str = "delegated-token"):
        self.status = status
        self.token = token
        self.token_calls = 0

    def get_connection_status(self, _ctx: Any) -> dict[str, Any]:
        return {
            "enabled": self.status != "disabled",
            "status": self.status,
            "accountEmail": "user@example.test",
        }

    def get_delegated_graph_token(self, _ctx: Any) -> str:
        self.token_calls += 1
        if self.status != "connected":
            raise oauth.DelegatedTokenError("connection_required")
        return self.token


class _Graph:
    def __init__(self, error: graph_client.GraphClientError | None = None):
        self.error = error
        self.calls: list[tuple[str, tuple[Any, ...]]] = []

    def _guard(self) -> None:
        if self.error is not None:
            raise self.error

    def list_sites(self, token: str) -> list[dict[str, Any]]:
        self.calls.append(("list_sites", (token,)))
        self._guard()
        return [
            {
                "id": "site-1",
                "name": "Administração",
                "webUrl": "https://example.sharepoint.com/sites/admin",
            }
        ]

    def get_site(self, token: str, site_id: str) -> dict[str, Any]:
        self.calls.append(("get_site", (token, site_id)))
        self._guard()
        return {"id": site_id, "name": "Administração"}

    def list_site_drives(self, token: str, site_id: str) -> list[dict[str, Any]]:
        self.calls.append(("list_site_drives", (token, site_id)))
        self._guard()
        return [{"id": "drive-1", "name": "Documentos", "webUrl": "https://example.test"}]

    def list_drive_children(
        self, token: str, drive_id: str, item_id: str
    ) -> list[dict[str, Any]]:
        self.calls.append(("list_drive_children", (token, drive_id, item_id)))
        self._guard()
        return [
            {
                "id": "file-1",
                "name": "Plano.pdf",
                "file": {"mimeType": "application/pdf"},
                "size": 2048,
                "lastModifiedDateTime": "2026-11-19T10:20:00Z",
                "createdDateTime": "2026-11-18T10:20:00Z",
                "eTag": "etag-1",
                "createdBy": {"user": {"displayName": "Maria"}},
                "webUrl": "https://example.test/Plano.pdf",
                "parentReference": {"id": "root"},
            }
        ]

    def search_drive_items(self, token: str, drive_id: str, query: str) -> list[dict[str, Any]]:
        self.calls.append(("search_drive_items", (token, drive_id, query)))
        self._guard()
        return self.list_drive_children(token, drive_id, "root")


_CTX = SimpleNamespace(uid="uid-1", company_id="company-1")


def _result(oauth_module: _OAuth, graph_module: _Graph, params=None) -> dict[str, Any]:
    return document_storage.list_documents(
        _CTX, params, oauth_module=oauth_module, graph_module=graph_module
    )


def test_disconnected_connection_returns_no_items_and_no_token_call() -> None:
    oauth_module = _OAuth(status="disconnected")
    graph_module = _Graph()

    result = _result(oauth_module, graph_module)

    assert result["items"] == []
    assert result["capabilities"] == {"delegatedRead": False, "r2Staging": False}
    assert result["connection"]["status"] == "disconnected"
    assert oauth_module.token_calls == 0
    assert graph_module.calls == []


def test_root_lists_delegated_sharepoint_sites() -> None:
    result = _result(_OAuth(), _Graph())

    assert result["capabilities"] == {"delegatedRead": True, "r2Staging": False}
    assert result["items"][0]["id"] == "site-1"
    assert result["items"][0]["siteId"] == "site-1"
    assert result["items"][0]["kind"] == "folder"
    assert result["items"][0]["source"] == "sharepoint"


def test_site_lists_document_libraries() -> None:
    result = _result(_OAuth(), _Graph(), {"siteId": "site-1"})

    assert result["items"][0]["id"] == "drive-1"
    assert result["items"][0]["siteId"] == "site-1"
    assert result["items"][0]["driveId"] == "drive-1"


def test_drive_lists_children_with_real_metadata() -> None:
    result = _result(
        _OAuth(), _Graph(), {"siteId": "site-1", "driveId": "drive-1", "parentId": "root"}
    )

    item = result["items"][0]
    assert item["name"] == "Plano.pdf"
    assert item["mimeType"] == "application/pdf"
    assert item["sizeBytes"] == 2048
    assert item["createdBy"] == "Maria"
    assert item["eTag"] == "etag-1"
    assert item["parentId"] == "root"


def test_search_requires_drive() -> None:
    with pytest.raises(document_storage.DocumentStorageError) as error:
        _result(_OAuth(), _Graph(), {"query": "plano"})

    assert error.value.code == "drive_required"


def test_graph_permission_error_is_mapped_to_friendly_code() -> None:
    graph_module = _Graph(graph_client.GraphClientError("graph_http_403"))

    with pytest.raises(document_storage.DocumentStorageError) as error:
        _result(_OAuth(), graph_module)

    assert error.value.code == "delegated_read_unavailable"
    assert document_storage.ERROR_STATUSES[error.value.code] == 503


@pytest.mark.parametrize("params", [{"siteId": "bad id"}, {"query": "x" * 81}])
def test_invalid_params_are_rejected(params) -> None:
    with pytest.raises(document_storage.DocumentStorageError) as error:
        _result(_OAuth(), _Graph(), params)

    assert error.value.code == "invalid_request"

from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest

import oauth
import sharepoint_files


class _OAuth:
    def __init__(self, status: str = "connected") -> None:
        self.status = status
        self.token_calls = 0

    def get_connection_status(self, _ctx: Any) -> dict[str, Any]:
        return {"status": self.status, "accountEmail": "user@example.test"}

    def get_delegated_graph_token(self, _ctx: Any) -> str:
        self.token_calls += 1
        if self.status != "connected":
            raise oauth.DelegatedTokenError("connection_required")
        return "delegated-token"


class _Graph:
    def __init__(self, existing: set[str] | None = None) -> None:
        self.existing = existing or set()
        self.uploads: list[tuple[str, str, str, bytes]] = []
        self.downloads: list[tuple[str, str, str]] = []

    def drive_root_file_exists(self, _token: str, filename: str) -> bool:
        return filename in self.existing

    def upload_default_drive_file(
        self, _token: str, filename: str, mime: str, content: bytes
    ) -> dict[str, Any]:
        self.uploads.append((_token, filename, mime, content))
        return {
            "id": "item-1",
            "name": filename,
            "file": {"mimeType": mime},
            "size": len(content),
            "parentReference": {"id": "root", "driveId": "drive-1"},
            "webUrl": "https://example.sharepoint.com/item-1",
        }

    def download_drive_item(
        self, _token: str, drive_id: str, item_id: str
    ) -> tuple[bytes, dict[str, Any]]:
        self.downloads.append((_token, drive_id, item_id))
        return b"conteudo", {"mime": "text/plain", "name": "Relatorio.txt"}


_CTX = SimpleNamespace(
    uid="uid-1",
    email="user@example.test",
    company_id="company-1",
    claims={"name": "Maria"},
)


def test_upload_returns_item_with_author_without_token() -> None:
    oauth_module = _OAuth()
    graph_module = _Graph()

    result = sharepoint_files.upload_file(
        _CTX,
        "Relatorio.txt",
        "text/plain",
        b"conteudo",
        oauth_module=oauth_module,
        graph_module=graph_module,
    )

    assert result["id"] == "item-1"
    assert result["name"] == "Relatorio.txt"
    assert result["driveId"] == "drive-1"
    assert result["author"] == {
        "uid": "uid-1",
        "name": "Maria",
        "email": "user@example.test",
    }
    assert "delegated-token" not in str(result)


def test_upload_does_not_overwrite_existing_file() -> None:
    graph_module = _Graph(existing={"Relatorio.txt"})

    result = sharepoint_files.upload_file(
        _CTX,
        "Relatorio.txt",
        "text/plain",
        b"conteudo",
        oauth_module=_OAuth(),
        graph_module=graph_module,
    )

    assert result["name"].startswith("Relatorio-")
    assert result["name"].endswith(".txt")
    assert graph_module.uploads[0][1] == result["name"]


def test_unsupported_upload_is_rejected_before_token() -> None:
    oauth_module = _OAuth()

    with pytest.raises(sharepoint_files.SharePointFileError) as error:
        sharepoint_files.upload_file(
            _CTX,
            "arquivo.exe",
            "application/octet-stream",
            b"conteudo",
            oauth_module=oauth_module,
            graph_module=_Graph(),
        )

    assert error.value.code == "unsupported_media_type"
    assert oauth_module.token_calls == 0


def test_disconnected_upload_returns_connection_required() -> None:
    with pytest.raises(sharepoint_files.SharePointFileError) as error:
        sharepoint_files.upload_file(
            _CTX,
            "Relatorio.txt",
            "text/plain",
            b"conteudo",
            oauth_module=_OAuth(status="disconnected"),
            graph_module=_Graph(),
        )

    assert error.value.code == "connection_required"


def test_download_returns_content_and_metadata() -> None:
    graph_module = _Graph()

    content, mime, name = sharepoint_files.get_file_content(
        _CTX,
        "drive-1",
        "item-1",
        oauth_module=_OAuth(),
        graph_module=graph_module,
    )

    assert content == b"conteudo"
    assert mime == "text/plain"
    assert name == "Relatorio.txt"
    assert graph_module.downloads == [("delegated-token", "drive-1", "item-1")]


def test_download_rejects_invalid_identifiers_before_token() -> None:
    oauth_module = _OAuth()

    with pytest.raises(sharepoint_files.SharePointFileError) as error:
        sharepoint_files.get_file_content(
            _CTX,
            "drive com espaco",
            "item-1",
            oauth_module=oauth_module,
            graph_module=_Graph(),
        )

    assert error.value.code == "invalid_request"
    assert oauth_module.token_calls == 0

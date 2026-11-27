from __future__ import annotations

import io
import json
from types import SimpleNamespace
from typing import Any

import pytest

import config
import google_drive_client as drive_client

_CTX = SimpleNamespace(uid="user-1", company_id="company-a", email=None, claims={})

_SETTINGS = config.SharePointSettings(
    project_id="test-project",
    ms_client_id="test-client",
    ms_tenant_id="test-tenant",
    google_client_id="synthetic-google-client",
    google_redirect_uri="https://app.example.test/google/callback",
)


class FakeStore:
    def __init__(self) -> None:
        self.settings = {
            "company-a": {
                "googleDriveConnection": {
                    "status": "connected",
                    "enabled": True,
                    "folderId": "synthetic-folder",
                }
            }
        }

    def get_connection(self, company_id: str) -> dict[str, Any]:
        return self.settings.get(company_id, {})

    def save_settings(self, company_id: str, payload: dict[str, Any]) -> dict[str, Any]:
        current = dict(self.settings.get(company_id, {}))
        current.update(payload)
        self.settings[company_id] = current
        return current


class FakeResponse:
    def __init__(self, payload: dict[str, Any], content: bytes = b"") -> None:
        self.status_code = 200
        self._payload = payload
        self.content = content

    def json(self) -> dict[str, Any]:
        return self._payload


class FakeRequests:
    def __init__(self, payload: dict[str, Any], content: bytes = b"") -> None:
        self.calls: list[dict[str, Any]] = []
        self.payload = payload
        self.content = content

    def request(self, method: str, url: str, **kwargs: Any) -> FakeResponse:
        self.calls.append({"method": method, "url": url, **kwargs})
        return FakeResponse(self.payload, self.content)

    def post(self, url: str, **kwargs: Any) -> FakeResponse:
        self.calls.append({"method": "POST", "url": url, **kwargs})
        return FakeResponse(self.payload, self.content)


@pytest.fixture
def token(monkeypatch: pytest.MonkeyPatch) -> None:
    import google_drive_oauth

    monkeypatch.setattr(
        google_drive_oauth,
        "get_valid_access_token",
        lambda *args, **kwargs: "synthetic-access",
    )


def test_put_stream_sends_multipart_metadata_and_returns_drive_id(
    token: None,
) -> None:
    store = FakeStore()
    requests_module = FakeRequests({"id": "drive-file-1", "etag": "etag-1"})

    result = drive_client.put_stream(
        "documents/company/file.txt",
        io.BytesIO(b"conteudo"),
        "text/plain",
        {"fileid": "file-1", "name": "Notas.txt"},
        settings=_SETTINGS,
        ctx=_CTX,
        store=store,
        requests_module=requests_module,
    )

    assert result == {"key": "drive-file-1", "etag": "etag-1"}
    call = requests_module.calls[0]
    assert call["method"] == "POST"
    assert call["url"] == drive_client.UPLOAD_URL
    body = call["data"].decode("utf-8")
    metadata = body.split("\r\n\r\n", 1)[1].split("\r\n", 1)[0]
    assert json.loads(metadata)["name"] == "Notas.txt"
    assert json.loads(metadata)["parents"] == ["synthetic-folder"]
    assert call["headers"]["Authorization"] == "Bearer synthetic-access"


def test_get_stream_downloads_media_by_drive_id(token: None) -> None:
    store = FakeStore()
    requests_module = FakeRequests({}, b"conteudo")

    result = drive_client.get_stream(
        "drive-file-1",
        settings=_SETTINGS,
        ctx=_CTX,
        store=store,
        requests_module=requests_module,
    )

    assert result["Body"].read() == b"conteudo"
    call = requests_module.calls[0]
    assert call["url"] == f"{drive_client.FILES_URL}/drive-file-1"
    assert call["params"] == {"alt": "media"}

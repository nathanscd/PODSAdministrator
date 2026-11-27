from __future__ import annotations

import io
import types
from typing import Any

import pytest

import config
import file_storage
from google_drive_client import DriveUnavailableError
from stores import sharepoint_store

_CTX = types.SimpleNamespace(
    uid="user-1",
    email="user@example.test",
    company_id="company-a",
    claims={"name": "Usuario Teste"},
)


class FakeStore:
    def __init__(self) -> None:
        self.records: dict[tuple[str, str], dict[str, Any]] = {}

    def save_file(self, company_id: str, file_id: str, payload: Any) -> dict[str, Any]:
        record = dict(payload)
        record["id"] = file_id
        self.records[(company_id, file_id)] = record
        return record

    def get_file(self, company_id: str, file_id: str) -> dict[str, Any]:
        record = self.records.get((company_id, file_id))
        if record is None:
            raise sharepoint_store.NotFoundError()
        return record

    def list_files(self, company_id: str, limit: int = 200) -> list[dict[str, Any]]:
        return [record for (tenant, _), record in self.records.items() if tenant == company_id]


class FakeDrive:
    DriveUnavailableError = DriveUnavailableError

    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}
        self.last_metadata: dict[str, Any] = {}

    def put_stream(
        self,
        key: str,
        body: Any,
        content_type: str,
        metadata: Any = None,
        settings: Any = None,
        ctx: Any = None,
        store: Any = None,
    ) -> dict[str, str]:
        assert ctx is _CTX
        assert store is not None
        self.last_metadata = dict(metadata or {})
        self.objects["drive-file"] = body.read()
        return {"key": "drive-file", "etag": "drive-etag"}

    def get_stream(
        self,
        key: str,
        settings: Any = None,
        ctx: Any = None,
        store: Any = None,
    ) -> dict[str, Any]:
        assert ctx is _CTX
        return {"Body": io.BytesIO(self.objects[key])}


@pytest.fixture
def drive_settings(monkeypatch: pytest.MonkeyPatch) -> config.SharePointSettings:
    monkeypatch.setenv("GOOGLE_DRIVE_CLIENT_SECRET", "synthetic-google-secret")
    monkeypatch.setenv("SHAREPOINT_R2_ACCESS_KEY_ID", "synthetic-access")
    monkeypatch.setenv("SHAREPOINT_R2_SECRET_ACCESS_KEY", "synthetic-secret")
    return config.SharePointSettings(
        project_id="test-project",
        ms_client_id="test-client",
        ms_tenant_id="test-tenant",
        storage_provider="google_drive",
        google_client_id="synthetic-google-client",
        google_redirect_uri="https://app.example.test/google/callback",
    )


@pytest.fixture
def drive_ready(monkeypatch: pytest.MonkeyPatch) -> None:
    import google_drive_oauth

    monkeypatch.setattr(google_drive_oauth, "has_connection", lambda *args: True)


def test_save_file_uses_drive_adapter_and_stores_provider_key(
    drive_settings: config.SharePointSettings,
    drive_ready: None,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = FakeStore()
    drive = FakeDrive()
    monkeypatch.setattr(file_storage, "google_drive_client", drive)

    result = file_storage.save_file(
        _CTX,
        "Notas.txt",
        "text/plain",
        b"conteudo",
        store=store,
        settings=drive_settings,
    )

    record = store.records[("company-a", result["id"])]
    assert record["storageProvider"] == "google_drive"
    assert record["objectKey"] == "drive-file"
    assert "storageProvider" not in result
    assert "objectKey" not in result
    assert "r2Key" not in result
    assert drive.last_metadata["name"] == "Notas.txt"


def test_list_files_reports_google_drive_capability(
    drive_settings: config.SharePointSettings, drive_ready: None
) -> None:
    result = file_storage.list_files(
        _CTX, store=FakeStore(), settings=drive_settings
    )

    assert result["capabilities"]["googleDrive"] is True
    assert result["capabilities"]["r2Storage"] is False
    assert result["storage"] == {"kind": "google_drive"}


def test_get_file_content_uses_record_provider(
    drive_settings: config.SharePointSettings,
    drive_ready: None,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = FakeStore()
    drive = FakeDrive()
    monkeypatch.setattr(file_storage, "google_drive_client", drive)
    created = file_storage.save_file(
        _CTX,
        "Notas.txt",
        "text/plain",
        b"conteudo",
        store=store,
        settings=drive_settings,
    )

    content, mime, name = file_storage.get_file_content(
        _CTX, created["id"], store=store, settings=drive_settings
    )

    assert content == b"conteudo"
    assert mime == "text/plain"
    assert name == "Notas.txt"

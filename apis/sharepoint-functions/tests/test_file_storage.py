from __future__ import annotations

import io
import types
from typing import Any

import pytest

import config
import file_storage
from stores import sharepoint_store


class FakeStore:
    def __init__(self) -> None:
        self.records: dict[tuple[str, str], dict[str, Any]] = {}

    def save_file(self, company_id: str, file_id: str, payload: Any) -> dict[str, Any]:
        record = dict(payload)
        record["companyId"] = company_id
        record["id"] = file_id
        self.records[(company_id, file_id)] = record
        return record

    def get_file(self, company_id: str, file_id: str) -> dict[str, Any]:
        record = self.records.get((company_id, file_id))
        if record is None:
            raise sharepoint_store.NotFoundError()
        return record

    def list_files(self, company_id: str, limit: int = 200) -> list[dict[str, Any]]:
        return [
            record
            for (tenant, _file_id), record in self.records.items()
            if tenant == company_id
        ]


class FakeR2:
    def __init__(self) -> None:
        self.objects: dict[str, tuple[bytes, str]] = {}

    def put_stream(
        self,
        key: str,
        body: Any,
        content_type: str,
        metadata: Any = None,
        settings: Any = None,
    ) -> dict[str, str]:
        payload = body.read()
        self.objects[key] = (payload, content_type)
        return {"key": key, "etag": "etag-1"}

    def get_stream(self, key: str, settings: Any = None) -> Any:
        payload, _content_type = self.objects[key]
        return {"Body": io.BytesIO(payload)}


@pytest.fixture
def settings(monkeypatch: pytest.MonkeyPatch) -> config.SharePointSettings:
    monkeypatch.setenv("SHAREPOINT_R2_ACCESS_KEY_ID", "synthetic-access-key")
    monkeypatch.setenv("SHAREPOINT_R2_SECRET_ACCESS_KEY", "synthetic-secret-key")
    return config.SharePointSettings(
        project_id="test-project",
        ms_client_id="test-client",
        ms_tenant_id="test-tenant",
        ms_redirect_uri="https://app.example.test/callback",
        ms_allowed_tenant_ids=("test-tenant",),
        r2_account_id="account",
        r2_bucket="bucket",
        r2_endpoint="https://r2.example.test",
    )


@pytest.fixture
def ctx() -> Any:
    return types.SimpleNamespace(
        uid="user-1",
        email="user@example.test",
        company_id="company-a",
        claims={"name": "Usuário Teste"},
    )


def test_save_file_persists_authorship_without_exposing_storage_details(
    settings: config.SharePointSettings, ctx: Any
) -> None:
    store = FakeStore()
    r2 = FakeR2()
    content = b"conteudo de teste"

    result = file_storage.save_file(
        ctx,
        "Apresentacao.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        content,
        store=store,
        r2=r2,
        settings=settings,
    )

    assert result["name"] == "Apresentacao.docx"
    assert result["kind"] == "document"
    assert result["status"] == "stored"
    assert result["author"] == {
        "uid": "user-1",
        "name": "Usuário Teste",
        "email": "user@example.test",
    }
    assert "r2Key" not in result
    assert "r2ETag" not in result
    record = store.records[("company-a", result["id"])]
    assert record["ownerUid"] == ctx.uid
    assert record["contentHash"] == result["contentHash"]
    assert r2.objects[record["r2Key"]][0] == content


def test_list_files_filters_by_kind_and_keeps_storage_details_private(
    settings: config.SharePointSettings, ctx: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SHAREPOINT_R2_ACCESS_KEY_ID", "synthetic-access-key")
    monkeypatch.setenv("SHAREPOINT_R2_SECRET_ACCESS_KEY", "synthetic-secret-key")
    store = FakeStore()
    r2 = FakeR2()
    file_storage.save_file(
        ctx,
        "Planilha.xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        b"planilha",
        store=store,
        r2=r2,
        settings=settings,
    )
    file_storage.save_file(
        ctx,
        "Relatorio.pdf",
        "application/pdf",
        b"relatorio",
        store=store,
        r2=r2,
        settings=settings,
    )

    result = file_storage.list_files(ctx, store=store, kind="spreadsheet", settings=settings)

    assert result["capabilities"]["r2Storage"] is True
    assert [item["name"] for item in result["items"]] == ["Planilha.xlsx"]
    assert all("r2Key" not in item for item in result["items"])


def test_get_file_content_is_tenant_scoped(
    settings: config.SharePointSettings, ctx: Any
) -> None:
    store = FakeStore()
    r2 = FakeR2()
    created = file_storage.save_file(
        ctx,
        "Notas.txt",
        "text/plain",
        b"conteudo",
        store=store,
        r2=r2,
        settings=settings,
    )

    body, mime, name = file_storage.get_file_content(
        ctx, created["id"], store=store, r2=r2, settings=settings
    )

    assert body == b"conteudo"
    assert mime == "text/plain"
    assert name == "Notas.txt"

    other = types.SimpleNamespace(
        uid="user-2",
        email="other@example.test",
        company_id="company-b",
        claims={},
    )
    with pytest.raises(file_storage.FileStorageError) as error:
        file_storage.get_file_content(other, created["id"], store=store, r2=r2)
    assert error.value.code == "not_found"


def test_save_file_rejects_unsupported_payload(
    settings: config.SharePointSettings, ctx: Any
) -> None:
    with pytest.raises(file_storage.FileStorageError) as error:
        file_storage.save_file(
            ctx,
            "arquivo.exe",
            "application/octet-stream",
            b"dados",
            store=FakeStore(),
            r2=FakeR2(),
            settings=settings,
        )
    assert error.value.code == "unsupported_media_type"


def test_list_files_reports_r2_unavailable_when_secrets_are_missing(
    settings: config.SharePointSettings, ctx: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("SHAREPOINT_R2_ACCESS_KEY_ID", raising=False)
    monkeypatch.delenv("SHAREPOINT_R2_SECRET_ACCESS_KEY", raising=False)

    result = file_storage.list_files(ctx, store=FakeStore(), settings=settings)

    assert result["capabilities"]["r2Storage"] is False


def test_save_file_maps_missing_r2_configuration_to_storage_unavailable(ctx: Any) -> None:
    settings = config.SharePointSettings(
        project_id="test-project",
        ms_client_id="test-client",
        ms_tenant_id="test-tenant",
        ms_redirect_uri="https://app.example.test/callback",
        ms_allowed_tenant_ids=("test-tenant",),
    )

    with pytest.raises(file_storage.FileStorageError) as error:
        file_storage.save_file(
            ctx,
            "Notas.txt",
            "text/plain",
            b"conteudo",
            store=FakeStore(),
            r2=FakeR2(),
            settings=settings,
        )

    assert error.value.code == "storage_unavailable"

from __future__ import annotations

import hashlib
import io
from collections.abc import Mapping
from typing import Any

import config
import document_storage
import google_drive_client
import google_drive_oauth
import r2_client
import secret_provider
import validation
from stores import sharepoint_store

COL_FILES = "sharepointFiles"

ERROR_STATUSES = {
    "invalid_request": 400,
    "unsupported_media_type": 415,
    "payload_too_large": 413,
    "rate_limited": 429,
    "not_found": 404,
    "storage_unavailable": 503,
    "storage_failed": 502,
}

_MIME_KINDS = {
    "application/pdf": "document",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "spreadsheet",
    "text/csv": "spreadsheet",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "presentation",
    "image/png": "image",
    "image/jpeg": "image",
    "text/plain": "document",
}


class FileStorageError(Exception):
    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


def _text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


def _kind(mime: Any) -> str:
    clean = _text(mime)
    return _MIME_KINDS.get(clean or "", "other")


def _author(record: Mapping[str, Any]) -> dict[str, Any]:
    return {
        "uid": _text(record.get("ownerUid")),
        "name": _text(record.get("ownerName")),
        "email": _text(record.get("ownerEmail")),
    }


def _public_file(record: Mapping[str, Any]) -> dict[str, Any]:
    return {
        "id": _text(record.get("id")),
        "name": _text(record.get("name")),
        "mime": _text(record.get("mime")),
        "kind": _kind(record.get("mime")),
        "sizeBytes": record.get("sizeBytes"),
        "contentHash": _text(record.get("contentHash")),
        "status": _text(record.get("status")),
        "version": record.get("version"),
        "createdAt": record.get("createdAt"),
        "updatedAt": record.get("updatedAt"),
        "author": _author(record),
    }


def _file_id(company_id: str, uid: str, filename: str, content_hash: str) -> str:
    source = f"{company_id}|{uid}|{filename}|{content_hash}"
    return hashlib.sha256(source.encode("utf-8")).hexdigest()[:32]


def _store(store: Any | None = None) -> Any:
    if store is not None:
        return store
    return sharepoint_store.SharePointStore()


def _r2_ready(settings: config.SharePointSettings) -> bool:
    try:
        settings.require_r2_identifiers()
        secret_provider.get_r2_access_key_id(settings)
        secret_provider.get_r2_secret_access_key(settings)
    except (config.ConfigurationError, secret_provider.SecretUnavailableError):
        return False
    return True


def _storage_unavailable() -> FileStorageError:
    return FileStorageError("storage_unavailable")


def _provider(settings: config.SharePointSettings) -> str:
    return settings.require_storage_provider()


def _drive_ready(
    ctx: Any,
    store: Any | None,
    settings: config.SharePointSettings,
) -> bool:
    try:
        settings.require_google_identifiers()
    except config.ConfigurationError:
        return False
    repository = store if store is not None else _store()
    return google_drive_oauth.has_connection(ctx, repository, settings)


def _storage_ready(
    ctx: Any,
    store: Any | None,
    settings: config.SharePointSettings,
) -> bool:
    provider = _provider(settings)
    if provider == "google_drive":
        return _drive_ready(ctx, store, settings)
    return _r2_ready(settings)


def _adapter(settings: config.SharePointSettings) -> Any:
    if _provider(settings) == "google_drive":
        return google_drive_client
    return r2_client


def _record_provider(
    record: Mapping[str, Any], settings: config.SharePointSettings
) -> str:
    stored = _text(record.get("storageProvider"))
    if stored in config.STORAGE_PROVIDERS:
        return stored
    if stored == "googleDrive":
        return "google_drive"
    if stored == "r2" or record.get("r2Key"):
        return "r2"
    return _provider(settings)


def _object_key(record: Mapping[str, Any]) -> str | None:
    return _text(record.get("objectKey")) or _text(record.get("r2Key"))


def save_file(
    ctx: Any,
    filename: Any,
    mime: Any,
    content: bytes,
    store: Any | None = None,
    r2: Any = r2_client,
    settings: config.SharePointSettings | None = None,
) -> dict[str, Any]:
    active = settings if settings is not None else config.get_settings()
    if not isinstance(content, (bytes, bytearray)):
        raise FileStorageError("invalid_request")
    try:
        meta = validation.validate_upload_metadata(
            filename, mime, len(content), active.max_upload_bytes
        )
    except validation.UploadValidationError as exc:
        raise FileStorageError(exc.kind.value) from None

    content_hash = hashlib.sha256(bytes(content)).hexdigest()
    file_id = _file_id(ctx.company_id, ctx.uid, meta.normalized_filename, content_hash)
    key = document_storage.build_object_key(
        ctx.company_id, file_id, meta.normalized_filename
    )
    metadata = {
        "owneruid": ctx.uid,
        "companyid": ctx.company_id,
        "fileid": file_id,
        "name": meta.normalized_filename,
    }
    try:
        provider = _provider(active)
        ready = _storage_ready(ctx, store, active)
    except config.ConfigurationError:
        raise _storage_unavailable() from None
    if not ready:
        raise _storage_unavailable()
    adapter = google_drive_client if provider == "google_drive" else r2
    adapter_kwargs: dict[str, Any] = {"settings": active}
    if provider == "google_drive":
        adapter_kwargs.update({"ctx": ctx, "store": store})
    try:
        write_result = adapter.put_stream(
            key,
            io.BytesIO(bytes(content)),
            meta.mime,
            metadata,
            **adapter_kwargs,
        )
    except (r2_client.R2UnavailableError, google_drive_client.DriveUnavailableError):
        raise _storage_unavailable() from None
    except ValueError as exc:
        code = "unsupported_media_type" if "media" in str(exc) else "invalid_request"
        raise FileStorageError(code) from None
    except (config.ConfigurationError, secret_provider.SecretUnavailableError):
        raise _storage_unavailable() from None
    except Exception:
        raise FileStorageError("storage_failed") from None

    stored_key = (
        _text(write_result.get("key")) if isinstance(write_result, Mapping) else None
    ) or key
    etag = _text(write_result.get("etag")) if isinstance(write_result, Mapping) else None
    claims = ctx.claims if isinstance(getattr(ctx, "claims", None), Mapping) else {}
    owner_name = _text(claims.get("name")) or _text(ctx.email) or "Membro"
    record = {
        "id": file_id,
        "companyId": ctx.company_id,
        "ownerUid": ctx.uid,
        "ownerEmail": _text(ctx.email),
        "ownerName": owner_name,
        "name": meta.normalized_filename,
        "mime": meta.mime,
        "extension": meta.extension,
        "sizeBytes": len(content),
        "contentHash": content_hash,
        "storageProvider": provider,
        "objectKey": stored_key,
        "r2Key": stored_key if provider == "r2" else None,
        "r2ETag": etag,
        "status": "stored",
        "version": 1,
    }
    saved = _store(store).save_file(ctx.company_id, file_id, record)
    return _public_file(saved)


def list_files(
    ctx: Any,
    store: Any | None = None,
    kind: Any | None = None,
    settings: config.SharePointSettings | None = None,
) -> dict[str, Any]:
    active = settings if settings is not None else config.get_settings()
    records = _store(store).list_files(ctx.company_id)
    wanted = _text(kind)
    items = [
        _public_file(record)
        for record in records
        if wanted is None or _kind(record.get("mime")) == wanted
    ]
    try:
        provider = _provider(active)
        ready = _storage_ready(ctx, store, active)
    except config.ConfigurationError:
        provider = "unknown"
        ready = False
    return {
        "items": items,
        "capabilities": {
            "r2Storage": provider == "r2" and ready,
            "googleDrive": provider == "google_drive" and ready,
        },
        "storage": {"kind": provider},
    }


def get_file_content(
    ctx: Any,
    file_id: Any,
    store: Any | None = None,
    r2: Any = r2_client,
    settings: config.SharePointSettings | None = None,
) -> tuple[bytes, str, str]:
    active = settings if settings is not None else config.get_settings()
    clean_id = _text(file_id)
    if clean_id is None:
        raise FileStorageError("invalid_request")
    try:
        record = _store(store).get_file(ctx.company_id, clean_id)
    except sharepoint_store.NotFoundError:
        raise FileStorageError("not_found") from None
    except sharepoint_store.SharePointStoreError:
        raise FileStorageError("invalid_request") from None

    key = _object_key(record)
    mime = _text(record.get("mime"))
    name = _text(record.get("name"))
    if key is None or mime is None or name is None:
        raise FileStorageError("storage_failed")
    try:
        provider = _record_provider(record, active)
        ready = (
            _drive_ready(ctx, store, active)
            if provider == "google_drive"
            else _r2_ready(active)
        )
    except config.ConfigurationError:
        raise _storage_unavailable() from None
    if not ready:
        raise _storage_unavailable()
    adapter = google_drive_client if provider == "google_drive" else r2
    adapter_kwargs: dict[str, Any] = {"settings": active}
    if provider == "google_drive":
        adapter_kwargs.update({"ctx": ctx, "store": store})
    try:
        result = adapter.get_stream(key, **adapter_kwargs)
        body = result["Body"].read()
    except (r2_client.R2UnavailableError, google_drive_client.DriveUnavailableError):
        raise _storage_unavailable() from None
    except (config.ConfigurationError, secret_provider.SecretUnavailableError):
        raise _storage_unavailable() from None
    except Exception:
        raise FileStorageError("storage_failed") from None
    if not isinstance(body, (bytes, bytearray)):
        raise FileStorageError("storage_failed")
    return bytes(body), mime, name

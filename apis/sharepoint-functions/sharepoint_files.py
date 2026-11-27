from __future__ import annotations

from collections.abc import Mapping
from datetime import datetime, timezone
from typing import Any

import config
import document_storage
import graph_client
import oauth
import validation

ERROR_STATUSES = {
    "invalid_request": 400,
    "unsupported_media_type": 415,
    "payload_too_large": 413,
    "connection_required": 409,
    "conflict": 409,
    "not_found": 404,
    "integration_unconfigured": 503,
    "delegated_write_unavailable": 503,
    "request_failed": 502,
}


class SharePointFileError(Exception):
    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


def _text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


def _delegated_token(
    ctx: Any,
    oauth_module: Any = oauth,
) -> str:
    try:
        status = oauth_module.get_connection_status(ctx)
    except Exception:
        raise SharePointFileError("integration_unconfigured") from None
    if (
        not isinstance(status, Mapping)
        or status.get("status") != oauth.CONNECTION_STATUS_CONNECTED
    ):
        raise SharePointFileError("connection_required")
    try:
        token = oauth_module.get_delegated_graph_token(ctx)
    except Exception:
        raise SharePointFileError("integration_unconfigured") from None
    if not isinstance(token, str) or not token:
        raise SharePointFileError("integration_unconfigured")
    return token


def _graph_error(exc: graph_client.GraphClientError) -> SharePointFileError:
    code = exc.code
    if code in {"graph_http_401", "graph_http_403"}:
        return SharePointFileError("delegated_write_unavailable")
    if code == "graph_http_404":
        return SharePointFileError("not_found")
    if code == "graph_http_409":
        return SharePointFileError("conflict")
    if code == "graph_http_413":
        return SharePointFileError("payload_too_large")
    if code == "graph_http_415":
        return SharePointFileError("unsupported_media_type")
    if code == "graph_invalid_request":
        return SharePointFileError("invalid_request")
    return SharePointFileError("request_failed")


def _unique_filename(graph_module: Any, token: str, filename: str) -> str:
    if not graph_module.drive_root_file_exists(token, filename):
        return filename
    stem, dot, extension = filename.rpartition(".")
    if not dot or not stem:
        stem, extension, dot = filename, "", ""
    stamp = datetime.now(timezone.utc).strftime("-%Y%m%d%H%M%S")
    base = f"{stem}{stamp}"
    candidate = f"{base}.{extension}" if dot else base
    for attempt in range(1, 10):
        if not graph_module.drive_root_file_exists(token, candidate):
            return candidate
        candidate = f"{base}-{attempt}.{extension}" if dot else f"{base}-{attempt}"
    raise SharePointFileError("conflict")


def _drive_id(item: Mapping[str, Any]) -> str | None:
    direct = _text(item.get("driveId"))
    if direct is not None:
        return direct
    parent = item.get("parentReference")
    if not isinstance(parent, Mapping):
        return None
    return _text(parent.get("driveId"))


def _public_item(item: Mapping[str, Any], ctx: Any) -> dict[str, Any]:
    mapped = document_storage._map_drive_item(item, None, _drive_id(item), "root")
    if mapped is None:
        raise SharePointFileError("request_failed")
    claims = ctx.claims if isinstance(getattr(ctx, "claims", None), Mapping) else {}
    author = _text(claims.get("name")) or _text(ctx.email)
    mapped["author"] = {
        "uid": _text(ctx.uid),
        "name": author,
        "email": _text(ctx.email),
    }
    return mapped


def upload_file(
    ctx: Any,
    filename: Any,
    mime: Any,
    content: bytes,
    oauth_module: Any = oauth,
    graph_module: Any = graph_client,
    settings: config.SharePointSettings | None = None,
) -> dict[str, Any]:
    active = settings if settings is not None else config.get_settings()
    if not isinstance(content, (bytes, bytearray)):
        raise SharePointFileError("invalid_request")
    try:
        meta = validation.validate_upload_metadata(
            filename, mime, len(content), active.max_upload_bytes
        )
    except validation.UploadValidationError as exc:
        raise SharePointFileError(exc.kind.value) from None

    token = _delegated_token(ctx, oauth_module)
    safe_name = _unique_filename(graph_module, token, meta.normalized_filename)
    try:
        item = graph_module.upload_default_drive_file(
            token, safe_name, meta.mime, bytes(content)
        )
    except graph_client.GraphClientError as exc:
        raise _graph_error(exc) from None
    return _public_item(item, ctx)


def get_file_content(
    ctx: Any,
    drive_id: Any,
    item_id: Any,
    oauth_module: Any = oauth,
    graph_module: Any = graph_client,
) -> tuple[bytes, str, str]:
    try:
        clean_drive = document_storage._clean_identifier(drive_id)
        clean_item = document_storage._clean_identifier(item_id)
    except document_storage.DocumentStorageError:
        raise SharePointFileError("invalid_request") from None
    if clean_drive is None or clean_item is None:
        raise SharePointFileError("invalid_request")

    token = _delegated_token(ctx, oauth_module)
    try:
        content, metadata = graph_module.download_drive_item(
            token, clean_drive, clean_item
        )
    except graph_client.GraphClientError as exc:
        raise _graph_error(exc) from None

    mime = _text(metadata.get("mime"))
    name = _text(metadata.get("name"))
    if mime is None or name is None:
        raise SharePointFileError("request_failed")
    return content, mime, name

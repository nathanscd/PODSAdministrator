from __future__ import annotations

import hashlib
import re
from collections.abc import Mapping
from datetime import datetime, timezone
from typing import Any

import graph_client
import oauth
import validation

DOCUMENT_SOURCES = ("sharepoint", "r2")
DOCUMENT_KINDS = ("folder", "file")
SYNC_STATES = (
    "pending",
    "syncing",
    "synced",
    "requires_auth",
    "conflict",
    "failed",
)
CAPABILITIES = {"delegatedRead": False, "r2Staging": False}
ERROR_STATUSES = {
    "invalid_request": 400,
    "drive_required": 400,
    "connection_required": 409,
    "not_found": 404,
    "integration_unconfigured": 503,
    "delegated_read_unavailable": 503,
    "request_failed": 502,
}
_ID_PATTERN = re.compile(r"^[A-Za-z0-9_:.-]{1,128}$")
_GRAPH_ID_PATTERN = re.compile(r"^[A-Za-z0-9._!:,+@~/-]{1,512}$")


class DocumentStorageError(Exception):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


def _text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


def _hash_identifier(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:32]


def build_object_key(company_id: Any, document_id: Any, filename: Any) -> str:
    clean_company = _text(company_id)
    clean_document = _text(document_id)
    if clean_company is None or clean_document is None:
        raise DocumentStorageError("invalid_request")
    if (
        _ID_PATTERN.fullmatch(clean_company) is None
        or _ID_PATTERN.fullmatch(clean_document) is None
    ):
        raise DocumentStorageError("invalid_request")
    try:
        normalized = validation.normalize_filename(filename)
    except validation.UploadValidationError:
        raise DocumentStorageError("invalid_request") from None
    return (
        f"documents/{_hash_identifier(clean_company)}/"
        f"{_hash_identifier(clean_document)}/{normalized}"
    )


def new_document_id() -> str:
    return datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S") + "-" + hashlib.sha256(
        datetime.now(timezone.utc).isoformat().encode("utf-8")
    ).hexdigest()[:12]


def _connection_projection(value: Any) -> dict[str, Any]:
    if not isinstance(value, Mapping):
        return {"status": None, "accountEmail": None}
    status = _text(value.get("status"))
    email = _text(value.get("accountEmail"))
    return {
        "status": status if status in oauth.CONNECTION_STATUSES else None,
        "accountEmail": email,
    }


def _clean_identifier(value: Any) -> str | None:
    cleaned = _text(value)
    if cleaned is None:
        return None
    if _GRAPH_ID_PATTERN.fullmatch(cleaned) is None:
        raise DocumentStorageError("invalid_request")
    return cleaned


def _clean_query(value: Any) -> str | None:
    cleaned = _text(value)
    if cleaned is None:
        return None
    if len(cleaned) > 80 or any(ord(char) < 32 for char in cleaned):
        raise DocumentStorageError("invalid_request")
    return cleaned


def _clean_params(params: Any) -> dict[str, str | None]:
    if params is None:
        params = {}
    if not isinstance(params, Mapping):
        raise DocumentStorageError("invalid_request")
    return {
        "siteId": _clean_identifier(params.get("siteId")),
        "driveId": _clean_identifier(params.get("driveId")),
        "parentId": _clean_identifier(params.get("parentId")),
        "query": _clean_query(params.get("query")),
    }


def _created_by(value: Any) -> str | None:
    if not isinstance(value, Mapping):
        return None
    user = value.get("user")
    if not isinstance(user, Mapping):
        return None
    return (
        _text(user.get("displayName"))
        or _text(user.get("email"))
        or _text(user.get("userPrincipalName"))
    )


def _parent_id(value: Any) -> str | None:
    if not isinstance(value, Mapping):
        return None
    return _text(value.get("id"))


def _map_drive_item(
    value: Any,
    site_id: str | None,
    drive_id: str | None,
    fallback_parent: str | None,
) -> dict[str, Any] | None:
    if not isinstance(value, Mapping):
        return None
    item_id = _text(value.get("id"))
    name = _text(value.get("name"))
    if item_id is None or name is None:
        return None

    folder = value.get("folder")
    file = value.get("file")
    if isinstance(folder, Mapping):
        kind = "folder"
    elif isinstance(file, Mapping):
        kind = "file"
    else:
        return None

    size = value.get("size")
    mime = _text(file.get("mimeType")) if isinstance(file, Mapping) else None
    return {
        "id": item_id,
        "parentId": _parent_id(value.get("parentReference")) or fallback_parent,
        "name": name,
        "kind": kind,
        "source": "sharepoint",
        "syncState": "synced",
        "mimeType": mime,
        "sizeBytes": size if isinstance(size, int) and size >= 0 else None,
        "modifiedAt": _text(value.get("lastModifiedDateTime")),
        "createdAt": _text(value.get("createdDateTime")),
        "eTag": _text(value.get("eTag")),
        "createdBy": _created_by(value.get("createdBy")),
        "siteId": site_id,
        "driveId": drive_id,
        "webUrl": _text(value.get("webUrl")),
    }


def _map_site(value: Any) -> dict[str, Any] | None:
    if not isinstance(value, Mapping):
        return None
    site_id = _text(value.get("id"))
    name = _text(value.get("name")) or _text(value.get("displayName"))
    if site_id is None or name is None:
        return None
    return {
        "id": site_id,
        "parentId": None,
        "name": name,
        "kind": "folder",
        "source": "sharepoint",
        "syncState": "synced",
        "mimeType": None,
        "sizeBytes": None,
        "modifiedAt": None,
        "createdAt": None,
        "eTag": None,
        "createdBy": None,
        "siteId": site_id,
        "driveId": None,
        "webUrl": _text(value.get("webUrl")),
    }


def _map_drive(value: Any, site_id: str) -> dict[str, Any] | None:
    if not isinstance(value, Mapping):
        return None
    drive_id = _text(value.get("id"))
    name = _text(value.get("name"))
    if drive_id is None or name is None:
        return None
    return {
        "id": drive_id,
        "parentId": None,
        "name": name,
        "kind": "folder",
        "source": "sharepoint",
        "syncState": "synced",
        "mimeType": None,
        "sizeBytes": None,
        "modifiedAt": None,
        "createdAt": None,
        "eTag": None,
        "createdBy": None,
        "siteId": site_id,
        "driveId": drive_id,
        "webUrl": _text(value.get("webUrl")),
    }


def _graph_error(code: Any) -> DocumentStorageError:
    if code in {"graph_http_401", "graph_http_403"}:
        return DocumentStorageError("delegated_read_unavailable")
    if code == "graph_http_404":
        return DocumentStorageError("not_found")
    if code == "graph_invalid_request":
        return DocumentStorageError("invalid_request")
    return DocumentStorageError("request_failed")


def list_documents(
    ctx: Any,
    params: Any = None,
    oauth_module: Any = oauth,
    graph_module: Any = graph_client,
) -> dict[str, Any]:
    clean = _clean_params(params)
    try:
        connection = oauth_module.get_connection_status(ctx)
    except Exception:
        connection = {}
    projection = _connection_projection(connection)

    if projection["status"] != oauth.CONNECTION_STATUS_CONNECTED:
        return {
            "items": [],
            "capabilities": dict(CAPABILITIES),
            "connection": projection,
        }

    try:
        token = oauth_module.get_delegated_graph_token(ctx)
    except oauth.DelegatedTokenError as exc:
        raise DocumentStorageError(exc.code) from None
    except Exception:
        raise DocumentStorageError("delegated_read_unavailable") from None

    capabilities = {"delegatedRead": True, "r2Staging": False}
    site_id = clean["siteId"]
    drive_id = clean["driveId"]
    parent_id = clean["parentId"]
    query = clean["query"]

    try:
        if query is not None:
            if drive_id is None:
                raise DocumentStorageError("drive_required")
            raw_items = graph_module.search_drive_items(token, drive_id, query)
            items = [
                mapped
                for value in raw_items
                if (mapped := _map_drive_item(value, site_id, drive_id, parent_id)) is not None
            ]
        elif site_id is None:
            raw_sites = graph_module.list_sites(token)
            items = [
                mapped
                for value in raw_sites
                if (mapped := _map_site(value)) is not None
            ]
        elif drive_id is None:
            raw_drives = graph_module.list_site_drives(token, site_id)
            items = [
                mapped
                for value in raw_drives
                if (mapped := _map_drive(value, site_id)) is not None
            ]
        else:
            raw_items = graph_module.list_drive_children(
                token, drive_id, parent_id or "root"
            )
            items = [
                mapped
                for value in raw_items
                if (mapped := _map_drive_item(value, site_id, drive_id, parent_id)) is not None
            ]
    except DocumentStorageError:
        raise
    except graph_client.GraphClientError as exc:
        raise _graph_error(exc.code) from None
    except Exception:
        raise DocumentStorageError("request_failed") from None

    return {
        "items": items,
        "capabilities": capabilities,
        "connection": projection,
    }

"""Microsoft Graph adapter for delegated SharePoint reads.

Requests carry the access token solely as a Bearer header to the fixed Graph
host, use an explicit timeout, and never echo a response body, token or URL in
an error. No filesystem, persistence or logging is used here.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from urllib.parse import urlsplit
from collections.abc import Mapping
from typing import Any

GRAPH_BASE_URL = "https://graph.microsoft.com/v1.0"
_REQUEST_TIMEOUT_SECONDS = 10
_PROFILE_FIELDS: tuple[str, ...] = ("id", "mail", "userPrincipalName")
_DOWNLOAD_HOST_SUFFIXES = (
    ".sharepoint.com",
    ".onedrive.com",
    ".onedrive.live.com",
    ".live.com",
)

# Single seam for tests: no call in this module reaches the network unless a
# caller replaces this with a real urlopen (production keeps the stdlib one).
_urlopen = urllib.request.urlopen


class GraphClientError(Exception):
    """A sanitized Graph failure: status/code only, never body, token or URL."""

    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


def _request_json(
    method: str,
    path: str,
    access_token: str,
    data: bytes | None = None,
    mime: str | None = None,
) -> dict[str, Any] | None:
    request = urllib.request.Request(
        f"{GRAPH_BASE_URL}{path}", data=data, method=method
    )
    request.add_header("Authorization", f"Bearer {access_token}")
    request.add_header("Accept", "application/json")
    if data is not None and mime is not None:
        request.add_header("Content-Type", mime)

    try:
        with _urlopen(request, timeout=_REQUEST_TIMEOUT_SECONDS) as response:
            raw = response.read()
    except urllib.error.HTTPError as exc:
        raise GraphClientError(f"graph_http_{exc.code}") from None
    except urllib.error.URLError:
        raise GraphClientError("graph_transport_error") from None

    if not raw:
        return None
    try:
        payload = json.loads(raw)
    except (ValueError, TypeError):
        raise GraphClientError("graph_invalid_response") from None
    if not isinstance(payload, dict):
        raise GraphClientError("graph_invalid_response")
    return payload


def _text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


def _path_id(value: Any) -> str:
    cleaned = _text(value)
    if cleaned is None or len(cleaned) > 512 or any(ord(char) < 32 for char in cleaned):
        raise GraphClientError("graph_invalid_request")
    return urllib.parse.quote(cleaned, safe="")


def _query(params: Mapping[str, str]) -> str:
    return urllib.parse.urlencode(params)


def _collection(payload: dict[str, Any] | None) -> list[dict[str, Any]]:
    if payload is None:
        return []
    values = payload.get("value")
    if not isinstance(values, list):
        raise GraphClientError("graph_invalid_response")
    return [dict(value) for value in values if isinstance(value, Mapping)]


def list_sites(access_token: str) -> list[dict[str, Any]]:
    path = "/sites?" + _query(
        {"$select": "id,name,webUrl", "$top": "200"}
    )
    return _collection(_request_json("GET", path, access_token))


def get_site(access_token: str, site_id: Any) -> dict[str, Any]:
    payload = _request_json("GET", f"/sites/{_path_id(site_id)}?$select=id,name,webUrl", access_token)
    if not isinstance(payload, Mapping):
        raise GraphClientError("graph_empty_response")
    return dict(payload)


def list_site_drives(access_token: str, site_id: Any) -> list[dict[str, Any]]:
    path = f"/sites/{_path_id(site_id)}/drives?" + _query(
        {"$select": "id,name,webUrl,description", "$top": "200"}
    )
    return _collection(_request_json("GET", path, access_token))


def get_default_drive(access_token: str) -> dict[str, Any]:
    payload = _request_json(
        "GET", "/me/drive?$select=id,name,webUrl", access_token
    )
    if not isinstance(payload, Mapping):
        raise GraphClientError("graph_empty_response")
    return dict(payload)


def list_drive_children(
    access_token: str, drive_id: Any, item_id: Any
) -> list[dict[str, Any]]:
    selected_item = _text(item_id) or "root"
    path = f"/drives/{_path_id(drive_id)}/items/{_path_id(selected_item)}/children?" + _query(
        {
            "$select": (
                "id,name,folder,file,size,lastModifiedDateTime,createdDateTime,"
                "eTag,createdBy,webUrl,parentReference"
            ),
            "$top": "200",
        }
    )
    return _collection(_request_json("GET", path, access_token))


def search_drive_items(access_token: str, drive_id: Any, search_text: Any) -> list[dict[str, Any]]:
    cleaned = _text(search_text)
    if cleaned is None or len(cleaned) > 80 or any(ord(char) < 32 for char in cleaned):
        raise GraphClientError("graph_invalid_request")
    escaped = urllib.parse.quote(cleaned.replace("'", "''"), safe="")
    path = f"/drives/{_path_id(drive_id)}/root/search(q='{escaped}')?" + _query(
        {
            "$select": (
                "id,name,folder,file,size,lastModifiedDateTime,createdDateTime,"
                "eTag,createdBy,webUrl,parentReference"
            ),
            "$top": "200",
        }
    )
    return _collection(_request_json("GET", path, access_token))


def _safe_download_url(value: Any) -> str:
    url = _text(value)
    if url is None:
        raise GraphClientError("graph_download_unavailable")
    try:
        parsed = urlsplit(url)
        host = parsed.hostname
    except ValueError:
        raise GraphClientError("graph_download_unavailable") from None
    if (
        parsed.scheme != "https"
        or not host
        or parsed.username is not None
        or parsed.password is not None
    ):
        raise GraphClientError("graph_download_unavailable")
    normalized = host.lower()
    if not any(
        normalized == suffix.lstrip(".") or normalized.endswith(suffix)
        for suffix in _DOWNLOAD_HOST_SUFFIXES
    ):
        raise GraphClientError("graph_download_unavailable")
    return url


def get_drive_item(
    access_token: str, drive_id: Any, item_id: Any
) -> dict[str, Any]:
    path = f"/drives/{_path_id(drive_id)}/items/{_path_id(item_id)}?" + _query(
        {
            "$select": "id,name,file,size,@microsoft.graph.downloadUrl",
        }
    )
    payload = _request_json("GET", path, access_token)
    if not isinstance(payload, Mapping):
        raise GraphClientError("graph_empty_response")
    file_data = payload.get("file")
    mime = (
        _text(file_data.get("mimeType")) if isinstance(file_data, Mapping) else None
    )
    size = payload.get("size")
    return {
        "id": _text(payload.get("id")),
        "name": _text(payload.get("name")),
        "mime": mime,
        "size": size if isinstance(size, int) and size >= 0 else None,
        "downloadUrl": _safe_download_url(payload.get("@microsoft.graph.downloadUrl")),
    }


def download_drive_item(
    access_token: str, drive_id: Any, item_id: Any
) -> tuple[bytes, dict[str, Any]]:
    metadata = get_drive_item(access_token, drive_id, item_id)
    request = urllib.request.Request(metadata["downloadUrl"], method="GET")
    try:
        with _urlopen(request, timeout=_REQUEST_TIMEOUT_SECONDS) as response:
            raw = response.read()
    except urllib.error.HTTPError as exc:
        raise GraphClientError(f"graph_http_{exc.code}") from None
    except urllib.error.URLError:
        raise GraphClientError("graph_transport_error") from None
    if not isinstance(raw, (bytes, bytearray)):
        raise GraphClientError("graph_invalid_response")
    return bytes(raw), metadata


def drive_root_file_exists(access_token: str, filename: Any) -> bool:
    encoded = _path_id(filename)
    path = f"/me/drive/root:/{encoded}?" + _query({"$select": "id"})
    try:
        _request_json("GET", path, access_token)
    except GraphClientError as exc:
        if exc.code == "graph_http_404":
            return False
        raise
    return True


def upload_default_drive_file(
    access_token: str, filename: Any, mime: str, content: bytes
) -> dict[str, Any]:
    encoded = _path_id(filename)
    path = f"/me/drive/root:/{encoded}:/content"
    payload = _request_json("PUT", path, access_token, data=content, mime=mime)
    if not isinstance(payload, Mapping):
        raise GraphClientError("graph_empty_response")
    return dict(payload)


def get_me(access_token: str) -> dict[str, str]:
    """Return only the three profile fields the lifecycle needs (D-17)."""
    payload = _request_json("GET", "/me", access_token)
    if payload is None:
        raise GraphClientError("graph_empty_response")
    return {
        field: "" if payload.get(field) is None else str(payload[field])
        for field in _PROFILE_FIELDS
    }


def revoke_sign_in_sessions(access_token: str) -> None:
    """Best-effort revocation; failures surface as sanitized GraphClientError."""
    _request_json("POST", "/me/revokeSignInSessions", access_token)

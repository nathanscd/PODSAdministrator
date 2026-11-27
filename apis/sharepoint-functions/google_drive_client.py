from __future__ import annotations

import io
import json
from collections.abc import Mapping
from typing import Any
from urllib.parse import quote

import config
import requests

FILES_URL = "https://www.googleapis.com/drive/v3/files"
UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files"
DRIVE_MIME_FOLDER = "application/vnd.google-apps.folder"


class DriveUnavailableError(Exception):
    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


def _repository(store: Any | None = None) -> Any:
    if store is not None:
        return store
    import oauth

    return oauth.FirestoreOAuthStore()


def _access_token(
    ctx: Any,
    store: Any | None,
    settings: config.SharePointSettings | None,
    requests_module: Any,
    access_token: str | None,
) -> str:
    if access_token:
        return access_token
    import google_drive_oauth

    return google_drive_oauth.get_valid_access_token(
        ctx, store, settings, requests_module
    )


def _request(
    method: str,
    url: str,
    requests_module: Any,
    access_token: str,
    *,
    allow_retry: bool = True,
    ctx: Any | None = None,
    store: Any | None = None,
    settings: config.SharePointSettings | None = None,
    **kwargs: Any,
) -> Any:
    headers = dict(kwargs.pop("headers", {}) or {})
    headers["Authorization"] = f"Bearer {access_token}"
    headers.setdefault("Accept", "application/json")
    try:
        response = requests_module.request(
            method, url, headers=headers, timeout=30, **kwargs
        )
    except Exception:
        raise DriveUnavailableError("drive_unavailable") from None
    status = getattr(response, "status_code", None)
    if status == 401 and allow_retry and ctx is not None:
        import google_drive_oauth

        refreshed = google_drive_oauth.force_refresh_access_token(
            ctx, store, settings, requests_module
        )
        return _request(
            method,
            url,
            requests_module,
            refreshed,
            allow_retry=False,
            ctx=ctx,
            store=store,
            settings=settings,
            **kwargs,
        )
    if status == 401:
        raise DriveUnavailableError("drive_reconnect_required")
    if status == 403:
        raise DriveUnavailableError("drive_forbidden")
    if status == 404:
        raise DriveUnavailableError("drive_not_found")
    if status is None or status < 200 or status >= 300:
        raise DriveUnavailableError("drive_unavailable")
    return response


def ensure_app_folder(
    ctx: Any,
    *,
    access_token: str | None = None,
    store: Any | None = None,
    settings: config.SharePointSettings | None = None,
    requests_module: Any = requests,
) -> str:
    active = settings if settings is not None else config.get_settings()
    repository = _repository(store)
    token = _access_token(ctx, store, active, requests_module, access_token)
    connection = repository.get_connection(ctx.company_id)
    binding: Mapping[str, Any] = {}
    if isinstance(connection, Mapping):
        candidate = connection.get("googleDriveConnection")
        if isinstance(candidate, Mapping):
            binding = candidate
    folder_id = binding.get("folderId")
    if isinstance(folder_id, str) and folder_id.strip():
        return folder_id

    response = _request(
        "POST",
        FILES_URL,
        requests_module,
        token,
        ctx=ctx,
        store=store,
        settings=active,
        params={"fields": "id,name,mimeType"},
        json={
            "name": active.google_drive_folder_name,
            "mimeType": DRIVE_MIME_FOLDER,
        },
    )
    payload = response.json()
    if not isinstance(payload, Mapping):
        raise DriveUnavailableError("drive_unavailable")
    created = payload.get("id")
    if not isinstance(created, str) or not created.strip():
        raise DriveUnavailableError("drive_unavailable")
    updated = dict(binding)
    updated["folderId"] = created
    repository.save_settings(
        ctx.company_id, {"googleDriveConnection": updated}
    )
    return created


def put_stream(
    key: str,
    body: Any,
    content_type: str,
    metadata: Any = None,
    *,
    settings: config.SharePointSettings | None = None,
    ctx: Any | None = None,
    store: Any | None = None,
    requests_module: Any = requests,
) -> dict[str, str]:
    active = settings if settings is not None else config.get_settings()
    if ctx is None:
        raise DriveUnavailableError("drive_not_connected")
    token = _access_token(ctx, store, active, requests_module, None)
    folder_id = ensure_app_folder(
        ctx,
        access_token=token,
        store=store,
        settings=active,
        requests_module=requests_module,
    )
    source = metadata if isinstance(metadata, Mapping) else {}
    file_name = source.get("name") or key.rsplit("/", 1)[-1]
    file_id = source.get("fileid") or source.get("fileId") or key
    plain = json.dumps(
        {
            "name": str(file_name),
            "mimeType": content_type,
            "parents": [folder_id],
            "description": "PODS Administrator",
            "appProperties": {"podsFileId": str(file_id)},
        },
        separators=(",", ":"),
    )
    boundary = "podsadmin-drive-upload"
    prefix = (
        f"--{boundary}\r\n"
        "Content-Type: application/json; charset=UTF-8\r\n\r\n"
        f"{plain}\r\n"
        f"--{boundary}\r\n"
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode("utf-8")
    suffix = f"\r\n--{boundary}--\r\n".encode("utf-8")
    payload = prefix + body.read() + suffix
    response = _request(
        "POST",
        UPLOAD_URL,
        requests_module,
        token,
        ctx=ctx,
        store=store,
        settings=active,
        params={"uploadType": "multipart", "fields": "id,name,mimeType,size,etag"},
        headers={
            "Content-Type": f"multipart/related; boundary={boundary}",
            "Content-Length": str(len(payload)),
        },
        data=payload,
    )
    created = response.json()
    if not isinstance(created, Mapping):
        raise DriveUnavailableError("drive_unavailable")
    drive_id = created.get("id")
    if not isinstance(drive_id, str) or not drive_id.strip():
        raise DriveUnavailableError("drive_unavailable")
    etag = created.get("etag")
    return {
        "key": drive_id,
        "etag": etag if isinstance(etag, str) and etag else str(drive_id),
    }


def get_stream(
    key: str,
    *,
    settings: config.SharePointSettings | None = None,
    ctx: Any | None = None,
    store: Any | None = None,
    requests_module: Any = requests,
) -> dict[str, Any]:
    active = settings if settings is not None else config.get_settings()
    if ctx is None:
        raise DriveUnavailableError("drive_not_connected")
    token = _access_token(ctx, store, active, requests_module, None)
    response = _request(
        "GET",
        f"{FILES_URL}/{quote(str(key), safe='')}",
        requests_module,
        token,
        ctx=ctx,
        store=store,
        settings=active,
        params={"alt": "media"},
    )
    return {"Body": io.BytesIO(response.content)}


def delete_object(
    key: str,
    *,
    settings: config.SharePointSettings | None = None,
    ctx: Any | None = None,
    store: Any | None = None,
    requests_module: Any = requests,
) -> None:
    active = settings if settings is not None else config.get_settings()
    if ctx is None:
        raise DriveUnavailableError("drive_not_connected")
    token = _access_token(ctx, store, active, requests_module, None)
    _request(
        "DELETE",
        f"{FILES_URL}/{quote(str(key), safe='')}",
        requests_module,
        token,
        ctx=ctx,
        store=store,
        settings=active,
    )

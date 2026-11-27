from __future__ import annotations

import hashlib
import json
import logging
import secrets as token_secrets
from collections.abc import Mapping
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from typing import Any
from urllib.parse import urlencode, urlsplit

import config
import crypto
import logging_utils
import oauth
import requests
import responses
import secret_provider

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file"
GOOGLE_DRIVE_TOKEN_PURPOSE = "google-drive-tokens-v1"
GOOGLE_DRIVE_CONNECTION_FIELD = "googleDriveConnection"
OAUTH_TRANSACTION_TTL_SECONDS = 600
CALLBACK_PATH = "/settings"

STATUS_DISABLED = "disabled"
STATUS_DISCONNECTED = "disconnected"
STATUS_CONNECTED = "connected"
STATUS_PROBLEMS = "problems"
CONNECTION_STATUSES = (
    STATUS_DISABLED,
    STATUS_DISCONNECTED,
    STATUS_CONNECTED,
    STATUS_PROBLEMS,
)

logger = logging.getLogger(__name__)


class GoogleDriveOAuthError(Exception):
    pass


class GoogleDriveFlowError(GoogleDriveOAuthError):
    pass


class GoogleDriveValidationError(GoogleDriveOAuthError):
    pass


class GoogleDriveTokenError(GoogleDriveOAuthError):
    pass


def _store(store: Any | None = None) -> Any:
    return store if store is not None else oauth.FirestoreOAuthStore()


def _hash(value: str) -> str:
    if not isinstance(value, str) or not value:
        raise GoogleDriveValidationError("invalid_state")
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _timestamp(moment: datetime | None = None) -> str:
    current = moment or datetime.now(timezone.utc)
    return current.isoformat().replace("+00:00", "Z")


def _nonempty(value: Any) -> str | None:
    return value.strip() if isinstance(value, str) and value.strip() else None


def _validate_authorization_url(value: Any) -> str:
    if not isinstance(value, str) or not value:
        raise GoogleDriveFlowError("invalid_authorization_url")
    parsed = urlsplit(value)
    if parsed.scheme != "https" or parsed.hostname != "accounts.google.com":
        raise GoogleDriveFlowError("invalid_authorization_url")
    return value


def _log_outcome(endpoint: str, outcome: str, ctx: Any | None = None) -> None:
    fields: dict[str, Any] = {"endpoint": endpoint, "outcome": outcome}
    if ctx is not None:
        fields["uid_hash"] = logging_utils.hash_identifier(ctx.uid)
    logging_utils.log_event(logger, endpoint, **fields)


def start_oauth_flow(
    ctx: Any,
    settings: config.SharePointSettings | None = None,
    store: Any | None = None,
) -> dict[str, str]:
    active = settings if settings is not None else config.get_settings()
    active.require_google_identifiers()
    state = token_secrets.token_urlsafe(32)
    params = {
        "client_id": active.google_client_id,
        "redirect_uri": active.require_google_redirect_uri(),
        "response_type": "code",
        "scope": GOOGLE_DRIVE_SCOPE,
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
    }
    authorization_url = _validate_authorization_url(
        f"{GOOGLE_AUTH_URL}?{urlencode(params)}"
    )
    state_hash = _hash(state)
    expires = datetime.now(timezone.utc) + timedelta(
        seconds=OAUTH_TRANSACTION_TTL_SECONDS
    )
    _store(store).create_transaction(
        ctx.company_id,
        state_hash,
        {
            "uid": ctx.uid,
            "companyId": ctx.company_id,
            "stateHash": state_hash,
            "provider": "google_drive",
            "status": "pending",
            "createdAt": _timestamp(),
            "expiresAt": _timestamp(expires),
        },
    )
    _log_outcome("google_drive_oauth_start", "started", ctx)
    return {"authorizationUrl": authorization_url}


def extract_fields(request: Any) -> dict[str, str]:
    query = getattr(request, "args", None) or getattr(request, "query_params", None) or {}
    form = getattr(request, "form", None) or {}
    allowed = {"code", "state", "scope", "error", "error_description", "error_uri"}
    for source in (query, form):
        keys = getattr(source, "keys", None)
        if callable(keys):
            for key in keys():
                if key not in allowed:
                    raise GoogleDriveValidationError("invalid_callback_fields")
    source = form if getattr(form, "get", None) and form.get("code") else query
    getter = getattr(source, "get", None)
    if getter is None:
        raise GoogleDriveValidationError("invalid_callback_fields")
    values: dict[str, str] = {}
    for name in allowed:
        value = getter(name)
        if isinstance(value, str) and value:
            values[name] = value
    return values


def _exchange_code(
    code: str,
    settings: config.SharePointSettings,
    requests_module: Any,
) -> dict[str, Any]:
    secret = secret_provider.get_google_client_secret(settings)
    response = requests_module.post(
        GOOGLE_TOKEN_URL,
        data={
            "client_id": settings.google_client_id,
            "client_secret": secret,
            "code": code,
            "grant_type": "authorization_code",
            "redirect_uri": settings.require_google_redirect_uri(),
        },
        timeout=15,
    )
    if getattr(response, "status_code", None) != 200:
        raise GoogleDriveTokenError("token_exchange_failed")
    payload = response.json()
    if not isinstance(payload, Mapping):
        raise GoogleDriveTokenError("token_exchange_failed")
    access_token = _nonempty(payload.get("access_token"))
    refresh_token = _nonempty(payload.get("refresh_token"))
    granted = payload.get("scope")
    if not access_token or not refresh_token or not isinstance(granted, str):
        raise GoogleDriveTokenError("token_exchange_failed")
    if GOOGLE_DRIVE_SCOPE not in granted.split():
        raise GoogleDriveTokenError("scope_not_granted")
    expires_in = payload.get("expires_in", 3600)
    try:
        seconds = int(expires_in)
    except (TypeError, ValueError):
        seconds = 3600
    return {
        "accessToken": access_token,
        "refreshToken": refresh_token,
        "expiresAt": _timestamp(datetime.now(timezone.utc) + timedelta(seconds=seconds)),
        "scope": granted,
    }


def _save_tokens(
    ctx: Any,
    tokens: Mapping[str, Any],
    store: Any,
    settings: config.SharePointSettings,
) -> None:
    serialized = json.dumps(dict(tokens), separators=(",", ":"))
    blob = crypto.encrypt_blob(
        serialized, ctx.company_id, GOOGLE_DRIVE_TOKEN_PURPOSE
    )
    store.save_token_envelope(
        ctx.company_id, GOOGLE_DRIVE_TOKEN_PURPOSE, blob.to_dict()
    )


def _read_tokens(ctx: Any, store: Any) -> dict[str, Any]:
    envelope = store.get_token_envelope(ctx.company_id, GOOGLE_DRIVE_TOKEN_PURPOSE)
    if envelope is None:
        raise GoogleDriveTokenError("drive_not_connected")
    serialized = crypto.decrypt_blob(
        envelope, ctx.company_id, GOOGLE_DRIVE_TOKEN_PURPOSE
    )
    payload = json.loads(serialized)
    if not isinstance(payload, Mapping):
        raise GoogleDriveTokenError("drive_not_connected")
    return dict(payload)


def _expiry(tokens: Mapping[str, Any]) -> datetime:
    raw = _nonempty(tokens.get("expiresAt"))
    if raw is None:
        return datetime.now(timezone.utc)
    try:
        parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return datetime.now(timezone.utc)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def refresh_access_token(
    ctx: Any,
    tokens: Mapping[str, Any],
    store: Any | None = None,
    settings: config.SharePointSettings | None = None,
    requests_module: Any = requests,
) -> dict[str, Any]:
    active = settings if settings is not None else config.get_settings()
    secret = secret_provider.get_google_client_secret(active)
    refresh_token = _nonempty(tokens.get("refreshToken"))
    if refresh_token is None:
        raise GoogleDriveTokenError("drive_not_connected")
    response = requests_module.post(
        GOOGLE_TOKEN_URL,
        data={
            "client_id": active.google_client_id,
            "client_secret": secret,
            "grant_type": "refresh_token",
            "refresh_token": refresh_token,
        },
        timeout=15,
    )
    if getattr(response, "status_code", None) != 200:
        raise GoogleDriveTokenError("token_refresh_failed")
    payload = response.json()
    if not isinstance(payload, Mapping):
        raise GoogleDriveTokenError("token_refresh_failed")
    access_token = _nonempty(payload.get("access_token"))
    if access_token is None:
        raise GoogleDriveTokenError("token_refresh_failed")
    try:
        seconds = int(payload.get("expires_in", 3600))
    except (TypeError, ValueError):
        seconds = 3600
    updated = dict(tokens)
    updated["accessToken"] = access_token
    updated["refreshToken"] = _nonempty(payload.get("refresh_token")) or refresh_token
    updated["expiresAt"] = _timestamp(
        datetime.now(timezone.utc) + timedelta(seconds=seconds)
    )
    _save_tokens(ctx, updated, _store(store), active)
    return updated


def force_refresh_access_token(
    ctx: Any,
    store: Any | None = None,
    settings: config.SharePointSettings | None = None,
    requests_module: Any = requests,
) -> str:
    active = settings if settings is not None else config.get_settings()
    repository = _store(store)
    tokens = _read_tokens(ctx, repository)
    refreshed = refresh_access_token(ctx, tokens, repository, active, requests_module)
    return str(refreshed["accessToken"])


def get_valid_access_token(
    ctx: Any,
    store: Any | None = None,
    settings: config.SharePointSettings | None = None,
    requests_module: Any = requests,
) -> str:
    active = settings if settings is not None else config.get_settings()
    repository = _store(store)
    tokens = _read_tokens(ctx, repository)
    access_token = _nonempty(tokens.get("accessToken"))
    if access_token is None:
        raise GoogleDriveTokenError("drive_not_connected")
    if _expiry(tokens) > datetime.now(timezone.utc) + timedelta(seconds=60):
        return access_token
    refreshed = refresh_access_token(
        ctx, tokens, repository, active, requests_module
    )
    return str(refreshed["accessToken"])


def has_connection(
    ctx: Any,
    store: Any | None = None,
    settings: config.SharePointSettings | None = None,
) -> bool:
    repository = _store(store)
    try:
        tokens = _read_tokens(ctx, repository)
        connection = repository.get_connection(ctx.company_id)
    except (GoogleDriveOAuthError, ValueError, TypeError):
        return False
    if not isinstance(connection, Mapping):
        return False
    binding = connection.get(GOOGLE_DRIVE_CONNECTION_FIELD)
    if not isinstance(binding, Mapping):
        return False
    return (
        binding.get("status") == STATUS_CONNECTED
        and _nonempty(tokens.get("accessToken")) is not None
    )


def get_connection_status(
    ctx: Any,
    store: Any | None = None,
    settings: config.SharePointSettings | None = None,
    requests_module: Any = requests,
) -> dict[str, Any]:
    repository = _store(store)
    connection = repository.get_connection(ctx.company_id)
    binding = (
        connection.get(GOOGLE_DRIVE_CONNECTION_FIELD)
        if isinstance(connection, Mapping)
        else None
    )
    if not isinstance(binding, Mapping):
        return {
            "status": STATUS_DISCONNECTED,
            "enabled": False,
            "lastSuccessfulSyncAt": None,
        }
    status = binding.get("status")
    if status not in CONNECTION_STATUSES:
        status = STATUS_DISCONNECTED
    try:
        get_valid_access_token(ctx, repository, settings, requests_module)
    except GoogleDriveOAuthError:
        status = STATUS_PROBLEMS
    return {
        "status": status,
        "enabled": binding.get("enabled") is True and status != STATUS_DISABLED,
        "lastSuccessfulSyncAt": binding.get("lastSuccessfulSyncAt"),
    }


def handle_oauth_callback(
    fields: Mapping[str, Any],
    store: Any | None = None,
    settings: config.SharePointSettings | None = None,
    requests_module: Any = requests,
) -> Any:
    active = settings if settings is not None else config.get_settings()
    active.require_google_identifiers()
    repository = _store(store)
    code = _nonempty(fields.get("code"))
    state = _nonempty(fields.get("state"))
    if not code or not state:
        raise GoogleDriveValidationError("missing_fields")
    transaction = repository.get_transaction(_hash(state))
    if not isinstance(transaction, Mapping):
        raise GoogleDriveValidationError("state_unknown")
    if transaction.get("provider") != "google_drive":
        raise GoogleDriveValidationError("provider_mismatch")
    if transaction.get("status") != "pending":
        raise GoogleDriveValidationError("transaction_consumed")
    expires = _nonempty(transaction.get("expiresAt"))
    if expires is None:
        raise GoogleDriveValidationError("expired")
    try:
        deadline = datetime.fromisoformat(expires.replace("Z", "+00:00"))
    except ValueError:
        raise GoogleDriveValidationError("expired") from None
    if deadline <= datetime.now(timezone.utc):
        raise GoogleDriveValidationError("expired")
    uid = _nonempty(transaction.get("uid"))
    company_id = _nonempty(transaction.get("companyId"))
    if not uid or not company_id:
        raise GoogleDriveValidationError("binding_invalid")
    if repository.consume_transaction(_hash(state), _timestamp()) is None:
        raise GoogleDriveValidationError("replayed")

    ctx = SimpleNamespace(uid=uid, company_id=company_id, email=None, claims={})
    tokens = _exchange_code(code, active, requests_module)
    import google_drive_client

    folder_id = google_drive_client.ensure_app_folder(
        ctx,
        access_token=str(tokens["accessToken"]),
        store=repository,
        settings=active,
        requests_module=requests_module,
    )
    tokens["folderId"] = folder_id
    tokens["connectedAt"] = _timestamp()
    _save_tokens(ctx, tokens, repository, active)
    repository.save_settings(
        company_id,
        {
            GOOGLE_DRIVE_CONNECTION_FIELD: {
                "enabled": True,
                "status": STATUS_CONNECTED,
                "firebaseUid": uid,
                "folderId": folder_id,
                "connectedAt": tokens["connectedAt"],
                "lastSuccessfulSyncAt": tokens["connectedAt"],
            }
        },
    )
    _log_outcome("google_drive_oauth_callback", "connected", ctx)
    return oauth.private_redirect(CALLBACK_PATH)


def disconnect(ctx: Any, store: Any | None = None) -> None:
    repository = _store(store)
    repository.delete_token_envelope(ctx.company_id, GOOGLE_DRIVE_TOKEN_PURPOSE)
    connection = repository.get_connection(ctx.company_id)
    binding = (
        connection.get(GOOGLE_DRIVE_CONNECTION_FIELD)
        if isinstance(connection, Mapping)
        else {}
    )
    updated = dict(binding) if isinstance(binding, Mapping) else {}
    updated["enabled"] = False
    updated["status"] = STATUS_DISCONNECTED
    updated["folderId"] = None
    repository.save_settings(
        ctx.company_id, {GOOGLE_DRIVE_CONNECTION_FIELD: updated}
    )
    _log_outcome("google_drive_disconnect", "disconnected", ctx)


def set_integration_enabled(
    ctx: Any, enabled: bool, store: Any | None = None
) -> dict[str, Any]:
    repository = _store(store)
    connection = repository.get_connection(ctx.company_id)
    binding = (
        connection.get(GOOGLE_DRIVE_CONNECTION_FIELD)
        if isinstance(connection, Mapping)
        else {}
    )
    updated = dict(binding) if isinstance(binding, Mapping) else {}
    updated["enabled"] = enabled is True
    if not updated["enabled"]:
        updated["status"] = STATUS_DISABLED
    elif updated.get("status") in (None, STATUS_DISABLED, STATUS_DISCONNECTED):
        updated["status"] = (
            STATUS_CONNECTED if has_connection(ctx, repository) else STATUS_DISCONNECTED
        )
    repository.save_settings(ctx.company_id, {GOOGLE_DRIVE_CONNECTION_FIELD: updated})
    return {"enabled": updated["enabled"], "status": updated.get("status")}

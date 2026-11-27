"""Fail-closed configuration for the SharePoint Gen2 codebase.

Only non-secret identifiers are read here. Secret values are resolved on
demand by :mod:`secret_provider` from environment variables injected by
Cloud Functions ``--set-secrets``. Never place a secret value in this module.
"""
from __future__ import annotations

import os
import threading
from dataclasses import dataclass

DEFAULT_MS_CLIENT_SECRET_ENV = "SHAREPOINT_MS_CLIENT_SECRET"
DEFAULT_CRYPTO_KEY_ENV_PREFIX = "SHAREPOINT_TOKEN_CRYPTO_KEY_V"
DEFAULT_R2_ACCESS_KEY_ENV = "SHAREPOINT_R2_ACCESS_KEY_ID"
DEFAULT_R2_SECRET_KEY_ENV = "SHAREPOINT_R2_SECRET_ACCESS_KEY"
DEFAULT_GOOGLE_CLIENT_SECRET_ENV = "GOOGLE_DRIVE_CLIENT_SECRET"
STORAGE_PROVIDERS: tuple[str, ...] = ("r2", "google_drive")

DEFAULT_ALLOWED_MIME_TYPES: tuple[str, ...] = (
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "image/png",
    "image/jpeg",
    "text/plain",
    "text/csv",
)


class ConfigurationError(Exception):
    """Base class for configuration failures. Carries names only, never values."""


class MissingConfigError(ConfigurationError):
    """Raised when required non-secret identifiers are absent.

    ``str(error)`` is exactly the comma-separated list of missing variable
    names: no value, length, prefix or hash is ever attached.
    """

    def __init__(self, names: str | list[str] | tuple[str, ...]):
        if isinstance(names, str):
            parsed = [part.strip() for part in names.split(",") if part.strip()]
        else:
            parsed = [str(name).strip() for name in names]
        self.names: tuple[str, ...] = tuple(parsed)
        super().__init__(", ".join(self.names))


def _int_env(name: str, default: int, *, minimum: int = 1) -> int:
    """Read a positive integer setting without ever raising on bad input."""
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw)
    except ValueError:
        return default
    return value if value >= minimum else default


def _csv_env(name: str) -> tuple[str, ...]:
    """Read a comma-separated identifier list with no persisted whitespace."""
    raw = os.getenv(name, "")
    return tuple(part.strip() for part in raw.split(",") if part.strip())


@dataclass(frozen=True)
class SharePointSettings:
    """Immutable settings. Contains environment *names*, never secret values."""

    project_id: str
    ms_client_id: str
    ms_tenant_id: str
    ms_redirect_uri: str = ""
    ms_allowed_tenant_ids: tuple[str, ...] = ()
    ms_client_secret_env: str = DEFAULT_MS_CLIENT_SECRET_ENV
    crypto_key_env_prefix: str = DEFAULT_CRYPTO_KEY_ENV_PREFIX
    active_crypto_key_version: int = 1
    max_upload_bytes: int = 26214400
    rate_limit_window_seconds: int = 60
    rate_limit_max_requests: int = 30
    allowed_mime_types: tuple[str, ...] = DEFAULT_ALLOWED_MIME_TYPES
    r2_account_id: str = ""
    r2_bucket: str = ""
    r2_endpoint: str = ""
    r2_region: str = "auto"
    r2_access_key_env: str = DEFAULT_R2_ACCESS_KEY_ENV
    r2_secret_key_env: str = DEFAULT_R2_SECRET_KEY_ENV
    storage_provider: str = "r2"
    google_client_id: str = ""
    google_redirect_uri: str = ""
    google_client_secret_env: str = DEFAULT_GOOGLE_CLIENT_SECRET_ENV
    google_drive_folder_name: str = "PODS Administrator"

    @classmethod
    def from_env(cls) -> "SharePointSettings":
        """Build settings from non-secret identifiers only.

        Missing or malformed values never raise: importing and constructing
        settings must work with no environment. Consumers that need an
        identifier call :meth:`require_identifiers` and fail closed there.
        """
        return cls(
            project_id=os.getenv("GOOGLE_CLOUD_PROJECT", "").strip()
            or os.getenv("FIREBASE_PROJECT_ID", "").strip(),
            ms_client_id=os.getenv("SHAREPOINT_MS_CLIENT_ID", "").strip(),
            ms_tenant_id=os.getenv("SHAREPOINT_MS_TENANT_ID", "").strip(),
            ms_redirect_uri=os.getenv("SHAREPOINT_MS_REDIRECT_URI", "").strip(),
            ms_allowed_tenant_ids=_csv_env("SHAREPOINT_MS_ALLOWED_TENANTS"),
            active_crypto_key_version=_int_env(
                "SHAREPOINT_ACTIVE_CRYPTO_KEY_VERSION", 1
            ),
            max_upload_bytes=_int_env("SHAREPOINT_MAX_UPLOAD_BYTES", 26214400),
            rate_limit_window_seconds=_int_env(
                "SHAREPOINT_RATE_LIMIT_WINDOW_SECONDS", 60
            ),
            rate_limit_max_requests=_int_env("SHAREPOINT_RATE_LIMIT_MAX_REQUESTS", 30),
            r2_account_id=os.getenv("SHAREPOINT_R2_ACCOUNT_ID", "").strip(),
            r2_bucket=os.getenv("SHAREPOINT_R2_BUCKET", "").strip(),
            r2_endpoint=os.getenv("SHAREPOINT_R2_ENDPOINT", "").strip(),
            r2_region=os.getenv("SHAREPOINT_R2_REGION", "auto").strip() or "auto",
            storage_provider=os.getenv("SHAREPOINT_STORAGE_PROVIDER", "r2").strip().lower(),
            google_client_id=os.getenv("GOOGLE_DRIVE_CLIENT_ID", "").strip(),
            google_redirect_uri=os.getenv("GOOGLE_DRIVE_REDIRECT_URI", "").strip(),
            google_drive_folder_name=os.getenv(
                "GOOGLE_DRIVE_FOLDER_NAME", "PODS Administrator"
            ).strip()
            or "PODS Administrator",
        )

    def require_identifiers(self) -> None:
        """Fail closed when a non-secret identifier is missing (names only)."""
        missing: list[str] = []
        if not self.project_id:
            missing.append("GOOGLE_CLOUD_PROJECT")
        if not self.ms_client_id:
            missing.append("SHAREPOINT_MS_CLIENT_ID")
        if not self.ms_tenant_id:
            missing.append("SHAREPOINT_MS_TENANT_ID")
        if not self.ms_redirect_uri:
            missing.append("SHAREPOINT_MS_REDIRECT_URI")
        if not self.ms_allowed_tenant_ids:
            missing.append("SHAREPOINT_MS_ALLOWED_TENANTS")
        if missing:
            raise MissingConfigError(missing)
        self.require_redirect_uri()

    def require_redirect_uri(self) -> str:
        """Return the exact HTTPS callback URI or fail closed with its name only.

        The OAuth flow in the consuming plan must never accept http, a wildcard
        or an empty value. The error carries the environment name, never the
        supplied value.
        """
        uri = self.ms_redirect_uri.strip()
        if not uri or "*" in uri or not uri.lower().startswith("https://"):
            raise MissingConfigError("SHAREPOINT_MS_REDIRECT_URI")
        return uri

    def crypto_key_env_name(self, key_version: int) -> str:
        """Return the injected environment name for a key version."""
        return f"{self.crypto_key_env_prefix}{key_version}"

    def require_r2_identifiers(self) -> None:
        """Fail closed when R2 identifiers are missing (names only)."""
        missing: list[str] = []
        if not self.r2_account_id:
            missing.append("SHAREPOINT_R2_ACCOUNT_ID")
        if not self.r2_bucket:
            missing.append("SHAREPOINT_R2_BUCKET")
        if not self.r2_endpoint:
            missing.append("SHAREPOINT_R2_ENDPOINT")
        if not self.r2_region:
            missing.append("SHAREPOINT_R2_REGION")
        if missing:
            raise MissingConfigError(missing)
        self.require_r2_endpoint()

    def require_r2_endpoint(self) -> str:
        """Return the HTTPS R2 endpoint or fail closed with its name only."""
        endpoint = self.r2_endpoint.strip()
        if (
            not endpoint
            or "*" in endpoint
            or not endpoint.lower().startswith("https://")
        ):
            raise MissingConfigError("SHAREPOINT_R2_ENDPOINT")
        return endpoint

    def require_storage_provider(self) -> str:
        provider = self.storage_provider.strip().lower()
        if provider not in STORAGE_PROVIDERS:
            raise MissingConfigError("SHAREPOINT_STORAGE_PROVIDER")
        return provider

    def require_google_identifiers(self) -> None:
        missing: list[str] = []
        if not self.google_client_id:
            missing.append("GOOGLE_DRIVE_CLIENT_ID")
        if not self.google_redirect_uri:
            missing.append("GOOGLE_DRIVE_REDIRECT_URI")
        if not self.google_drive_folder_name:
            missing.append("GOOGLE_DRIVE_FOLDER_NAME")
        if missing:
            raise MissingConfigError(missing)
        self.require_google_redirect_uri()

    def require_google_redirect_uri(self) -> str:
        uri = self.google_redirect_uri.strip()
        if not uri or "*" in uri or not uri.lower().startswith("https://"):
            raise MissingConfigError("GOOGLE_DRIVE_REDIRECT_URI")
        return uri


_settings: SharePointSettings | None = None
_settings_lock = threading.Lock()


def get_settings() -> SharePointSettings:
    """Return the process-cached settings, built lazily on first use."""
    global _settings
    if _settings is None:
        with _settings_lock:
            if _settings is None:
                _settings = SharePointSettings.from_env()
    return _settings


def reset_settings_for_tests() -> None:
    """Drop the cached instance so the next call rebuilds from the environment."""
    global _settings
    with _settings_lock:
        _settings = None

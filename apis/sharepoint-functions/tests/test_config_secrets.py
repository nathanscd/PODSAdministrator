"""SEC-03 proof: secrets fail closed with names only and never leak values."""
from __future__ import annotations

import base64
from concurrent.futures import ThreadPoolExecutor

import pytest

import config
import secret_provider as sp

CLIENT_SECRET_ENV = "SHAREPOINT_MS_CLIENT_SECRET"
KEY_ENV = "SHAREPOINT_TOKEN_CRYPTO_KEY_V1"


def test_get_settings_returns_documented_defaults(clean_env):
    """Behavior 1: a clean environment yields the documented defaults."""
    settings = config.get_settings()
    assert settings.max_upload_bytes == 26214400
    assert settings.rate_limit_window_seconds == 60
    assert settings.rate_limit_max_requests == 30
    assert settings.active_crypto_key_version == 1


def test_client_secret_present_and_fail_closed_when_absent(clean_env, monkeypatch):
    """Behavior 2: the injected value is returned; absence fails by name."""
    sentinel = "ms-client-secret-sentinel-4c1d9e"
    monkeypatch.setenv(CLIENT_SECRET_ENV, sentinel)
    assert sp.get_client_secret() == sentinel

    monkeypatch.delenv(CLIENT_SECRET_ENV)
    with pytest.raises(sp.SecretUnavailableError) as exc_info:
        sp.get_client_secret()
    assert str(exc_info.value) == CLIENT_SECRET_ENV


def test_short_key_error_leaks_no_key_material(clean_env, monkeypatch):
    """Behavior 3: a 31-byte key fails with only the env name in the message."""
    material = base64.b64encode(b"q" * 31).decode("ascii")
    monkeypatch.setenv(KEY_ENV, material)

    with pytest.raises(sp.SecretUnavailableError) as exc_info:
        sp.get_crypto_key(1)
    message = str(exc_info.value)
    assert KEY_ENV in message
    for size in range(4, len(material) + 1):
        assert material[:size] not in message
        assert material[-size:] not in message


def test_non_base64_key_raises_typed_error(clean_env, monkeypatch):
    """Behavior 4: malformed base64 becomes SecretUnavailableError."""
    monkeypatch.setenv(KEY_ENV, "not-base64!!!")
    with pytest.raises(sp.SecretUnavailableError) as exc_info:
        sp.get_crypto_key(1)
    assert str(exc_info.value) == KEY_ENV


def test_settings_singleton_and_reset(clean_env):
    """Behavior 5: settings cache is idempotent until explicitly reset."""
    first = config.get_settings()
    assert config.get_settings() is first
    config.reset_settings_for_tests()
    assert config.get_settings() is not first


def test_concurrent_key_reads_are_consistent(clean_env, monkeypatch, valid_key_b64):
    """Behavior 6: 32 parallel reads return equal 32-byte material."""
    monkeypatch.setenv(KEY_ENV, valid_key_b64)

    def read(_index):
        return sp.get_crypto_key(1)

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(read, range(32)))

    assert len(results) == 32
    assert all(isinstance(item, bytes) and len(item) == 32 for item in results)
    assert all(item == results[0] for item in results)


def test_repr_and_str_never_contain_injected_secret(
    clean_env, monkeypatch, fake_settings
):
    """Behavior 7: no settings or exception representation carries the value."""
    sentinel = "sentinel-secret-value-8b7a2f"
    monkeypatch.setenv(CLIENT_SECRET_ENV, sentinel)
    monkeypatch.setenv(KEY_ENV, "not-base64!!!")

    settings = config.get_settings()
    for text in (repr(settings), str(settings), repr(fake_settings), str(fake_settings)):
        assert sentinel not in text

    with pytest.raises(sp.SecretUnavailableError) as exc_info:
        sp.get_crypto_key(1)
    assert sentinel not in str(exc_info.value)
    assert sentinel not in repr(exc_info.value)

    missing = config.MissingConfigError([CLIENT_SECRET_ENV])
    assert sentinel not in str(missing)
    assert sentinel not in repr(missing)


def test_missing_config_error_lists_only_names(clean_env):
    """Behavior 8: MissingConfigError is a comma-separated name list only."""
    names = ["SHAREPOINT_MS_CLIENT_ID", "SHAREPOINT_MS_TENANT_ID"]
    error = config.MissingConfigError(names)
    assert str(error) == "SHAREPOINT_MS_CLIENT_ID, SHAREPOINT_MS_TENANT_ID"
    assert error.names == tuple(names)
    assert all(name in str(error) for name in names)


REDIRECT_ENV = "SHAREPOINT_MS_REDIRECT_URI"
TENANTS_ENV = "SHAREPOINT_MS_ALLOWED_TENANTS"


def test_oauth_identifiers_missing_report_names_only(clean_env, monkeypatch):
    """Both new OAuth identifiers fail closed with names only (D-03, D-07)."""
    monkeypatch.setenv("GOOGLE_CLOUD_PROJECT", "test-project")
    monkeypatch.setenv("SHAREPOINT_MS_CLIENT_ID", "synthetic-client-id")
    monkeypatch.setenv("SHAREPOINT_MS_TENANT_ID", "synthetic-tenant-id")

    with pytest.raises(config.MissingConfigError) as exc_info:
        config.get_settings().require_identifiers()

    assert set(exc_info.value.names) == {REDIRECT_ENV, TENANTS_ENV}
    message = str(exc_info.value)
    assert REDIRECT_ENV in message and TENANTS_ENV in message
    assert "synthetic" not in message


def test_from_env_populates_and_normalizes_oauth_identifiers(clean_env, monkeypatch):
    """The env values populate settings; tenant list drops all whitespace."""
    monkeypatch.setenv(REDIRECT_ENV, "  https://app.example.com/api/oauth/callback  ")
    monkeypatch.setenv(TENANTS_ENV, " tenant-a , ,tenant-b ")

    settings = config.get_settings()
    assert settings.ms_redirect_uri == "https://app.example.com/api/oauth/callback"
    assert settings.ms_allowed_tenant_ids == ("tenant-a", "tenant-b")


@pytest.mark.parametrize(
    "candidate",
    [
        "",
        "   ",
        "http://app.example.com/api/oauth/callback",
        "https://*.example.com/api/oauth/callback",
    ],
)
def test_invalid_redirect_uri_fails_closed(clean_env, candidate):
    """http, wildcard and empty callback URIs never reach flow construction."""
    settings = config.SharePointSettings(
        project_id="test-project",
        ms_client_id="synthetic-client-id",
        ms_tenant_id="synthetic-tenant-id",
        ms_redirect_uri=candidate,
        ms_allowed_tenant_ids=("synthetic-tenant-id",),
    )
    with pytest.raises(config.MissingConfigError) as exc_info:
        settings.require_redirect_uri()
    assert str(exc_info.value) == REDIRECT_ENV

    with pytest.raises(config.MissingConfigError) as exc_info:
        settings.require_identifiers()
    assert REDIRECT_ENV in str(exc_info.value)


def test_valid_redirect_uri_is_returned_verbatim(clean_env):
    """An exact HTTPS callback is accepted without silent rewriting."""
    uri = "https://app.example.com/api/sharepoint/oauth/callback"
    settings = config.SharePointSettings(
        project_id="test-project",
        ms_client_id="synthetic-client-id",
        ms_tenant_id="synthetic-tenant-id",
        ms_redirect_uri=uri,
        ms_allowed_tenant_ids=("synthetic-tenant-id",),
    )
    settings.require_identifiers()
    assert settings.require_redirect_uri() == uri


R2_ENV_NAMES = {
    "SHAREPOINT_R2_ACCOUNT_ID",
    "SHAREPOINT_R2_BUCKET",
    "SHAREPOINT_R2_ENDPOINT",
}


def test_r2_identifiers_missing_report_names_only(clean_env) -> None:
    settings = config.get_settings()

    with pytest.raises(config.MissingConfigError) as exc_info:
        settings.require_r2_identifiers()

    assert R2_ENV_NAMES.issubset(set(exc_info.value.names))
    assert "r2" not in str(exc_info.value).lower().replace("r2_", "")


@pytest.mark.parametrize(
    "candidate",
    [
        "",
        "   ",
        "http://account.r2.cloudflarestorage.com",
        "https://*.r2.cloudflarestorage.com",
    ],
)
def test_invalid_r2_endpoint_fails_closed(clean_env, candidate: str) -> None:
    settings = config.SharePointSettings(
        project_id="test-project",
        ms_client_id="synthetic-client-id",
        ms_tenant_id="synthetic-tenant-id",
        r2_account_id="synthetic-account",
        r2_bucket="synthetic-bucket",
        r2_endpoint=candidate,
        r2_region="auto",
    )

    with pytest.raises(config.MissingConfigError) as exc_info:
        settings.require_r2_identifiers()

    assert "SHAREPOINT_R2_ENDPOINT" in exc_info.value.names
    assert "synthetic" not in str(exc_info.value)


def test_valid_r2_endpoint_is_returned_verbatim(clean_env) -> None:
    endpoint = "https://account.eu.r2.cloudflarestorage.com"
    settings = config.SharePointSettings(
        project_id="test-project",
        ms_client_id="synthetic-client-id",
        ms_tenant_id="synthetic-tenant-id",
        r2_account_id="synthetic-account",
        r2_bucket="synthetic-bucket",
        r2_endpoint=f"  {endpoint}  ",
        r2_region="auto",
    )

    assert settings.require_r2_endpoint() == endpoint


def test_storage_provider_fails_closed_on_unknown_value(clean_env) -> None:
    settings = config.SharePointSettings(
        project_id="test-project",
        ms_client_id="synthetic-client-id",
        ms_tenant_id="synthetic-tenant-id",
        storage_provider="dropbox",
    )

    with pytest.raises(config.MissingConfigError) as exc_info:
        settings.require_storage_provider()

    assert exc_info.value.names == ("SHAREPOINT_STORAGE_PROVIDER",)


def test_google_identifiers_report_names_without_values(clean_env) -> None:
    settings = config.SharePointSettings(
        project_id="test-project",
        ms_client_id="synthetic-client-id",
        ms_tenant_id="synthetic-tenant-id",
    )

    with pytest.raises(config.MissingConfigError) as exc_info:
        settings.require_google_identifiers()

    assert set(exc_info.value.names) == {
        "GOOGLE_DRIVE_CLIENT_ID",
        "GOOGLE_DRIVE_REDIRECT_URI",
    }
    assert "synthetic" not in str(exc_info.value)


@pytest.mark.parametrize("candidate", ["", "http://app.test/callback", "https://*.test/"])
def test_invalid_google_redirect_fails_closed(clean_env, candidate: str) -> None:
    settings = config.SharePointSettings(
        project_id="test-project",
        ms_client_id="synthetic-client-id",
        ms_tenant_id="synthetic-tenant-id",
        google_client_id="synthetic-google-client",
        google_redirect_uri=candidate,
    )

    with pytest.raises(config.MissingConfigError) as exc_info:
        settings.require_google_identifiers()

    assert "GOOGLE_DRIVE_REDIRECT_URI" in exc_info.value.names

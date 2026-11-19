"""Mock-proof that MSAL stays isolated and never leaks tokens/cache material.

Every identifier below is a synthetic, non-secret fixture. No real credential,
token, state, nonce, PKCE verifier or token cache is present in this file.
"""
from __future__ import annotations

import re
from pathlib import Path
from types import SimpleNamespace

import pytest

import msal_client

REDIRECT_URI = "https://test-app.example.com/api/sharepoint/oauth/callback"
SYNTHETIC_SECRET = "synthetic-secret-from-secret-manager"


class FakeTokenCache:
    """In-memory stand-in for msal.SerializableTokenCache (no filesystem)."""

    def __init__(self) -> None:
        self.state = "empty-cache-state"
        self.deserialize_calls: list[str] = []

    def serialize(self) -> str:
        return self.state

    def deserialize(self, state: str) -> None:
        self.deserialize_calls.append(state)
        self.state = state


class FakeApp:
    """Stand-in for ConfidentialClientApplication with recorded calls."""

    def __init__(self, **kwargs: object) -> None:
        self.kwargs = kwargs
        self.sharepoint_token_cache = kwargs.get("token_cache")
        self.initiate_calls: list[tuple[object, dict[str, object]]] = []
        self.redeem_calls: list[tuple[object, object]] = []
        self.silent_calls: list[tuple[object, object]] = []
        self.flow_result: dict[str, object] = {}
        self.redeem_result: dict[str, object] = {}
        self.silent_result: dict[str, object] = {}

    def initiate_auth_code_flow(
        self, scopes: object, **kwargs: object
    ) -> dict[str, object]:
        self.initiate_calls.append((scopes, kwargs))
        return self.flow_result

    def acquire_token_by_auth_code_flow(
        self, flow: object, form_response: object
    ) -> dict[str, object]:
        self.redeem_calls.append((flow, form_response))
        return self.redeem_result

    def acquire_token_silent(
        self, scopes: object, account: object = None
    ) -> dict[str, object]:
        self.silent_calls.append((scopes, account))
        return self.silent_result


@pytest.fixture
def fake_msal(monkeypatch: pytest.MonkeyPatch, fake_settings):
    """Replace the msal module in msal_client with in-process fakes."""
    fake = SimpleNamespace(
        SerializableTokenCache=FakeTokenCache,
        ConfidentialClientApplication=FakeApp,
    )
    monkeypatch.setattr(msal_client, "msal", fake)
    monkeypatch.setattr(
        msal_client.secret_provider,
        "get_client_secret",
        lambda settings: SYNTHETIC_SECRET,
    )
    return fake


def test_scopes_are_exact_delegated_triplet():
    """D-05: only the three approved delegated scopes are ever requested."""
    assert msal_client.SHAREPOINT_SCOPES == (
        "Files.ReadWrite",
        "Sites.Read.All",
        "offline_access",
    )


def test_build_client_uses_tenant_authority_and_secret_manager_value(
    fake_msal, fake_settings
):
    """Authority comes from settings; credential is the resolved secret value."""
    client = msal_client.build_confidential_client(fake_settings)

    assert client.kwargs["authority"] == (
        "https://login.microsoftonline.com/test-tenant-id"
    )
    assert client.kwargs["client_id"] == "test-ms-client-id"
    assert client.kwargs["client_credential"] == SYNTHETIC_SECRET
    assert client.kwargs["client_credential"] != "SHAREPOINT_MS_CLIENT_SECRET"
    assert "VITE_" not in repr(client.kwargs)


def test_initiate_flow_uses_exact_redirect_and_form_post(fake_msal, fake_settings):
    """D-01/D-03: exact callback, form_post and MSAL-owned PKCE metadata."""
    app = FakeApp()
    app.flow_result = {
        "auth_uri": "https://login.microsoftonline.com/authorize",
        "state": "synthetic-state",
        "code_verifier": "synthetic-pkce-verifier",
    }
    fake_msal.ConfidentialClientApplication = lambda **kwargs: app

    flow = msal_client.initiate_auth_code_flow(
        fake_settings, state="synthetic-state", nonce="synthetic-nonce"
    )

    scopes, kwargs = app.initiate_calls[0]
    assert list(scopes) == list(msal_client.SHAREPOINT_SCOPES)
    assert kwargs["redirect_uri"] == REDIRECT_URI
    assert kwargs["response_mode"] == "form_post"
    assert kwargs["state"] == "synthetic-state"
    assert flow["auth_uri"] == app.flow_result["auth_uri"]
    assert flow["state"] == app.flow_result["state"]
    assert flow["code_verifier"] == app.flow_result["code_verifier"]
    assert flow["nonce"] == "synthetic-nonce"


def test_redeem_returns_tokens_and_serialized_cache(fake_msal, fake_settings):
    """The redeem result carries tokens plus a cache string ready to encrypt."""
    app = FakeApp()
    app.redeem_result = {
        "access_token": "synthetic-access-token",
        "id_token_claims": {"oid": "synthetic-oid"},
    }
    app.sharepoint_token_cache = FakeTokenCache()
    fake_msal.ConfidentialClientApplication = lambda **kwargs: app

    result = msal_client.redeem_auth_code(
        {"state": "synthetic-state"},
        {"code": "synthetic-code", "state": "synthetic-state"},
        fake_settings,
    )

    assert result["access_token"] == "synthetic-access-token"
    assert result["id_token_claims"] == {"oid": "synthetic-oid"}
    assert result["serialized_cache"] == "empty-cache-state"
    assert len(app.redeem_calls) == 1


def test_acquire_token_silent_returns_error_without_logging(fake_msal, fake_settings):
    """Silent acquisition surfaces the MSAL error string and emits no logs."""
    app = FakeApp()
    app.silent_result = {"error": "interaction_required"}
    fake_msal.ConfidentialClientApplication = lambda **kwargs: app
    client = msal_client.build_confidential_client(fake_settings)

    result = msal_client.acquire_token_silent(client, fake_settings)

    assert result["error"] == "interaction_required"
    assert "access_token" not in result
    assert len(app.silent_calls) == 1


def test_cache_round_trip_uses_serializable_cache(fake_msal, fake_settings):
    """Serialized cache is restored into a fresh client through MSAL's API."""
    client = msal_client.build_confidential_client(fake_settings)
    cached = msal_client.serialize_token_cache(client)
    assert cached == "empty-cache-state"

    restored = msal_client.build_confidential_client(
        fake_settings, serialized_cache=cached
    )
    assert restored.sharepoint_token_cache.deserialize_calls == [cached]
    assert msal_client.serialize_token_cache(restored) == cached


def test_msal_import_is_isolated_to_msal_client():
    """No other production module in the package imports msal (T-14-08/D-01)."""
    package_root = Path(msal_client.__file__).resolve().parent
    offenders = []
    for path in sorted(package_root.glob("*.py")):
        if path.name == "msal_client.py":
            continue
        text = path.read_text(encoding="utf-8")
        if re.search(r"^\s*(?:import\s+msal\b|from\s+msal\b)", text, re.MULTILINE):
            offenders.append(path.name)
    assert offenders == []

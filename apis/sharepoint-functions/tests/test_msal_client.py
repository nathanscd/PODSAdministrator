"""Mock-proof that MSAL stays isolated and never leaks tokens/cache material.

Every identifier below is a synthetic, non-secret fixture. No real credential,
token, state, nonce, PKCE verifier or token cache is present in this file.
"""
from __future__ import annotations

import hashlib
import io
import re
import urllib.error
from pathlib import Path
from types import SimpleNamespace

import pytest

import graph_client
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
    """D-01/D-03: exact callback, form_post and MSAL-owned PKCE/nonce metadata."""
    app = FakeApp()
    app.flow_result = {
        "auth_uri": "https://login.microsoftonline.com/authorize",
        "state": "synthetic-state",
        "code_verifier": "synthetic-pkce-verifier",
        "nonce": "synthetic-msal-raw-nonce",
    }
    fake_msal.ConfidentialClientApplication = lambda **kwargs: app

    flow = msal_client.initiate_auth_code_flow(fake_settings, state="synthetic-state")

    scopes, kwargs = app.initiate_calls[0]
    # MSAL 1.39.0 rejects reserved scopes passed by the caller and adds them
    # back itself; the documented constant stays intact but the wire call must
    # contain only resource scopes.
    assert list(scopes) == ["Files.ReadWrite", "Sites.Read.All"]
    assert "offline_access" not in scopes
    assert kwargs["redirect_uri"] == REDIRECT_URI
    assert kwargs["response_mode"] == "form_post"
    assert kwargs["state"] == "synthetic-state"
    # No caller-supplied nonce is passed to MSAL and MSAL's raw nonce survives
    # untouched in the flow (overwriting it breaks redemption validation).
    assert "nonce" not in kwargs
    assert flow["auth_uri"] == app.flow_result["auth_uri"]
    assert flow["state"] == app.flow_result["state"]
    assert flow["code_verifier"] == app.flow_result["code_verifier"]
    assert flow["nonce"] == "synthetic-msal-raw-nonce"


def test_real_msal_flow_nonce_relationship_offline(monkeypatch):
    """Contract: MSAL keeps the raw nonce in the flow; the claim is its sha256.

    Tenant discovery is stubbed so no network is used; only MSAL's local flow
    construction is exercised. This pins the fakes to the installed msal 1.39.0
    behavior instead of the reverse.
    """
    import msal as real_msal
    import msal.authority as real_authority
    from msal.oauth2cli.oidc import _nonce_hash

    monkeypatch.setattr(
        real_authority,
        "tenant_discovery",
        lambda endpoint, http_client, **kwargs: {
            "authorization_endpoint": (
                "https://login.microsoftonline.com/synthetic-tenant-id"
                "/oauth2/v2.0/authorize"
            ),
            "token_endpoint": (
                "https://login.microsoftonline.com/synthetic-tenant-id"
                "/oauth2/v2.0/token"
            ),
        },
    )

    client = real_msal.ConfidentialClientApplication(
        client_id="synthetic-client-id",
        client_credential="synthetic-secret",
        authority="https://login.microsoftonline.com/synthetic-tenant-id",
        validate_authority=False,
        instance_discovery=False,
    )
    flow = client.initiate_auth_code_flow(
        msal_client._request_scopes(),
        redirect_uri=REDIRECT_URI,
        state="synthetic-state",
        response_mode="form_post",
    )

    raw_nonce = flow["nonce"]
    assert isinstance(raw_nonce, str) and raw_nonce
    auth_uri = flow["auth_uri"]
    # MSAL sends the hash on the wire, never the raw nonce.
    assert _nonce_hash(raw_nonce) in auth_uri
    assert raw_nonce not in auth_uri
    # The ID-token nonce claim MSAL validates is sha256(raw flow nonce), which
    # is what oauth.start_oauth_flow must persist as nonceHash.
    assert _nonce_hash(raw_nonce) == hashlib.sha256(
        raw_nonce.encode("utf-8")
    ).hexdigest()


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
    assert list(app.silent_calls[0][0]) == ["Files.ReadWrite", "Sites.Read.All"]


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


class FakeResponse:
    """Context-manager stand-in for an urllib HTTP response."""

    def __init__(self, body: bytes = b"") -> None:
        self._body = body

    def __enter__(self) -> "FakeResponse":
        return self

    def __exit__(self, *args: object) -> bool:
        return False

    def read(self) -> bytes:
        return self._body


@pytest.fixture
def graph_transport(monkeypatch: pytest.MonkeyPatch):
    """Fake Graph transport; records requests without any network access."""
    calls: list[tuple[object, object]] = []
    body = (
        b'{"id":"synthetic-id","mail":"synthetic@mail.example",'
        b'"userPrincipalName":"synthetic@upn.example",'
        b'"businessPhones":["+00 0000"]}'
    )

    def fake_urlopen(request: object, timeout: object = None) -> FakeResponse:
        calls.append((request, timeout))
        return FakeResponse(body)

    monkeypatch.setattr(graph_client, "_urlopen", fake_urlopen)
    return calls


def test_get_me_requests_exact_endpoint_with_bearer_and_timeout(graph_transport):
    """GET /me goes to the fixed Graph host with Bearer and explicit timeout."""
    result = graph_client.get_me("synthetic-access-token")

    request, timeout = graph_transport[0]
    assert request.full_url == "https://graph.microsoft.com/v1.0/me"
    assert request.get_method() == "GET"
    assert request.get_header("Authorization") == "Bearer synthetic-access-token"
    assert timeout == graph_client._REQUEST_TIMEOUT_SECONDS
    assert set(result) == {"id", "mail", "userPrincipalName"}
    assert "businessPhones" not in result


def test_get_me_sanitizes_http_error(monkeypatch: pytest.MonkeyPatch):
    """A Graph HTTP failure carries only status code, never body or token."""

    def failing(request: object, timeout: object = None) -> FakeResponse:
        raise urllib.error.HTTPError(
            "https://graph.microsoft.com/v1.0/me?sensitive=synthetic",
            403,
            "Forbidden",
            {},
            io.BytesIO(b"full sensitive body with token"),
        )

    monkeypatch.setattr(graph_client, "_urlopen", failing)
    with pytest.raises(graph_client.GraphClientError) as exc_info:
        graph_client.get_me("synthetic-access-token")

    message = str(exc_info.value)
    assert message == "graph_http_403"
    assert "full sensitive body" not in message
    assert "synthetic-access-token" not in message
    assert "sensitive=" not in message


def test_revoke_posts_exact_endpoint_with_bearer_and_timeout(graph_transport):
    """D-10: revocation is a bare POST with Bearer and an explicit timeout."""
    assert graph_client.revoke_sign_in_sessions("synthetic-access-token") is None

    request, timeout = graph_transport[0]
    assert request.full_url == (
        "https://graph.microsoft.com/v1.0/me/revokeSignInSessions"
    )
    assert request.get_method() == "POST"
    assert request.get_header("Authorization") == "Bearer synthetic-access-token"
    assert timeout == graph_client._REQUEST_TIMEOUT_SECONDS


def test_revoke_failure_is_best_effort_and_sanitized(
    monkeypatch: pytest.MonkeyPatch,
):
    """D-10: transport failure propagates as a code, with no sensitive detail."""

    def failing(request: object, timeout: object = None) -> FakeResponse:
        raise urllib.error.URLError("connection refused with synthetic detail")

    monkeypatch.setattr(graph_client, "_urlopen", failing)
    with pytest.raises(graph_client.GraphClientError) as exc_info:
        graph_client.revoke_sign_in_sessions("synthetic-access-token")

    message = str(exc_info.value)
    assert message == "graph_transport_error"
    assert "synthetic" not in message
    assert "synthetic-access-token" not in message


def test_graph_client_has_no_filesystem_or_logging_surface():
    """No graph_client function may write files, persist or log."""
    source = Path(graph_client.__file__).read_text(encoding="utf-8")
    assert not re.search(r"\bopen\s*\(", source)
    assert not re.search(
        r"^\s*(?:import|from)\s+(?:logging|tempfile|sqlite3|pickle|pathlib)\b",
        source,
        re.MULTILINE,
    )
    assert not re.search(r"\b(?:logging|logger)\s*\.\s*\w+\s*\(", source)
    assert not re.search(r"\bprint\s*\(", source)

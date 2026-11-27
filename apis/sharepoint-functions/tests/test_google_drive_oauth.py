from __future__ import annotations

import json
from types import SimpleNamespace
from typing import Any
from urllib.parse import parse_qs, urlsplit

import pytest

import config
import google_drive_oauth as drive_oauth

_OAUTH_SETTINGS = dict(
    project_id="test-project",
    ms_client_id="test-client",
    ms_tenant_id="test-tenant",
    google_client_id="synthetic-google-client",
    google_redirect_uri="https://app.example.test/google/callback",
    google_drive_folder_name="PODS Administrator",
)

_CTX = SimpleNamespace(uid="user-1", company_id="company-a", email=None, claims={})


class FakeStore:
    def __init__(self) -> None:
        self.transactions: dict[str, dict[str, Any]] = {}
        self.envelopes: dict[str, dict[str, Any]] = {}
        self.settings: dict[str, Any] = {}

    def create_transaction(
        self, company_id: str, state_hash: str, document: dict[str, Any]
    ) -> dict[str, Any]:
        stored = dict(document)
        stored["companyId"] = company_id
        self.transactions[state_hash] = stored
        return stored

    def get_transaction(self, state_hash: str) -> dict[str, Any] | None:
        return self.transactions.get(state_hash)

    def consume_transaction(self, state_hash: str, consumed_at: str) -> dict[str, Any] | None:
        return self.transactions.pop(state_hash, None)

    def get_connection(self, company_id: str) -> dict[str, Any] | None:
        return self.settings.get(company_id)

    def save_settings(self, company_id: str, payload: dict[str, Any]) -> dict[str, Any]:
        current = dict(self.settings.get(company_id, {}))
        current.update(payload)
        self.settings[company_id] = current
        return current

    def save_token_envelope(
        self, company_id: str, purpose: str, envelope: dict[str, Any]
    ) -> dict[str, Any]:
        self.envelopes[f"{company_id}_{purpose}"] = envelope
        return envelope

    def get_token_envelope(self, company_id: str, purpose: str) -> dict[str, Any] | None:
        return self.envelopes.get(f"{company_id}_{purpose}")

    def delete_token_envelope(self, company_id: str, purpose: str) -> None:
        self.envelopes.pop(f"{company_id}_{purpose}", None)


class FakeResponse:
    def __init__(self, payload: dict[str, Any], status_code: int = 200) -> None:
        self._payload = payload
        self.status_code = status_code

    def json(self) -> dict[str, Any]:
        return self._payload


class FakeRequests:
    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []

    def post(self, url: str, **kwargs: Any) -> FakeResponse:
        self.calls.append({"method": "POST", "url": url, **kwargs})
        return FakeResponse(
            {
                "access_token": "synthetic-access",
                "refresh_token": "synthetic-refresh",
                "expires_in": 3600,
                "scope": drive_oauth.GOOGLE_DRIVE_SCOPE,
            }
        )

    def request(self, method: str, url: str, **kwargs: Any) -> FakeResponse:
        self.calls.append({"method": method, "url": url, **kwargs})
        return FakeResponse({"id": "synthetic-folder", "name": "PODS Administrator"})


@pytest.fixture
def settings() -> config.SharePointSettings:
    return config.SharePointSettings(**_OAUTH_SETTINGS)


@pytest.fixture
def secrets_env(monkeypatch: pytest.MonkeyPatch, valid_key_b64: str) -> None:
    monkeypatch.setenv("GOOGLE_DRIVE_CLIENT_SECRET", "synthetic-google-secret")
    monkeypatch.setenv("SHAREPOINT_TOKEN_CRYPTO_KEY_V1", valid_key_b64)


@pytest.fixture(autouse=True)
def redirect_stub(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        drive_oauth.oauth,
        "private_redirect",
        lambda path="/settings": SimpleNamespace(
            status_code=302, headers={"location": path}
        ),
    )


def test_start_oauth_flow_uses_minimal_scope_and_single_use_transaction(
    settings: config.SharePointSettings, secrets_env: None
) -> None:
    store = FakeStore()
    result = drive_oauth.start_oauth_flow(_CTX, settings, store)
    parsed = urlsplit(result["authorizationUrl"])
    query = parse_qs(parsed.query)

    assert parsed.scheme == "https"
    assert parsed.hostname == "accounts.google.com"
    assert query["scope"] == [drive_oauth.GOOGLE_DRIVE_SCOPE]
    assert query["access_type"] == ["offline"]
    assert query["prompt"] == ["consent"]
    assert query["client_id"] == ["synthetic-google-client"]
    transaction = store.transactions[drive_oauth._hash(query["state"][0])]
    assert transaction["provider"] == "google_drive"
    assert transaction["status"] == "pending"


def test_callback_persists_encrypted_tokens_and_private_redirect(
    settings: config.SharePointSettings, secrets_env: None
) -> None:
    store = FakeStore()
    state = "synthetic-state"
    store.create_transaction(
        _CTX.company_id,
        drive_oauth._hash(state),
        {
            "uid": _CTX.uid,
            "companyId": _CTX.company_id,
            "stateHash": drive_oauth._hash(state),
            "provider": "google_drive",
            "status": "pending",
            "expiresAt": "2099-01-01T00:00:00Z",
        },
    )
    requests_module = FakeRequests()

    response = drive_oauth.handle_oauth_callback(
        {"code": "synthetic-code", "state": state},
        store,
        settings,
        requests_module,
    )

    assert getattr(response, "status_code", None) == 302
    assert response.headers["location"] == "/settings"
    assert "code" not in str(response.headers).lower()
    assert store.transactions == {}
    envelope = store.envelopes[
        f"{_CTX.company_id}_{drive_oauth.GOOGLE_DRIVE_TOKEN_PURPOSE}"
    ]
    assert envelope["algorithm"] == "AES-256-GCM"
    tokens = json.loads(_decrypt(envelope, _CTX, settings))
    assert tokens["refreshToken"] == "synthetic-refresh"
    assert tokens["folderId"] == "synthetic-folder"
    binding = store.settings[_CTX.company_id][drive_oauth.GOOGLE_DRIVE_CONNECTION_FIELD]
    assert binding["status"] == "connected"
    assert binding["enabled"] is True


def _decrypt(envelope: dict[str, Any], ctx: Any, settings: config.SharePointSettings) -> str:
    import crypto

    return crypto.decrypt_blob(
        envelope, ctx.company_id, drive_oauth.GOOGLE_DRIVE_TOKEN_PURPOSE
    )


def test_callback_rejects_replayed_state(
    settings: config.SharePointSettings, secrets_env: None
) -> None:
    store = FakeStore()
    state = "synthetic-state"
    store.create_transaction(
        _CTX.company_id,
        drive_oauth._hash(state),
        {
            "uid": _CTX.uid,
            "companyId": _CTX.company_id,
            "stateHash": drive_oauth._hash(state),
            "provider": "google_drive",
            "status": "pending",
            "expiresAt": "2099-01-01T00:00:00Z",
        },
    )
    drive_oauth.handle_oauth_callback(
        {"code": "synthetic-code", "state": state},
        store,
        settings,
        FakeRequests(),
    )

    with pytest.raises(drive_oauth.GoogleDriveValidationError):
        drive_oauth.handle_oauth_callback(
            {"code": "synthetic-code", "state": state},
            store,
            settings,
            FakeRequests(),
        )


def test_extract_fields_rejects_extra_query_fields() -> None:
    request = SimpleNamespace(
        args={"code": "x", "state": "y", "access_token": "leak"}, form={}
    )
    with pytest.raises(drive_oauth.GoogleDriveValidationError):
        drive_oauth.extract_fields(request)

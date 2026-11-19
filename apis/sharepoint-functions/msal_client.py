"""Isolated MSAL adapter: the only production module that imports ``msal``.

This module owns all communication with the Microsoft identity platform. It
never logs tokens, claims, cache state, nonce, PKCE verifiers or ciphertext,
never touches the filesystem, and never accepts a credential as a handler
parameter. Tokens and cache state are returned to the caller for the consuming
plan to encrypt and persist through the Phase 13 envelope.
"""
from __future__ import annotations

from typing import Any

import config
import msal
import secret_provider

SHAREPOINT_SCOPES: tuple[str, ...] = (
    "Files.ReadWrite",
    "Sites.Read.All",
    "offline_access",
)

_AUTHORITY_BASE = "https://login.microsoftonline.com"
_CACHE_ATTRIBUTE = "sharepoint_token_cache"


def _authority(settings: config.SharePointSettings) -> str:
    """Build the tenant-specific authority from verified settings only."""
    tenant = settings.ms_tenant_id.strip()
    if not tenant:
        raise config.MissingConfigError("SHAREPOINT_MS_TENANT_ID")
    return f"{_AUTHORITY_BASE}/{tenant}"


def build_confidential_client(
    settings: config.SharePointSettings,
    serialized_cache: str | None = None,
) -> Any:
    """Create a confidential client with a serializable in-memory cache.

    The credential is resolved on demand from the Secret Manager by name; it is
    never accepted as an argument, read from a frontend variable or cached here.
    """
    cache = msal.SerializableTokenCache()
    if serialized_cache:
        cache.deserialize(serialized_cache)

    client = msal.ConfidentialClientApplication(
        client_id=settings.ms_client_id,
        client_credential=secret_provider.get_client_secret(settings),
        authority=_authority(settings),
        token_cache=cache,
    )
    # Keep a direct reference to our cache: MSAL does not expose a public
    # accessor, and this avoids depending on a private library attribute.
    setattr(client, _CACHE_ATTRIBUTE, cache)
    return client


def initiate_auth_code_flow(
    settings: config.SharePointSettings,
    state: str,
    nonce: str,
) -> dict[str, object]:
    """Start Authorization Code + PKCE against the exact registered callback.

    ``response_mode="form_post"`` keeps the response out of the URL. MSAL owns
    PKCE generation; the caller-supplied nonce is carried in the returned flow
    so the consuming plan can persist and validate it without a new parameter
    to MSAL (which does not accept one in this pinned version).
    """
    redirect_uri = settings.require_redirect_uri()
    client = build_confidential_client(settings)
    flow: dict[str, object] = client.initiate_auth_code_flow(
        list(SHAREPOINT_SCOPES),
        redirect_uri=redirect_uri,
        state=state,
        response_mode="form_post",
    )
    flow["nonce"] = nonce
    return flow


def redeem_auth_code(
    flow: dict[str, object],
    form_response: dict[str, str],
    settings: config.SharePointSettings,
) -> dict[str, object]:
    """Redeem the code and return tokens plus a cache string ready to encrypt."""
    client = build_confidential_client(settings)
    result: dict[str, object] = client.acquire_token_by_auth_code_flow(
        flow, form_response
    )
    payload: dict[str, object] = {
        "access_token": result.get("access_token", ""),
        "id_token_claims": result.get("id_token_claims", {}),
        "serialized_cache": serialize_token_cache(client),
    }
    if "error" in result:
        payload["error"] = result["error"]
    return payload


def acquire_token_silent(
    client: Any,
    settings: config.SharePointSettings,
) -> dict[str, object]:
    """Attempt a silent refresh, returning MSAL's error string on failure.

    No token or claim is logged; ``settings`` is part of the shared contract so
    callers pass the same configuration object across all adapter functions.
    """
    del settings  # intentionally unused; kept for the shared contract
    result: dict[str, object] = client.acquire_token_silent(
        list(SHAREPOINT_SCOPES), account=None
    )
    return result


def serialize_token_cache(client: Any) -> str:
    """Serialize the client's in-memory cache without writing it anywhere."""
    cache = getattr(client, _CACHE_ATTRIBUTE)
    return str(cache.serialize())

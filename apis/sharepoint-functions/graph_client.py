"""Minimal Microsoft Graph adapter with a deliberately narrow surface.

Only the two calls needed for the connection lifecycle are exposed. Requests
carry the access token solely as a Bearer header to the fixed Graph host, use
an explicit timeout, and never echo a response body, token or URL in an error.
No filesystem, persistence or logging is used here.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Any

GRAPH_BASE_URL = "https://graph.microsoft.com/v1.0"
_REQUEST_TIMEOUT_SECONDS = 10
_PROFILE_FIELDS: tuple[str, ...] = ("id", "mail", "userPrincipalName")

# Single seam for tests: no call in this module reaches the network unless a
# caller replaces this with a real urlopen (production keeps the stdlib one).
_urlopen = urllib.request.urlopen


class GraphClientError(Exception):
    """A sanitized Graph failure: status/code only, never body, token or URL."""

    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


def _request_json(method: str, path: str, access_token: str) -> dict[str, Any] | None:
    """Issue one minimal Graph request and return its parsed JSON object."""
    request = urllib.request.Request(f"{GRAPH_BASE_URL}{path}", method=method)
    request.add_header("Authorization", f"Bearer {access_token}")
    request.add_header("Accept", "application/json")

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

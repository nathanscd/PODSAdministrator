from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Any

import pytest

import graph_client


class _FakeResponse:
    def __init__(self, payload: Any):
        self._raw = json.dumps(payload).encode("utf-8")

    def __enter__(self) -> "_FakeResponse":
        return self

    def __exit__(self, *_args: Any) -> None:
        return None

    def read(self) -> bytes:
        return self._raw


@pytest.fixture
def captured_urlopen(monkeypatch):
    calls: list[tuple[urllib.request.Request, float | None]] = []

    def fake(request: urllib.request.Request, timeout: float | None = None) -> _FakeResponse:
        calls.append((request, timeout))
        return _FakeResponse({"value": [{"id": "site-1", "name": "Site"}]})

    monkeypatch.setattr(graph_client, "_urlopen", fake)
    return calls


def test_list_sites_sends_bearer_and_fixed_host(captured_urlopen) -> None:
    items = graph_client.list_sites("delegated-token")

    assert items == [{"id": "site-1", "name": "Site"}]
    request, timeout = captured_urlopen[0]
    assert request.full_url.startswith("https://graph.microsoft.com/v1.0/sites?")
    assert request.get_header("Authorization") == "Bearer delegated-token"
    assert request.get_method() == "GET"
    assert timeout == graph_client._REQUEST_TIMEOUT_SECONDS


def test_list_drive_children_quotes_identifiers(captured_urlopen) -> None:
    graph_client.list_drive_children("delegated-token", "drive with spaces", "item/1")

    request, _ = captured_urlopen[0]
    assert "/drives/drive%20with%20spaces/items/item%2F1/children?" in request.full_url


def test_search_drive_items_escapes_single_quotes(captured_urlopen) -> None:
    graph_client.search_drive_items("delegated-token", "drive-1", "Plano's 2026")

    request, _ = captured_urlopen[0]
    assert "/drives/drive-1/root/search(q='Plano%27%27s%202026')?" in request.full_url


def test_upload_default_drive_file_sends_put_with_content_type(captured_urlopen) -> None:
    graph_client.upload_default_drive_file(
        "delegated-token", "Plano anual.txt", "text/plain", b"conteudo"
    )

    request, timeout = captured_urlopen[0]
    assert request.get_method() == "PUT"
    assert request.data == b"conteudo"
    assert request.get_header("Content-type") == "text/plain"
    assert request.full_url == (
        "https://graph.microsoft.com/v1.0/me/drive/root:/Plano%20anual.txt:/content"
    )
    assert timeout == graph_client._REQUEST_TIMEOUT_SECONDS


def test_download_url_rejects_untrusted_host() -> None:
    with pytest.raises(graph_client.GraphClientError) as error:
        graph_client._safe_download_url("https://example.test/file.txt")

    assert error.value.code == "graph_download_unavailable"


def test_http_error_is_sanitized(monkeypatch) -> None:
    def fail(*_args: Any, **_kwargs: Any) -> None:
        raise urllib.error.HTTPError(
            "https://graph.microsoft.com/v1.0/sites",
            403,
            "Forbidden",
            {},
            None,
        )

    monkeypatch.setattr(graph_client, "_urlopen", fail)

    with pytest.raises(graph_client.GraphClientError) as error:
        graph_client.list_sites("delegated-token")

    assert str(error.value) == "graph_http_403"
    assert "delegated-token" not in str(error.value)

from __future__ import annotations

import io
import os
import uuid

import pytest

import config
import r2_client

RUN_LIVE = os.getenv("RUN_R2_LIVE") == "1"

pytestmark = pytest.mark.skipif(
    not RUN_LIVE,
    reason="Set RUN_R2_LIVE=1 and real R2 environment variables to run the live smoke test.",
)


def test_live_r2_put_get_delete_round_trip() -> None:
    config.reset_settings_for_tests()
    settings = config.get_settings()
    settings.require_r2_identifiers()

    key = f"integration-smoke/{uuid.uuid4().hex}.txt"
    payload = b"podsadministrator-r2-smoke"
    written = False
    try:
        result = r2_client.put_stream(
            key,
            io.BytesIO(payload),
            "text/plain",
            {"owneruid": "smoke", "companyid": "smoke", "fileid": "smoke"},
            settings=settings,
        )
        written = True
        assert result["key"] == key

        response = r2_client.get_stream(key, settings=settings)
        assert response["Body"].read() == payload
    finally:
        if written:
            r2_client.delete_object(key, settings=settings)

from __future__ import annotations

from collections.abc import Mapping
from typing import Any, BinaryIO

import config
import secret_provider

_CHECKSUM_OPTIONS = {
    "request_checksum_calculation": "when_required",
    "response_checksum_validation": "when_required",
}


class R2UnavailableError(Exception):
    def __init__(self) -> None:
        super().__init__("r2_client_unavailable")


def _text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


def _metadata(values: Mapping[str, Any] | None) -> dict[str, str]:
    result: dict[str, str] = {}
    if not isinstance(values, Mapping):
        return result
    for raw_key, raw_value in values.items():
        key = _text(raw_key)
        value = _text(raw_value)
        if key and value and key.isalnum():
            result[key] = value[:256]
    return result


def build_client(settings: config.SharePointSettings | None = None) -> Any:
    try:
        import boto3
        from botocore.config import Config
    except ImportError:
        raise R2UnavailableError() from None

    active = settings if settings is not None else config.get_settings()
    active.require_r2_identifiers()
    return boto3.client(
        "s3",
        endpoint_url=active.r2_endpoint,
        region_name=active.r2_region,
        aws_access_key_id=secret_provider.get_r2_access_key_id(active),
        aws_secret_access_key=secret_provider.get_r2_secret_access_key(active),
        config=Config(**_CHECKSUM_OPTIONS),
    )


def put_stream(
    key: str,
    body: BinaryIO,
    content_type: str,
    metadata: Mapping[str, Any] | None = None,
    settings: config.SharePointSettings | None = None,
) -> dict[str, str]:
    active = settings if settings is not None else config.get_settings()
    if not key or ".." in key or key.startswith("/"):
        raise ValueError("invalid_request")
    if content_type not in active.allowed_mime_types:
        raise ValueError("unsupported_media_type")
    response = build_client(active).put_object(
        Bucket=active.r2_bucket,
        Key=key,
        Body=body,
        ContentType=content_type,
        Metadata=_metadata(metadata),
    )
    etag = _text(response.get("ETag"))
    return {"key": key, "etag": etag.strip('"') if etag else ""}


def get_stream(
    key: str,
    settings: config.SharePointSettings | None = None,
) -> Any:
    active = settings if settings is not None else config.get_settings()
    if not key or ".." in key or key.startswith("/"):
        raise ValueError("invalid_request")
    return build_client(active).get_object(Bucket=active.r2_bucket, Key=key)


def delete_object(
    key: str,
    settings: config.SharePointSettings | None = None,
) -> None:
    active = settings if settings is not None else config.get_settings()
    if not key or ".." in key or key.startswith("/"):
        raise ValueError("invalid_request")
    build_client(active).delete_object(Bucket=active.r2_bucket, Key=key)

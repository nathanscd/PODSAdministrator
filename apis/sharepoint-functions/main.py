from __future__ import annotations

import functools
import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Callable

from firebase_functions import https_fn, options

import auth
import config
import document_storage
import file_storage
import google_drive_oauth
import logging_utils
import oauth
import responses
import sharepoint_files
import validation
from responses import ErrorKind

AUTHENTICATED_ENDPOINTS = (
    "sharepoint_me",
    "sharepoint_upload_intent",
    "sharepoint_file_upload",
    "sharepoint_files",
    "sharepoint_file_content",
    "sharepoint_remote_upload",
    "sharepoint_remote_file_content",
    "sharepoint_connection_status",
    "sharepoint_set_enabled",
    "sharepoint_oauth_start",
    "sharepoint_disconnect",
    "sharepoint_documents",
    "google_drive_oauth_start",
    "google_drive_connection_status",
    "google_drive_set_enabled",
    "google_drive_disconnect",
)
# Protocol-level OAuth callbacks are the only public endpoint exceptions.
PUBLIC_ENDPOINTS = ("sharepoint_oauth_callback", "google_drive_oauth_callback")

TOKEN_KEY_V1 = f"{config.DEFAULT_CRYPTO_KEY_ENV_PREFIX}1"

logger = logging.getLogger(__name__)


def _authenticated(handler: Callable[[Any], Any]) -> Callable[[Any], Any]:
    @functools.wraps(handler)
    def wrapper(request: Any) -> Any:
        try:
            auth_header = request.headers.get("Authorization")
            if auth_header is None:
                auth_header = request.headers.get("authorization")
            token = auth.extract_bearer_token(auth_header)
            ctx = auth.resolve_auth_context(token)
            request.auth_context = ctx
            return handler(request)
        except auth.AuthError as exc:
            result = responses.private_error(exc.kind)
            return responses.to_https_response(result)
        except Exception:
            request_id = uuid.uuid4().hex
            logging_utils.log_event(
                logger,
                "unhandled_error",
                endpoint=handler.__name__,
                error_kind="internal",
                request_id=request_id,
            )
            result = responses.private_error(ErrorKind.INTERNAL)
            return responses.to_https_response(result)

    return wrapper


def _query_value(request: Any, name: str) -> str | None:
    source = getattr(request, "args", None) or getattr(request, "query_params", None) or {}
    getter = getattr(source, "get", None)
    if getter is None:
        return None
    value = getter(name)
    return value if isinstance(value, str) else None


def _uploaded_file(request: Any) -> Any:
    files = getattr(request, "files", None) or {}
    getter = getattr(files, "get", None)
    if getter is None:
        return None
    return getter("file") or getter("upload")


def _retry_after_seconds(reset_at: str) -> int:
    try:
        dt = datetime.fromisoformat(reset_at.replace("Z", "+00:00"))
        now = datetime.now(timezone.utc)
        delta = int((dt - now).total_seconds())
        return max(1, delta)
    except Exception:
        return 60


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
)
@_authenticated
def sharepoint_me(request: Any) -> Any:
    if request.method != "GET":
        result = responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        return responses.to_https_response(result)

    ctx: auth.AuthContext = request.auth_context
    payload = {
        "uid": ctx.uid,
        "email": ctx.email,
        "companyId": ctx.company_id,
        "isAdmin": ctx.is_admin,
        "role": ctx.role,
    }
    result = responses.private_json(payload, status=200)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_me",
        endpoint="sharepoint_me",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
)
@_authenticated
def sharepoint_upload_intent(request: Any) -> Any:
    if request.method != "POST":
        result = responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        return responses.to_https_response(result)

    ctx: auth.AuthContext = request.auth_context
    body_json = request.get_json(silent=True)
    if not isinstance(body_json, dict):
        result = responses.private_error(ErrorKind.INVALID_REQUEST)
        status, resp_body, headers = result
        logging_utils.log_event(
            logger,
            "sharepoint_upload_intent",
            endpoint="sharepoint_upload_intent",
            status=status,
            outcome="invalid_request",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
            filename_hash=None,
        )
        return responses.to_https_response((status, resp_body, headers))

    filename = body_json.get("filename")
    mime = body_json.get("mime")
    size = body_json.get("size")

    if "filename" not in body_json or "mime" not in body_json or "size" not in body_json:
        result = responses.private_error(ErrorKind.INVALID_REQUEST)
        status, resp_body, headers = result
        logging_utils.log_event(
            logger,
            "sharepoint_upload_intent",
            endpoint="sharepoint_upload_intent",
            status=status,
            outcome="invalid_request",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
            filename_hash=None,
        )
        return responses.to_https_response((status, resp_body, headers))

    try:
        meta = validation.validate_upload_metadata(filename, mime, size)
    except validation.UploadValidationError as exc:
        result = responses.private_error(exc.kind)
        status, resp_body, headers = result
        logging_utils.log_event(
            logger,
            "sharepoint_upload_intent",
            endpoint="sharepoint_upload_intent",
            status=status,
            outcome="validation_failed",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
            filename_hash=logging_utils.hash_identifier(str(filename)),
        )
        return responses.to_https_response((status, resp_body, headers))

    try:
        auth.initialize_firebase_app()
        from firebase_admin import firestore

        limiter = validation.FirestoreRateLimiter(firestore.client())
    except Exception:
        result = responses.private_error(ErrorKind.INTERNAL)
        status, resp_body, headers = result
        logging_utils.log_event(
            logger,
            "sharepoint_upload_intent",
            endpoint="sharepoint_upload_intent",
            status=status,
            outcome="rate_limit_unavailable",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
            filename_hash=logging_utils.hash_identifier(meta.normalized_filename),
        )
        return responses.to_https_response((status, resp_body, headers))

    try:
        decision = limiter.check(ctx.company_id, ctx.uid, "/sharepoint/upload-intent")
    except validation.RateLimitUnavailable:
        result = responses.private_error(ErrorKind.RATE_LIMITED, retry_after_seconds=60)
        status, resp_body, headers = result
        logging_utils.log_event(
            logger,
            "sharepoint_upload_intent",
            endpoint="sharepoint_upload_intent",
            status=status,
            outcome="rate_limited",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
            filename_hash=logging_utils.hash_identifier(meta.normalized_filename),
        )
        return responses.to_https_response((status, resp_body, headers))

    if not decision.allowed:
        retry_after = _retry_after_seconds(decision.reset_at)
        result = responses.private_error(ErrorKind.RATE_LIMITED, retry_after_seconds=retry_after)
        status, resp_body, headers = result
        logging_utils.log_event(
            logger,
            "sharepoint_upload_intent",
            endpoint="sharepoint_upload_intent",
            status=status,
            outcome="rate_limited",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
            filename_hash=logging_utils.hash_identifier(meta.normalized_filename),
        )
        return responses.to_https_response((status, resp_body, headers))

    settings = config.get_settings()
    payload = {
        "normalizedFilename": meta.normalized_filename,
        "mime": meta.mime,
        "sizeBytes": meta.size_bytes,
        "maxBytes": settings.max_upload_bytes,
        "rateLimit": decision.to_public_dict(),
    }
    result = responses.private_json(payload, status=200)
    status, resp_body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_upload_intent",
        endpoint="sharepoint_upload_intent",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
        filename_hash=logging_utils.hash_identifier(meta.normalized_filename),
    )
    return responses.to_https_response((status, resp_body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[config.DEFAULT_R2_ACCESS_KEY_ENV, config.DEFAULT_R2_SECRET_KEY_ENV],
)
@_authenticated
def sharepoint_file_upload(request: Any) -> Any:
    if request.method != "POST":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )

    ctx: auth.AuthContext = request.auth_context
    uploaded = _uploaded_file(request)
    reader = getattr(uploaded, "read", None) if uploaded is not None else None
    if not callable(reader):
        logging_utils.log_event(
            logger,
            "sharepoint_file_upload",
            endpoint="sharepoint_file_upload",
            outcome="invalid_request",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INVALID_REQUEST))

    filename = getattr(uploaded, "filename", None)
    mime = getattr(uploaded, "mimetype", None) or getattr(uploaded, "content_type", None)
    settings = config.get_settings()
    try:
        content = reader(settings.max_upload_bytes + 1)
    except Exception:
        logging_utils.log_event(
            logger,
            "sharepoint_file_upload",
            endpoint="sharepoint_file_upload",
            outcome="read_failed",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INVALID_REQUEST))

    try:
        payload = file_storage.save_file(ctx, filename, mime, content, settings=settings)
    except file_storage.FileStorageError as exc:
        status = file_storage.ERROR_STATUSES.get(exc.code, 502)
        logging_utils.log_event(
            logger,
            "sharepoint_file_upload",
            endpoint="sharepoint_file_upload",
            status=status,
            outcome="file_error",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
            filename_hash=logging_utils.hash_identifier(str(filename)),
        )
        return responses.to_https_response(
            responses.private_json({"code": exc.code}, status=status)
        )

    result = responses.private_json(payload, status=201)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_file_upload",
        endpoint="sharepoint_file_upload",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
        filename_hash=logging_utils.hash_identifier(payload.get("name") or ""),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[config.DEFAULT_R2_ACCESS_KEY_ENV, config.DEFAULT_R2_SECRET_KEY_ENV],
)
@_authenticated
def sharepoint_files(request: Any) -> Any:
    if request.method != "GET":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )

    ctx: auth.AuthContext = request.auth_context
    payload = file_storage.list_files(ctx, _query_value(request, "kind"))
    result = responses.private_json(payload, status=200)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_files",
        endpoint="sharepoint_files",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[config.DEFAULT_R2_ACCESS_KEY_ENV, config.DEFAULT_R2_SECRET_KEY_ENV],
)
@_authenticated
def sharepoint_file_content(request: Any) -> Any:
    if request.method != "GET":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )

    ctx: auth.AuthContext = request.auth_context
    file_id = _query_value(request, "fileId")
    try:
        content, mime, name = file_storage.get_file_content(ctx, file_id)
        safe_name = validation.normalize_filename(name)
    except file_storage.FileStorageError as exc:
        status = file_storage.ERROR_STATUSES.get(exc.code, 502)
        logging_utils.log_event(
            logger,
            "sharepoint_file_content",
            endpoint="sharepoint_file_content",
            status=status,
            outcome="file_error",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(
            responses.private_json({"code": exc.code}, status=status)
        )
    except validation.UploadValidationError:
        logging_utils.log_event(
            logger,
            "sharepoint_file_content",
            endpoint="sharepoint_file_content",
            status=400,
            outcome="invalid_request",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INVALID_REQUEST))

    result = responses.private_bytes(
        content,
        mime,
        extra_headers={"content-disposition": f'inline; filename="{safe_name}"'},
    )
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_file_content",
        endpoint="sharepoint_file_content",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_bytes_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[config.DEFAULT_MS_CLIENT_SECRET_ENV, TOKEN_KEY_V1],
)
@_authenticated
def sharepoint_remote_upload(request: Any) -> Any:
    if request.method != "POST":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )

    ctx: auth.AuthContext = request.auth_context
    uploaded = _uploaded_file(request)
    reader = getattr(uploaded, "read", None) if uploaded is not None else None
    if not callable(reader):
        logging_utils.log_event(
            logger,
            "sharepoint_remote_upload",
            endpoint="sharepoint_remote_upload",
            outcome="invalid_request",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INVALID_REQUEST))

    filename = getattr(uploaded, "filename", None)
    mime = getattr(uploaded, "mimetype", None) or getattr(uploaded, "content_type", None)
    settings = config.get_settings()
    try:
        content = reader(settings.max_upload_bytes + 1)
    except Exception:
        logging_utils.log_event(
            logger,
            "sharepoint_remote_upload",
            endpoint="sharepoint_remote_upload",
            outcome="read_failed",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INVALID_REQUEST))

    try:
        payload = sharepoint_files.upload_file(
            ctx, filename, mime, content, settings=settings
        )
    except sharepoint_files.SharePointFileError as exc:
        status = sharepoint_files.ERROR_STATUSES.get(exc.code, 502)
        logging_utils.log_event(
            logger,
            "sharepoint_remote_upload",
            endpoint="sharepoint_remote_upload",
            status=status,
            outcome="remote_file_error",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
            filename_hash=logging_utils.hash_identifier(str(filename)),
        )
        return responses.to_https_response(
            responses.private_json({"code": exc.code}, status=status)
        )

    result = responses.private_json(payload, status=201)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_remote_upload",
        endpoint="sharepoint_remote_upload",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
        filename_hash=logging_utils.hash_identifier(str(payload.get("name") or "")),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[config.DEFAULT_MS_CLIENT_SECRET_ENV, TOKEN_KEY_V1],
)
@_authenticated
def sharepoint_remote_file_content(request: Any) -> Any:
    if request.method != "GET":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )

    ctx: auth.AuthContext = request.auth_context
    try:
        content, mime, name = sharepoint_files.get_file_content(
            ctx,
            _query_value(request, "driveId"),
            _query_value(request, "itemId"),
        )
        safe_name = validation.normalize_filename(name)
    except sharepoint_files.SharePointFileError as exc:
        status = sharepoint_files.ERROR_STATUSES.get(exc.code, 502)
        logging_utils.log_event(
            logger,
            "sharepoint_remote_file_content",
            endpoint="sharepoint_remote_file_content",
            status=status,
            outcome="remote_file_error",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(
            responses.private_json({"code": exc.code}, status=status)
        )
    except validation.UploadValidationError:
        logging_utils.log_event(
            logger,
            "sharepoint_remote_file_content",
            endpoint="sharepoint_remote_file_content",
            status=400,
            outcome="invalid_request",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INVALID_REQUEST))

    result = responses.private_bytes(
        content,
        mime,
        extra_headers={"content-disposition": f'inline; filename="{safe_name}"'},
    )
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_remote_file_content",
        endpoint="sharepoint_remote_file_content",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_bytes_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[TOKEN_KEY_V1],
)
@_authenticated
def sharepoint_connection_status(request: Any) -> Any:
    if request.method != "GET":
        result = responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        return responses.to_https_response(result)

    ctx: auth.AuthContext = request.auth_context
    payload = oauth.get_connection_status(ctx)
    result = responses.private_json(payload, status=200)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_connection_status",
        endpoint="sharepoint_connection_status",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
)
@_authenticated
def sharepoint_set_enabled(request: Any) -> Any:
    if request.method != "POST":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )

    ctx: auth.AuthContext = request.auth_context
    body_json = request.get_json(silent=True)
    if (
        not isinstance(body_json, dict)
        or "enabled" not in body_json
        or not isinstance(body_json["enabled"], bool)
    ):
        logging_utils.log_event(
            logger,
            "sharepoint_set_enabled",
            endpoint="sharepoint_set_enabled",
            outcome="invalid_request",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST)
        )

    try:
        payload = oauth.set_integration_enabled(ctx, body_json["enabled"])
    except Exception:
        logging_utils.log_event(
            logger,
            "sharepoint_set_enabled",
            endpoint="sharepoint_set_enabled",
            outcome="state_update_unavailable",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INTERNAL))

    result = responses.private_json(payload, status=200)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_set_enabled",
        endpoint="sharepoint_set_enabled",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
)
@_authenticated
def sharepoint_oauth_start(request: Any) -> Any:
    if request.method != "POST":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )

    ctx: auth.AuthContext = request.auth_context
    try:
        authorization_url = oauth.start_oauth_flow(ctx)
    except config.ConfigurationError:
        logging_utils.log_event(
            logger,
            "sharepoint_oauth_start",
            endpoint="sharepoint_oauth_start",
            outcome="configuration_unavailable",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INTERNAL))
    except oauth.OAuthError:
        logging_utils.log_event(
            logger,
            "sharepoint_oauth_start",
            endpoint="sharepoint_oauth_start",
            outcome="flow_unavailable",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INTERNAL))

    result = responses.private_json({"authorizationUrl": authorization_url}, status=200)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_oauth_start",
        endpoint="sharepoint_oauth_start",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[config.DEFAULT_MS_CLIENT_SECRET_ENV, TOKEN_KEY_V1],
)
@_authenticated
def sharepoint_disconnect(request: Any) -> Any:
    if request.method != "POST":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )

    ctx: auth.AuthContext = request.auth_context
    try:
        payload = oauth.disconnect(ctx)
    except Exception:
        logging_utils.log_event(
            logger,
            "sharepoint_disconnect",
            endpoint="sharepoint_disconnect",
            outcome="cleanup_unavailable",
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INTERNAL))
    result = responses.private_json(payload, status=200)
    status, body, headers = result
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[TOKEN_KEY_V1],
)
@_authenticated
def sharepoint_documents(request: Any) -> Any:
    if request.method != "GET":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )

    ctx: auth.AuthContext = request.auth_context
    params = {
        name: _query_value(request, name)
        for name in ("siteId", "driveId", "parentId", "query")
    }
    try:
        payload = document_storage.list_documents(ctx, params)
        status = 200
        body: Any = payload
        outcome = "success"
    except document_storage.DocumentStorageError as exc:
        status = document_storage.ERROR_STATUSES.get(exc.code, 502)
        body = {"code": exc.code}
        outcome = "document_error"
    result = responses.private_json(body, status=status)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "sharepoint_documents",
        endpoint="sharepoint_documents",
        status=status,
        outcome=outcome,
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[config.DEFAULT_MS_CLIENT_SECRET_ENV, TOKEN_KEY_V1],
)
def sharepoint_oauth_callback(request: Any) -> Any:
    if request.method != "POST":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )
    try:
        form_fields = oauth.extract_form_fields(request)
        return oauth.handle_oauth_callback(form_fields)
    except oauth.OAuthError:
        return responses.to_https_response(responses.private_error(ErrorKind.INVALID_REQUEST))
    except Exception:
        request_id = uuid.uuid4().hex
        logging_utils.log_event(
            logger,
            "sharepoint_oauth_callback",
            endpoint="sharepoint_oauth_callback",
            outcome="internal",
            status=500,
            error_kind="internal",
            request_id=request_id,
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INTERNAL))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[],
)
@_authenticated
def google_drive_oauth_start(request: Any) -> Any:
    if request.method != "POST":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )
    ctx: auth.AuthContext = request.auth_context
    try:
        payload = google_drive_oauth.start_oauth_flow(ctx, settings=config.get_settings())
    except (config.ConfigurationError, google_drive_oauth.GoogleDriveOAuthError):
        logging_utils.log_event(
            logger,
            "google_drive_oauth_start",
            endpoint="google_drive_oauth_start",
            outcome="configuration_unavailable",
            status=500,
            uid_hash=logging_utils.hash_identifier(ctx.uid),
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INTERNAL))
    result = responses.private_json(payload, status=200)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "google_drive_oauth_start",
        endpoint="google_drive_oauth_start",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[config.DEFAULT_GOOGLE_CLIENT_SECRET_ENV, TOKEN_KEY_V1],
)
def google_drive_oauth_callback(request: Any) -> Any:
    if request.method not in ("GET", "POST"):
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )
    try:
        fields = google_drive_oauth.extract_fields(request)
        return google_drive_oauth.handle_oauth_callback(
            fields, settings=config.get_settings()
        )
    except google_drive_oauth.GoogleDriveOAuthError:
        return responses.to_https_response(responses.private_error(ErrorKind.INVALID_REQUEST))
    except config.ConfigurationError:
        return responses.to_https_response(responses.private_error(ErrorKind.INTERNAL))
    except Exception:
        request_id = uuid.uuid4().hex
        logging_utils.log_event(
            logger,
            "google_drive_oauth_callback",
            endpoint="google_drive_oauth_callback",
            outcome="internal",
            status=500,
            error_kind="internal",
            request_id=request_id,
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INTERNAL))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[TOKEN_KEY_V1],
)
@_authenticated
def google_drive_connection_status(request: Any) -> Any:
    if request.method != "GET":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )
    ctx: auth.AuthContext = request.auth_context
    payload = google_drive_oauth.get_connection_status(
        ctx, settings=config.get_settings()
    )
    result = responses.private_json(payload, status=200)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "google_drive_connection_status",
        endpoint="google_drive_connection_status",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[TOKEN_KEY_V1],
)
@_authenticated
def google_drive_set_enabled(request: Any) -> Any:
    if request.method != "POST":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )
    ctx: auth.AuthContext = request.auth_context
    body_json = request.get_json(silent=True)
    enabled = body_json.get("enabled") if isinstance(body_json, dict) else None
    if not isinstance(enabled, bool):
        return responses.to_https_response(responses.private_error(ErrorKind.INVALID_REQUEST))
    payload = google_drive_oauth.set_integration_enabled(ctx, enabled)
    result = responses.private_json(payload, status=200)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "google_drive_set_enabled",
        endpoint="google_drive_set_enabled",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_response((status, body, headers))


@https_fn.on_request(
    region="southamerica-east1",
    memory=options.MemoryOption.MB_256,
    timeout_sec=30,
    min_instances=0,
    max_instances=10,
    secrets=[TOKEN_KEY_V1],
)
@_authenticated
def google_drive_disconnect(request: Any) -> Any:
    if request.method != "POST":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )
    ctx: auth.AuthContext = request.auth_context
    google_drive_oauth.disconnect(ctx)
    result = responses.private_json({"status": "ok"}, status=200)
    status, body, headers = result
    logging_utils.log_event(
        logger,
        "google_drive_disconnect",
        endpoint="google_drive_disconnect",
        status=status,
        outcome="success",
        uid_hash=logging_utils.hash_identifier(ctx.uid),
    )
    return responses.to_https_response((status, body, headers))

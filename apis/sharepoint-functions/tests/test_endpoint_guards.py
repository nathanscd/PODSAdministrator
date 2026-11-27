import ast
import json
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[3]
MAIN_PATH = REPO_ROOT / "apis" / "sharepoint-functions" / "main.py"
FIREBASE_CONFIG_PATH = REPO_ROOT / "firebase.json"


def _decorator_name(node: ast.expr) -> str:
    if isinstance(node, ast.Call):
        return _decorator_name(node.func)
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return f"{_decorator_name(node.value)}.{node.attr}"
    return ""


def _handlers(tree: ast.Module) -> list[ast.FunctionDef]:
    handlers = []
    for node in tree.body:
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        if any(_decorator_name(dec).endswith("on_request") for dec in node.decorator_list):
            handlers.append(node)
    return handlers


@pytest.fixture(scope="module")
def tree() -> ast.Module:
    return ast.parse(MAIN_PATH.read_text(encoding="utf-8"))


def test_exported_on_request_handlers_are_authenticated_except_public_callback(tree):
    handlers = _handlers(tree)
    assert handlers
    public = set(_assigned_tuple(tree, "PUBLIC_ENDPOINTS"))
    assert public
    public_seen = set()
    for node in handlers:
        decorators = {_decorator_name(dec) for dec in node.decorator_list}
        authenticated = any(
            name == "_authenticated" or name.endswith("._authenticated")
            for name in decorators
        )
        if node.name in public:
            assert not authenticated
            public_seen.add(node.name)
        else:
            assert authenticated
    assert public_seen == public


def _assigned_tuple(tree: ast.Module, name: str) -> tuple[str, ...]:
    assignments = [
        node
        for node in tree.body
        if isinstance(node, ast.Assign)
        and any(
            isinstance(target, ast.Name) and target.id == name for target in node.targets
        )
    ]
    assert len(assignments) == 1
    value = ast.literal_eval(assignments[0].value)
    assert isinstance(value, (tuple, list))
    return tuple(value)


def test_authenticated_endpoints_matches_discovered_handlers(tree):
    discovered = {node.name for node in _handlers(tree)}
    authenticated = set(_assigned_tuple(tree, "AUTHENTICATED_ENDPOINTS"))
    public = set(_assigned_tuple(tree, "PUBLIC_ENDPOINTS"))
    assert not (authenticated & public)
    # Public names are reserved for future protocol handlers (the OAuth
    # callback), so they may be listed before the handler exists.
    assert discovered <= (authenticated | public)
    assert authenticated == discovered - public


def test_public_endpoints_reserve_only_oauth_callbacks(tree):
    assert _assigned_tuple(tree, "PUBLIC_ENDPOINTS") == (
        "sharepoint_oauth_callback",
        "google_drive_oauth_callback",
    )


def test_authenticated_decorator_is_defined_and_applied_by_name(tree):
    defs = [
        node
        for node in tree.body
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
        and node.name == "_authenticated"
    ]
    assert len(defs) == 1
    public = set(_assigned_tuple(tree, "PUBLIC_ENDPOINTS"))
    names = []
    for node in _handlers(tree):
        if node.name in public:
            continue
        names.extend(
            _decorator_name(dec)
            for dec in node.decorator_list
            if _decorator_name(dec).endswith("_authenticated")
        )
    authenticated_handlers = [node for node in _handlers(tree) if node.name not in public]
    assert names == ["_authenticated"] * len(authenticated_handlers)


def test_main_module_has_no_outbound_client_imports(tree):
    banned = ("msal", "graph.microsoft", "boto3", "requests", "httpx")
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                assert not any(part in alias.name for part in banned)
        elif isinstance(node, ast.ImportFrom):
            module = node.module or ""
            assert not any(part in module for part in banned)
    source = MAIN_PATH.read_text(encoding="utf-8")
    for token in banned:
        assert token not in source


def test_firebase_config_declares_both_codebases_and_ignores_tests():
    data = json.loads(FIREBASE_CONFIG_PATH.read_text(encoding="utf-8"))
    functions = data["functions"]
    assert isinstance(functions, list)
    sources = {entry["source"] for entry in functions}
    assert sources == {"apis/reporting-functions", "apis/sharepoint-functions"}
    sharepoint = next(
        entry for entry in functions if entry["source"] == "apis/sharepoint-functions"
    )
    assert sharepoint["runtime"] == "python312"
    assert sharepoint["codebase"] == "sharepoint"
    assert "**/tests/**" in sharepoint["ignore"]
    assert "**/.venv/**" in sharepoint["ignore"]


def test_handler_source_has_no_unsafe_error_interpolation(tree):
    source = MAIN_PATH.read_text(encoding="utf-8")
    banned = ("error.message", "str(exc)", "traceback")
    for token in banned:
        assert token not in source


def _on_request_decorator(node: ast.FunctionDef) -> ast.Call:
    calls = [
        decorator
        for decorator in node.decorator_list
        if isinstance(decorator, ast.Call)
        and _decorator_name(decorator).endswith("on_request")
    ]
    assert len(calls) == 1
    return calls[0]


def _secret_tokens(node: ast.FunctionDef) -> list[str]:
    keywords = {keyword.arg: keyword.value for keyword in _on_request_decorator(node).keywords}
    secrets = keywords.get("secrets")
    assert isinstance(secrets, (ast.List, ast.Tuple))
    tokens: list[str] = []
    for item in secrets.elts:
        if isinstance(item, ast.Constant) and isinstance(item.value, str):
            tokens.append(item.value)
        elif isinstance(item, ast.Attribute):
            tokens.append(item.attr)
        elif isinstance(item, ast.Name):
            tokens.append(item.id)
    return tokens


def test_storage_handlers_bind_r2_secrets(tree):
    expected = {"sharepoint_file_upload", "sharepoint_files", "sharepoint_file_content"}
    for node in _handlers(tree):
        if node.name not in expected:
            continue
        tokens = _secret_tokens(node)
        assert "DEFAULT_R2_ACCESS_KEY_ENV" in tokens
        assert "DEFAULT_R2_SECRET_KEY_ENV" in tokens


def test_graph_and_oauth_handlers_bind_required_secrets(tree):
    expected = {
        "sharepoint_remote_upload": {"DEFAULT_MS_CLIENT_SECRET_ENV", "TOKEN_KEY_V1"},
        "sharepoint_remote_file_content": {"DEFAULT_MS_CLIENT_SECRET_ENV", "TOKEN_KEY_V1"},
        "sharepoint_connection_status": {"TOKEN_KEY_V1"},
        "sharepoint_documents": {"TOKEN_KEY_V1"},
        "sharepoint_disconnect": {"DEFAULT_MS_CLIENT_SECRET_ENV", "TOKEN_KEY_V1"},
        "sharepoint_oauth_callback": {"DEFAULT_MS_CLIENT_SECRET_ENV", "TOKEN_KEY_V1"},
        "google_drive_oauth_start": set(),
        "google_drive_oauth_callback": {
            "DEFAULT_GOOGLE_CLIENT_SECRET_ENV",
            "TOKEN_KEY_V1",
        },
        "google_drive_connection_status": {"TOKEN_KEY_V1"},
        "google_drive_set_enabled": {"TOKEN_KEY_V1"},
        "google_drive_disconnect": {"TOKEN_KEY_V1"},
    }
    seen: set[str] = set()
    for node in _handlers(tree):
        if node.name not in expected:
            continue
        seen.add(node.name)
        assert set(_secret_tokens(node)) == expected[node.name]
    assert seen == set(expected)

"""Coding best-practice checks: linting, pinned and audited dependencies, documentation,
layered architecture, production-safe configuration and continuous integration."""
from __future__ import annotations

import ast
import importlib.util
import re
import subprocess
import sys
from pathlib import Path

import pytest

from backend.api.main import app

ROOT = Path(__file__).resolve().parents[2]
BACKEND = ROOT / "backend"
PY_FILES = sorted(BACKEND.rglob("*.py"))


def _run(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run([sys.executable, "-m", *args], cwd=ROOT, capture_output=True, text=True, timeout=300)  # noqa: S603


# --------------------------------------------------------------------------- #
# 1. Static analysis                                                          #
# --------------------------------------------------------------------------- #
@pytest.mark.skipif(importlib.util.find_spec("ruff") is None, reason="ruff is not installed")
def test_ruff_lint_and_security_rules_pass():
    result = _run("ruff", "check", ".", "--output-format", "concise")
    assert result.returncode == 0, result.stdout + result.stderr


def test_lint_configuration_enables_bug_and_security_rules():
    config = (ROOT / "ruff.toml").read_text(encoding="utf-8")
    select = re.search(r"select\s*=\s*\[(.*?)\]", config).group(1)
    for rule in ('"F"', '"B"', '"S"', '"E9"'):
        assert rule in select, rule


def test_production_code_has_no_assert_statements():
    """``assert`` disappears under ``python -O``; validation must raise real errors."""
    offenders = [f"{f.relative_to(ROOT)}:{n.lineno}" for f in PY_FILES
                 for n in ast.walk(ast.parse(f.read_text(encoding="utf-8"))) if isinstance(n, ast.Assert)]
    assert not offenders


def test_production_code_has_no_print_or_bare_except():
    for f in PY_FILES:
        tree = ast.parse(f.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Call) and getattr(node.func, "id", None) == "print":
                pytest.fail(f"print() in {f.relative_to(ROOT)}:{node.lineno}")
            if isinstance(node, ast.ExceptHandler) and node.type is None:
                pytest.fail(f"bare except in {f.relative_to(ROOT)}:{node.lineno}")


# --------------------------------------------------------------------------- #
# 2. Dependencies                                                             #
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("name", ["requirements.txt", "requirements-dev.txt"])
def test_dependencies_are_pinned_to_exact_versions(name):
    lines = [ln.strip() for ln in (ROOT / name).read_text(encoding="utf-8").splitlines()]
    packages = [ln for ln in lines if ln and not ln.startswith(("#", "-r"))]
    assert packages
    for line in packages:
        assert re.fullmatch(r"[A-Za-z0-9_.\-]+(\[[a-z,]+\])?==[0-9][0-9A-Za-z.]*", line), line


@pytest.mark.skipif(importlib.util.find_spec("pip_audit") is None, reason="pip-audit is not installed")
def test_runtime_dependencies_have_no_known_vulnerabilities():
    result = _run("pip_audit", "-r", "requirements.txt", "--progress-spinner", "off")
    output = result.stdout + result.stderr
    if result.returncode != 0 and "vulnerabilit" not in output.lower():
        pytest.skip(f"vulnerability database unreachable: {output[-200:]}")
    assert result.returncode == 0 and "No known vulnerabilities found" in output, output


# --------------------------------------------------------------------------- #
# 3. Documentation and type hints                                             #
# --------------------------------------------------------------------------- #
def test_every_backend_module_class_and_public_function_is_documented():
    missing = []
    for f in PY_FILES:
        tree = ast.parse(f.read_text(encoding="utf-8"))
        if f.name != "__init__.py" and not ast.get_docstring(tree):
            missing.append(f"{f.relative_to(ROOT)} (module)")
        scopes = [tree] + [n for n in tree.body if isinstance(n, ast.ClassDef)]
        for scope in scopes:
            for node in scope.body:
                if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)) and not node.name.startswith("_"):
                    if not ast.get_docstring(node):
                        missing.append(f"{f.relative_to(ROOT)}:{node.lineno} {node.name}")
    assert not missing, missing


def test_api_route_handlers_are_typed_and_documented():
    for route in app.routes:
        endpoint = getattr(route, "endpoint", None)
        if endpoint is None or not getattr(route, "path", "").startswith("/api"):
            continue
        assert endpoint.__doc__, route.path
        assert "return" in endpoint.__annotations__, route.path


# --------------------------------------------------------------------------- #
# 4. Architecture and configuration                                           #
# --------------------------------------------------------------------------- #
def test_engine_layer_does_not_depend_on_the_web_layer():
    """The math engine stays framework-free so it can be tested and reused on its own."""
    for f in (BACKEND / "engine").rglob("*.py"):
        for node in ast.walk(ast.parse(f.read_text(encoding="utf-8"))):
            if isinstance(node, (ast.Import, ast.ImportFrom)):
                names = [node.module or ""] if isinstance(node, ast.ImportFrom) else [a.name for a in node.names]
                for name in names:
                    assert not name.startswith(("fastapi", "starlette", "backend.api", "uvicorn")), f"{f.name} imports {name}"


def test_app_runs_without_debug_or_autoreload_in_production():
    assert app.debug is False
    start = re.search(r"startCommand:\s*(.+)", (ROOT / "render.yaml").read_text(encoding="utf-8")).group(1)
    assert "--reload" not in start and "--debug" not in start
    assert "sync: false" in (ROOT / "render.yaml").read_text(encoding="utf-8")  # secrets set in the dashboard, not in git


def test_continuous_integration_runs_lint_tests_audit_and_browser_checks():
    workflow = (ROOT / ".github" / "workflows" / "verification.yml").read_text(encoding="utf-8")
    for step in ("ruff check", "pip_audit", "pytest tests/engine tests/api tests/security tests/quality", "independent_audit.py", "tests/e2e"):
        assert step in workflow, step

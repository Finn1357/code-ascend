#!/usr/bin/env python3
"""CODE//ASCEND test harness.

Trusted component shipped with the extension (never with content). It executes a
declarative JSON test spec against a learner's solution file and writes a
structured JSON result file. Results are written incrementally so the extension
can attribute a timeout to the test that was running.

Usage:
    python -I -X utf8 ascend_harness.py --spec spec.json --out result.json

The extension always starts the interpreter in isolated mode (-I) with a minimal
environment, a timeout and an output cap. See SECURITY.md.
"""

from __future__ import annotations

import _thread
import ast
import builtins
import contextlib
import copy
import importlib.util
import io
import json
import math
import os
import runpy
import sys
import threading
import time
import traceback
from collections import Counter
from typing import Any

HARNESS_VERSION = 1
MODULE_NAME = "solution"
DEFAULT_TEST_TIMEOUT_MS = 2500


# --------------------------------------------------------------------------- output


class OutputLimitExceeded(BaseException):
    """Raised when learner code prints far more than any test needs.

    Derives from BaseException so `except Exception:` in learner code does not
    swallow it.
    """


class CappedWriter(io.TextIOBase):
    """A text stream that keeps the first `limit` characters and aborts runaway output."""

    def __init__(self, limit: int) -> None:
        super().__init__()
        self._parts: list[str] = []
        self._size = 0
        self._limit = limit
        self._hard_limit = max(limit * 25, 200_000)
        self.truncated = False

    def writable(self) -> bool:  # noqa: D401
        return True

    def write(self, text: str) -> int:  # type: ignore[override]
        if not isinstance(text, str):
            raise TypeError(f"write() argument must be str, not {type(text).__name__}")
        previous = self._size
        self._size += len(text)
        if self._size > self._hard_limit:
            raise OutputLimitExceeded(
                f"Output limit exceeded ({self._hard_limit:,} characters). Is something printing in an endless loop?"
            )
        if self._size <= self._limit:
            self._parts.append(text)
        else:
            remaining = self._limit - previous
            if remaining > 0:
                self._parts.append(text[:remaining])
            self.truncated = True
        return len(text)

    def getvalue(self) -> str:
        return "".join(self._parts)


@contextlib.contextmanager
def redirected_io(stdin_text: str, writer: CappedWriter):
    old_in, old_out, old_err = sys.stdin, sys.stdout, sys.stderr
    sys.stdin = io.StringIO(stdin_text)
    sys.stdout = writer
    sys.stderr = writer
    try:
        yield
    finally:
        sys.stdin, sys.stdout, sys.stderr = old_in, old_out, old_err


# --------------------------------------------------------------------------- watchdog


class Watchdog:
    """Interrupts the main thread after `seconds` so one endless loop does not sink the run."""

    def __init__(self, seconds: float) -> None:
        self.fired = False
        self._timer = threading.Timer(seconds, self._fire)
        self._timer.daemon = True

    def _fire(self) -> None:
        self.fired = True
        _thread.interrupt_main()

    def start(self) -> None:
        self._timer.start()

    def cancel(self) -> None:
        self._timer.cancel()


def absorb_stray_interrupt(watchdog: Watchdog) -> None:
    """If the watchdog fired right as the test finished, swallow the pending interrupt."""
    if not watchdog.fired:
        return
    try:
        time.sleep(0.05)
    except KeyboardInterrupt:
        pass


# --------------------------------------------------------------------------- helpers


def same_file(a: str, b: str) -> bool:
    try:
        return os.path.normcase(os.path.abspath(a)) == os.path.normcase(os.path.abspath(b))
    except (TypeError, ValueError):
        return False


def short_repr(value: Any, limit: int = 600) -> str:
    try:
        text = repr(value)
    except Exception as exc:  # pragma: no cover - exotic objects
        text = f"<unrepresentable {type(value).__name__}: {exc}>"
    if len(text) > limit:
        text = text[: limit - 3] + "..."
    return text


def describe_exception(exc: BaseException, solution_path: str) -> dict[str, Any]:
    frames = traceback.extract_tb(exc.__traceback__)
    # the main file plus (multi-file missions) its sibling modules in the mission folder
    own = [f for f in frames if same_file(f.filename, solution_path) or in_mission_dir(f.filename, solution_path)]
    main = [f for f in own if same_file(f.filename, solution_path)]
    line = main[-1].lineno if main else None
    rendered = []
    for frame in own[-8:]:
        where = "" if same_file(frame.filename, solution_path) else f"{os.path.basename(frame.filename)}, "
        rendered.append(f'  {where}line {frame.lineno}, in {frame.name}')
        if frame.line:
            rendered.append(f"    {frame.line.strip()}")
    message = str(exc)
    if isinstance(exc, RecursionError):
        message = "maximum recursion depth exceeded — is there a base case that is never reached?"
    elif isinstance(exc, EOFError):
        message = "the program asked for input() but no more input was available"
    elif isinstance(exc, NameError) and not own:
        message = f"{exc} — check that you defined it at the top level of your file"
    tb_text = ""
    if rendered:
        tb_text = "Traceback (your code, most recent call last):\n" + "\n".join(rendered) + "\n"
    tb_text += f"{type(exc).__name__}: {message}"
    return {"type": type(exc).__name__, "message": message, "line": line, "traceback": tb_text}


# --------------------------------------------------------------------------- comparison


def normalize(value: Any) -> Any:
    if isinstance(value, (list, tuple)):
        return [normalize(v) for v in value]
    if isinstance(value, (set, frozenset)):
        items = [normalize(v) for v in value]
        try:
            return sorted(items)
        except TypeError:
            return sorted(items, key=repr)
    if isinstance(value, dict):
        return {(k if isinstance(k, str) else str(k)): normalize(v) for k, v in value.items()}
    return value


def strict_equal(actual: Any, expected: Any) -> bool:
    if isinstance(expected, bool) or isinstance(actual, bool):
        return type(actual) is type(expected) and actual == expected
    if isinstance(expected, list):
        return (
            isinstance(actual, list)
            and len(actual) == len(expected)
            and all(strict_equal(a, e) for a, e in zip(actual, expected))
        )
    if isinstance(expected, dict):
        return (
            isinstance(actual, dict)
            and set(actual.keys()) == set(expected.keys())
            and all(strict_equal(actual[k], expected[k]) for k in expected)
        )
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        return actual == expected
    if expected is None:
        return actual is None
    return type(actual) is type(expected) and actual == expected


def approx_equal(actual: Any, expected: Any, tolerance: float) -> bool:
    if isinstance(expected, bool) or isinstance(actual, bool):
        return strict_equal(actual, expected)
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        return math.isclose(actual, expected, rel_tol=tolerance, abs_tol=tolerance)
    if isinstance(expected, list):
        return (
            isinstance(actual, list)
            and len(actual) == len(expected)
            and all(approx_equal(a, e, tolerance) for a, e in zip(actual, expected))
        )
    if isinstance(expected, dict):
        return (
            isinstance(actual, dict)
            and set(actual.keys()) == set(expected.keys())
            and all(approx_equal(actual[k], expected[k], tolerance) for k in expected)
        )
    return strict_equal(actual, expected)


def canonical(value: Any) -> str:
    return json.dumps(value, sort_keys=True, default=repr)


def normalize_text(text: str) -> str:
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    lines = [line.rstrip() for line in lines]
    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def values_match(actual_raw: Any, expected: Any, mode: str, tolerance: float) -> bool:
    actual = normalize(actual_raw)
    if mode == "approx":
        return approx_equal(actual, expected, tolerance)
    if mode == "unordered":
        if isinstance(actual, list) and isinstance(expected, list):
            return Counter(canonical(v) for v in actual) == Counter(canonical(v) for v in expected)
        return strict_equal(actual, expected)
    if mode == "text":
        return isinstance(actual_raw, str) and isinstance(expected, str) and normalize_text(actual_raw) == normalize_text(expected)
    return strict_equal(actual, expected)


# --------------------------------------------------------------------------- loading


def in_mission_dir(file: Any, solution_path: str) -> bool:
    try:
        return isinstance(file, str) and os.path.normcase(os.path.dirname(os.path.abspath(file))) == os.path.normcase(
            os.path.dirname(os.path.abspath(solution_path))
        )
    except (TypeError, ValueError):
        return False


def forget_mission_modules(solution_path: str) -> None:
    """Multi-file missions: sibling modules are re-imported for every test, so no state or stale code leaks."""
    for name, module in list(sys.modules.items()):
        if in_mission_dir(getattr(module, "__file__", None), solution_path):
            sys.modules.pop(name, None)


def load_solution(path: str) -> Any:
    forget_mission_modules(path)
    sys.modules.pop(MODULE_NAME, None)
    spec = importlib.util.spec_from_file_location(MODULE_NAME, path)
    if spec is None or spec.loader is None:
        raise ImportError(f"cannot load {path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[MODULE_NAME] = module
    spec.loader.exec_module(module)
    return module


def call_signature(test: dict[str, Any]) -> str:
    args = [short_repr(a, 120) for a in test.get("args", [])]
    args += [f"{k}={short_repr(v, 120)}" for k, v in (test.get("kwargs") or {}).items()]
    return f"{test.get('function')}({', '.join(args)})"


def describe_call(test: dict[str, Any]) -> str:
    kind = test.get("kind")
    if kind == "call" or (kind == "raises" and test.get("function")):
        return call_signature(test)
    if kind in ("expr", "raises"):
        setup = test.get("setup")
        return (setup.strip() + "\n" if setup else "") + str(test.get("expr", ""))
    if kind == "stdout":
        stdin = test.get("stdin") or ""
        return "python solution.py" + (f"  (input: {short_repr(stdin, 120)})" if stdin else "")
    return kind or "?"


class MissingFunction(Exception):
    pass


def resolve_function(module: Any, name: str) -> Any:
    fn = getattr(module, name, None)
    if fn is None:
        raise MissingFunction(f"Function `{name}` not found. Define it at the top level and spell it exactly `{name}`.")
    if not callable(fn):
        raise MissingFunction(f"`{name}` exists but is not a function (it is a {type(fn).__name__}).")
    return fn


def evaluate_target(module: Any, test: dict[str, Any]) -> Any:
    """Runs the code under test for call/expr/raises kinds and returns its value."""
    if test.get("function"):
        fn = resolve_function(module, test["function"])
        args = copy.deepcopy(test.get("args", []))
        kwargs = copy.deepcopy(test.get("kwargs") or {})
        return fn(*args, **kwargs)
    namespace = module.__dict__
    setup = test.get("setup")
    if setup:
        exec(compile(setup, "<test setup>", "exec"), namespace)  # noqa: S102 - trusted built-in content
    return eval(compile(test["expr"], "<test>", "eval"), namespace)  # noqa: S307 - trusted built-in content


def exception_matches(exc: BaseException, expected_name: str) -> bool:
    return any(cls.__name__ == expected_name for cls in type(exc).__mro__)


# --------------------------------------------------------------------------- tests


def run_single_test(test: dict[str, Any], solution_path: str, output_limit: int) -> dict[str, Any]:
    kind = test.get("kind")
    writer = CappedWriter(output_limit)
    result: dict[str, Any] = {"id": test.get("id"), "status": "failed", "call": describe_call(test)}
    mode = test.get("compare", "text" if kind == "stdout" else "exact")
    tolerance = float(test.get("tolerance", 1e-6))
    started = time.perf_counter()
    try:
        with redirected_io(test.get("stdin") or "", writer):
            if kind == "stdout":
                forget_mission_modules(solution_path)
                try:
                    runpy.run_path(solution_path, run_name="__main__")
                except SystemExit as exc:
                    if exc.code not in (None, 0):
                        raise
                actual_text = writer.getvalue()
                expected_text = str(test.get("expected", ""))
                result["actual"] = actual_text
                result["expected"] = expected_text
                ok = normalize_text(actual_text) == normalize_text(expected_text)
                result["status"] = "passed" if ok else "failed"
                if not ok:
                    result["message"] = "Printed output differs from the expected output."
            elif kind in ("call", "expr"):
                module = load_solution(solution_path)
                value = evaluate_target(module, test)
                expected = test.get("expected")
                result["actual"] = short_repr(value)
                result["expected"] = short_repr(expected)
                ok = values_match(value, expected, mode, tolerance)
                result["status"] = "passed" if ok else "failed"
                if not ok:
                    result["message"] = "Returned value differs from the expected value."
            elif kind == "raises":
                module = load_solution(solution_path)
                expected_exc = str(test.get("exception", "Exception"))
                result["expected"] = f"raises {expected_exc}"
                try:
                    value = evaluate_target(module, test)
                except MissingFunction:
                    raise
                except Exception as exc:  # noqa: BLE001 - we inspect it
                    result["actual"] = f"raised {type(exc).__name__}: {short_repr(str(exc), 200)}"
                    if exception_matches(exc, expected_exc):
                        result["status"] = "passed"
                    else:
                        result["message"] = f"Expected {expected_exc}, but {type(exc).__name__} was raised."
                else:
                    result["actual"] = f"returned {short_repr(value, 200)}"
                    result["message"] = f"Expected {expected_exc} to be raised, but nothing was raised."
            else:
                result["status"] = "error"
                result["message"] = f"Unknown test kind {kind!r}."
    except MissingFunction as exc:
        result["status"] = "failed"
        result["message"] = str(exc)
    except OutputLimitExceeded as exc:
        result["status"] = "error"
        result["message"] = str(exc)
    except SystemExit as exc:
        result["status"] = "error"
        result["message"] = f"The program called exit({exc.code!r}) during the test."
    except Exception as exc:  # noqa: BLE001 - report learner errors
        result["status"] = "error"
        result["error"] = describe_exception(exc, solution_path)
        result["message"] = f"{result['error']['type']}: {result['error']['message']}"
    duration_ms = (time.perf_counter() - started) * 1000
    result["durationMs"] = round(duration_ms, 2)
    max_ms = test.get("maxMs")
    if max_ms is not None and result["status"] == "passed" and duration_ms > float(max_ms):
        result["status"] = "failed"
        result["slow"] = True
        result["message"] = f"Correct, but too slow: {duration_ms:.0f} ms (limit {float(max_ms):.0f} ms)."
    printed = writer.getvalue()
    if kind != "stdout" and printed:
        result["stdout"] = printed
    if writer.truncated:
        result["outputTruncated"] = True
    return result


def run_test_guarded(test: dict[str, Any], solution_path: str, output_limit: int) -> dict[str, Any]:
    limit_ms = float(test.get("timeoutMs") or 0) or max(DEFAULT_TEST_TIMEOUT_MS, float(test.get("maxMs") or 0) * 3)
    watchdog = Watchdog(limit_ms / 1000)
    try:
        watchdog.start()
        try:
            outcome = run_single_test(test, solution_path, output_limit)
        finally:
            watchdog.cancel()
    except KeyboardInterrupt:
        if not watchdog.fired:
            raise
        return {
            "id": test.get("id"),
            "status": "timeout",
            "call": describe_call(test),
            "durationMs": limit_ms,
            "message": f"Stopped after {limit_ms / 1000:.1f} s — possible endless loop or very slow algorithm.",
        }
    absorb_stray_interrupt(watchdog)
    return outcome


# --------------------------------------------------------------------------- quality rules


def _calls(tree: ast.AST, name: str) -> list[ast.Call]:
    found = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            func = node.func
            if (isinstance(func, ast.Name) and func.id == name) or (isinstance(func, ast.Attribute) and func.attr == name):
                found.append(node)
    return found


def _significant_lines(source_lines: list[str], start: int, end: int) -> int:
    count = 0
    for line in source_lines[start - 1 : end]:
        stripped = line.strip()
        if stripped and not stripped.startswith("#"):
            count += 1
    return count


BLOCK_NODES = tuple(
    getattr(ast, name)
    for name in ("For", "AsyncFor", "While", "If", "With", "AsyncWith", "Try", "TryStar", "Match")
    if hasattr(ast, name)
)


def _max_nesting(nodes: list[ast.stmt], depth: int = 0) -> tuple[int, int | None]:
    best, best_line = depth, None
    for node in nodes:
        child_depth = depth + 1 if isinstance(node, BLOCK_NODES) else depth
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            child_depth = 0
        bodies: list[list[ast.stmt]] = []
        for field in ("body", "orelse", "finalbody"):
            value = getattr(node, field, None)
            if isinstance(value, list) and value and isinstance(value[0], ast.stmt):
                bodies.append(value)
        for handler in getattr(node, "handlers", []) or []:
            bodies.append(handler.body)
        for case in getattr(node, "cases", []) or []:
            bodies.append(case.body)
        if child_depth > best:
            best, best_line = child_depth, getattr(node, "lineno", None)
        for body in bodies:
            sub, sub_line = _max_nesting(body, child_depth)
            if sub > best:
                best, best_line = sub, sub_line
    return best, best_line


def check_rule(tree: ast.Module, source_lines: list[str], rule: dict[str, Any]) -> dict[str, Any]:
    kind = rule.get("rule")
    custom = rule.get("message")
    passed, line, message = True, None, ""
    if kind in ("forbid-node", "require-node"):
        node_name = str(rule.get("node"))
        cls = getattr(ast, node_name, None)
        found = [n for n in ast.walk(tree) if cls is not None and isinstance(n, cls)]
        if kind == "forbid-node":
            passed = not found
            line = getattr(found[0], "lineno", None) if found else None
            message = f"`{node_name}` is not allowed here."
        else:
            passed = bool(found)
            message = f"Expected your solution to use `{node_name}`."
    elif kind in ("forbid-call", "require-call"):
        name = str(rule.get("name"))
        found = _calls(tree, name)
        if kind == "forbid-call":
            passed = not found
            line = found[0].lineno if found else None
            message = f"Calling `{name}()` is not allowed here."
        else:
            passed = bool(found)
            message = f"Expected your solution to call `{name}()`."
    elif kind == "require-function":
        name = str(rule.get("name"))
        passed = any(isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name == name for n in tree.body)
        message = f"Expected a top-level function `{name}`."
    elif kind == "max-function-lines":
        limit = int(rule.get("max", 20))
        target = rule.get("function")
        for node in ast.walk(tree):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and (target is None or node.name == target):
                size = _significant_lines(source_lines, node.lineno, getattr(node, "end_lineno", node.lineno))
                if size > limit:
                    passed, line = False, node.lineno
                    message = f"`{node.name}` has {size} lines of code (limit {limit}). Extract helpers or simplify."
                    break
        if passed:
            message = f"Functions stay within {limit} lines."
    elif kind == "max-nesting":
        limit = int(rule.get("max", 3))
        depth, deepest = _max_nesting(tree.body)
        passed = depth <= limit
        line = deepest if not passed else None
        message = f"Nesting depth is {depth} (limit {limit}). Flatten with early returns or helper functions."
    elif kind == "no-bare-except":
        bare = [n for n in ast.walk(tree) if isinstance(n, ast.ExceptHandler) and n.type is None]
        passed = not bare
        line = bare[0].lineno if bare else None
        message = "Bare `except:` catches everything (even Ctrl+C). Name the exception type."
    else:
        passed, message = False, f"Unknown quality rule {kind!r}."
    return {"rule": kind, "passed": passed, "line": line, "message": custom or message}


# --------------------------------------------------------------------------- limits


def apply_resource_limits(limits: dict[str, Any]) -> None:
    try:
        import resource  # POSIX only
    except ImportError:
        return

    def lower(res_name: str, value: int) -> None:
        res = getattr(resource, res_name, None)
        if res is None:
            return
        try:
            soft, hard = resource.getrlimit(res)
            new_value = value if hard == resource.RLIM_INFINITY else min(value, hard)
            resource.setrlimit(res, (new_value, hard))
        except (ValueError, OSError):
            pass

    lower("RLIMIT_AS", int(limits.get("memoryMb", 1024)) * 1024 * 1024)
    lower("RLIMIT_CPU", int(limits.get("cpuSeconds", 15)))
    lower("RLIMIT_FSIZE", 16 * 1024 * 1024)
    lower("RLIMIT_NPROC", int(limits.get("processes", 256)))


# --------------------------------------------------------------------------- mutation testing
#
# Test-writing missions: the learner's file contains test functions (`def test_...():` with `assert`).
# They run once against the correct implementation ("reference") and once against every mutant
# (a deliberately broken copy). A good suite passes on the reference and fails on every mutant.
# The module under test is injected into sys.modules under its real name, so the learner's
# `from cargo_limits import clamp_load` gets whichever version is being checked.


def load_subject(path: str, module_name: str) -> Any:
    sys.modules.pop(module_name, None)
    spec = importlib.util.spec_from_file_location(module_name, path)
    if spec is None or spec.loader is None:
        raise ImportError(f"cannot load {path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[module_name] = module
    spec.loader.exec_module(module)
    return module


def collect_test_functions(module: Any) -> list[tuple[str, Any]]:
    """Functions named test* that are defined in the learner's own file, in definition order."""
    return [
        (name, value)
        for name, value in vars(module).items()
        if name.startswith("test") and callable(value) and getattr(value, "__module__", None) == MODULE_NAME
    ]


def run_learner_test(name: str, fn: Any, tests_path: str, output_limit: int) -> dict[str, Any]:
    writer = CappedWriter(output_limit)
    watchdog = Watchdog(DEFAULT_TEST_TIMEOUT_MS / 1000)
    started = time.perf_counter()
    outcome: dict[str, Any] = {"name": name, "status": "passed"}
    try:
        watchdog.start()
        try:
            with redirected_io("", writer):
                fn()
        finally:
            watchdog.cancel()
    except KeyboardInterrupt:
        if not watchdog.fired:
            raise
        outcome = {"name": name, "status": "timeout", "message": f"`{name}` did not finish within {DEFAULT_TEST_TIMEOUT_MS / 1000:.1f} s."}
    except AssertionError as exc:
        outcome = {"name": name, "status": "failed", "error": describe_exception(exc, tests_path)}
    except OutputLimitExceeded as exc:
        outcome = {"name": name, "status": "error", "message": str(exc)}
    except SystemExit as exc:
        outcome = {"name": name, "status": "error", "message": f"`{name}` called exit({exc.code!r})."}
    except Exception as exc:  # noqa: BLE001 - report learner errors
        outcome = {"name": name, "status": "error", "error": describe_exception(exc, tests_path)}
    absorb_stray_interrupt(watchdog)
    outcome["durationMs"] = round((time.perf_counter() - started) * 1000, 2)
    return outcome


def failure_text(outcome: dict[str, Any]) -> str:
    error = outcome.get("error")
    if error:
        detail = error.get("message") or ""
        return f"{error.get('type')}{': ' + detail if detail else ''}"
    return str(outcome.get("message") or outcome.get("status"))


def run_subject(subject: dict[str, Any], tests_path: str, module_name: str, output_limit: int) -> tuple[dict[str, Any], list[str]]:
    started = time.perf_counter()
    entry: dict[str, Any] = {"id": subject.get("id"), "status": "failed"}
    reference = subject.get("id") == "reference"
    writer = CappedWriter(output_limit)
    try:
        with redirected_io("", writer):
            load_subject(subject["path"], module_name)
            module = load_solution(tests_path)
    except Exception as exc:  # noqa: BLE001 - the learner's file failed while loading
        entry["status"] = "error"
        entry["error"] = describe_exception(exc, tests_path)
        entry["message"] = f"Your test file crashed while loading: {entry['error']['type']}: {entry['error']['message']}"
        entry["durationMs"] = round((time.perf_counter() - started) * 1000, 2)
        return entry, []
    tests = collect_test_functions(module)
    names = [name for name, _ in tests]
    outcomes = [run_learner_test(name, fn, tests_path, output_limit) for name, fn in tests]
    failing = [o for o in outcomes if o["status"] != "passed"]
    if reference:
        if not tests:
            entry["message"] = "No test functions found. Define functions whose names start with `test_`."
        elif failing:
            first = failing[0]
            entry["message"] = f"`{first['name']}` fails on the CORRECT implementation, so the test itself is wrong — {failure_text(first)}"
            if first.get("error"):
                entry["error"] = first["error"]
        else:
            entry["status"] = "passed"
            entry["message"] = f"All {len(tests)} test(s) pass on the correct implementation."
    elif failing:
        entry["status"] = "passed"
        entry["message"] = f"Caught by `{failing[0]['name']}`."
    else:
        entry["message"] = "Survived — every test still passes on this broken version."
    entry["durationMs"] = round((time.perf_counter() - started) * 1000, 2)
    return entry, names


def run_mutation_mode(spec: dict[str, Any], result: dict[str, Any], out_path: str) -> None:
    tests_path = spec["solution"]
    output_limit = int(spec.get("limits", {}).get("outputChars", 20_000))
    module_name = str(spec["module"])
    with open(tests_path, encoding="utf-8") as handle:
        source = handle.read()
    tree, syntax = check_syntax(source, tests_path)
    if syntax is not None:
        result["status"] = "syntax-error"
        result["syntax"] = syntax
        return
    assert tree is not None
    source_lines = source.splitlines()
    result["quality"] = [check_rule(tree, source_lines, rule) for rule in spec.get("quality", [])]
    result["bonus"] = [
        {"id": bonus.get("id"), **check_rule(tree, source_lines, bonus.get("rule", {}))} for bonus in spec.get("bonus", [])
    ]
    write_result(out_path, result)
    for subject in spec.get("subjects", []):
        result["currentTest"] = subject.get("id")
        write_result(out_path, result)
        entry, names = run_subject(subject, tests_path, module_name, output_limit)
        if subject.get("id") == "reference":
            result["testFunctions"] = names
        result["tests"].append(entry)
        result["currentTest"] = None
        write_result(out_path, result)
    sys.modules.pop(module_name, None)


# --------------------------------------------------------------------------- main


def write_result(out_path: str, result: dict[str, Any]) -> None:
    """Atomic write (temp file + replace). On Windows a virus scanner or sync client can hold a fresh file
    for a moment and the replace fails with PermissionError — retry briefly, then write directly."""
    tmp_path = out_path + ".tmp"
    text = json.dumps(result, ensure_ascii=False)
    with open(tmp_path, "w", encoding="utf-8") as handle:
        handle.write(text)
    for attempt in range(8):
        try:
            os.replace(tmp_path, out_path)
            return
        except PermissionError:
            time.sleep(0.015 * (attempt + 1))
    with open(out_path, "w", encoding="utf-8") as handle:
        handle.write(text)
    try:
        os.remove(tmp_path)
    except OSError:
        pass


def check_syntax(source: str, solution_path: str) -> tuple[ast.Module | None, dict[str, Any] | None]:
    try:
        tree = ast.parse(source, filename=solution_path)
        compile(tree, solution_path, "exec")
        return tree, None
    except SyntaxError as exc:
        return None, {
            "type": type(exc).__name__,
            "message": exc.msg,
            "line": exc.lineno,
            "column": exc.offset,
            "text": (exc.text or "").rstrip("\n"),
        }


def run_tests_mode(spec: dict[str, Any], result: dict[str, Any], out_path: str) -> None:
    solution_path = spec["solution"]
    output_limit = int(spec.get("limits", {}).get("outputChars", 20_000))
    with open(solution_path, encoding="utf-8") as handle:
        source = handle.read()
    tree, syntax = check_syntax(source, solution_path)
    if syntax is not None:
        result["status"] = "syntax-error"
        result["syntax"] = syntax
        return
    assert tree is not None
    source_lines = source.splitlines()
    result["quality"] = [check_rule(tree, source_lines, rule) for rule in spec.get("quality", [])]
    result["bonus"] = [
        {"id": bonus.get("id"), **check_rule(tree, source_lines, bonus.get("rule", {}))} for bonus in spec.get("bonus", [])
    ]
    write_result(out_path, result)
    for test in spec.get("tests", []):
        result["currentTest"] = test.get("id")
        write_result(out_path, result)
        result["tests"].append(run_test_guarded(test, solution_path, output_limit))
        result["currentTest"] = None
        write_result(out_path, result)


def run_program_mode(spec: dict[str, Any], result: dict[str, Any]) -> None:
    solution_path = spec["solution"]
    limits = spec.get("limits", {})
    output_limit = int(limits.get("outputChars", 20_000))
    with open(solution_path, encoding="utf-8") as handle:
        source = handle.read()
    _, syntax = check_syntax(source, solution_path)
    if syntax is not None:
        result["status"] = "syntax-error"
        result["syntax"] = syntax
        return
    writer = CappedWriter(output_limit)
    run: dict[str, Any] = {"error": None}
    seconds = max(1.0, float(limits.get("wallSeconds", 8)) - 1.0)
    watchdog = Watchdog(seconds)
    started = time.perf_counter()
    try:
        watchdog.start()
        try:
            with redirected_io(spec.get("stdin") or "", writer):
                try:
                    runpy.run_path(solution_path, run_name="__main__")
                except SystemExit as exc:
                    if exc.code not in (None, 0):
                        run["exitCode"] = exc.code
                except OutputLimitExceeded as exc:
                    run["error"] = {"type": "OutputLimitExceeded", "message": str(exc), "line": None, "traceback": str(exc)}
                except Exception as exc:  # noqa: BLE001
                    run["error"] = describe_exception(exc, solution_path)
        finally:
            watchdog.cancel()
    except KeyboardInterrupt:
        if not watchdog.fired:
            raise
        run["timedOut"] = True
        run["error"] = {
            "type": "Timeout",
            "message": f"Stopped after {seconds:.0f} s — possible endless loop.",
            "line": None,
            "traceback": f"Stopped after {seconds:.0f} s — possible endless loop.",
        }
    absorb_stray_interrupt(watchdog)
    run["durationMs"] = round((time.perf_counter() - started) * 1000, 2)
    run["stdout"] = writer.getvalue()
    run["outputTruncated"] = writer.truncated
    result["run"] = run


def parse_args(argv: list[str]) -> tuple[str, str]:
    spec_path = out_path = None
    i = 0
    while i < len(argv):
        if argv[i] == "--spec" and i + 1 < len(argv):
            spec_path = argv[i + 1]
            i += 2
        elif argv[i] == "--out" and i + 1 < len(argv):
            out_path = argv[i + 1]
            i += 2
        else:
            i += 1
    if not spec_path or not out_path:
        print("usage: ascend_harness.py --spec SPEC.json --out RESULT.json", file=sys.stderr)
        raise SystemExit(2)
    return spec_path, out_path


def main(argv: list[str]) -> int:
    spec_path, out_path = parse_args(argv)
    result: dict[str, Any] = {
        "version": HARNESS_VERSION,
        "python": ".".join(str(p) for p in sys.version_info[:3]),
        "status": "ok",
        "complete": False,
        "tests": [],
        "quality": [],
        "bonus": [],
        "currentTest": None,
    }
    try:
        with open(spec_path, encoding="utf-8") as handle:
            spec = json.load(handle)
        apply_resource_limits(spec.get("limits", {}))
        solution_dir = os.path.dirname(os.path.abspath(spec["solution"]))
        if solution_dir not in sys.path:
            sys.path.insert(0, solution_dir)
        builtins.__dict__.setdefault("__ascend__", True)
        if spec.get("mode") == "run":
            run_program_mode(spec, result)
        elif spec.get("mode") == "mutation":
            run_mutation_mode(spec, result, out_path)
        else:
            run_tests_mode(spec, result, out_path)
    except KeyboardInterrupt:
        result["status"] = "harness-error"
        result["harnessError"] = "Interrupted."
    except Exception:  # noqa: BLE001
        result["status"] = "harness-error"
        result["harnessError"] = traceback.format_exc(limit=5)
    result["complete"] = True
    result["currentTest"] = None
    write_result(out_path, result)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

"""
AI SDET test setup. Do not edit: AI SDET refuses tests that bring their own.

The same file runs in the client folder and in AI SDET's CI. It does nothing special on a
local run. In CI (`--alluredir` and an evidence option such as `--video on`) it puts the
evidence of every test on its Allure TestOps result:

- the video, the trace and the screenshots that pytest-playwright records;
- every Playwright action (goto, click, fill, ...) as a step, with a screenshot after it;
- one TestOps folder per ticket, named after the folder `tests/<TICKET>/`.
"""

import os
import re
import threading
from collections.abc import Callable
from functools import wraps
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import allure
import pytest
from dotenv import find_dotenv
from dotenv import load_dotenv
from playwright.sync_api import Error as PlaywrightError
from playwright.sync_api import Locator
from playwright.sync_api import Page

load_dotenv(find_dotenv(usecwd=True))

# What pytest-playwright writes into the output folder, and how Allure should show it.
EVIDENCE_FILES = {
    ".webm": ("video", "video/webm"),
    ".zip": ("trace", "application/zip"),
    ".png": ("screenshot", "image/png"),
}
# The actions that become a step. Their values (what is typed, which option is picked) are
# never written into the step name: they may be passwords.
PAGE_ACTIONS = (
    "goto",
    "reload",
    "go_back",
    "go_forward",
    "click",
    "dblclick",
    "fill",
    "type",
    "press",
    "check",
    "uncheck",
    "set_checked",
    "select_option",
    "hover",
    "tap",
    "focus",
    "drag_and_drop",
    "set_input_files",
    "dispatch_event",
)
LOCATOR_ACTIONS = (
    "click",
    "dblclick",
    "fill",
    "clear",
    "press",
    "press_sequentially",
    "check",
    "uncheck",
    "set_checked",
    "select_option",
    "hover",
    "tap",
    "focus",
    "blur",
    "drag_to",
    "set_input_files",
    "dispatch_event",
    "scroll_into_view_if_needed",
)
# Actions whose first argument is a selector or a URL, not typed text.
TARGET_FIRST = frozenset(
    {"click", "dblclick", "fill", "type", "press", "check", "uncheck", "set_checked"}
    | {"select_option", "hover", "tap", "focus", "dispatch_event", "set_input_files"}
)
MAX_NAME = 120
_ROLE = re.compile(r'internal:role=(\w+)\[name="(.*?)"[is]?\]')
_LABEL = re.compile(r'internal:label="(.*?)"[is]?')

_known_files = pytest.StashKey[frozenset[Path]]()
_inside_action = threading.local()


@pytest.fixture(scope="session")
def base_url() -> str | None:
    """The app under test, from `BASE_URL` in `.env` or the environment."""
    return os.environ.get("BASE_URL")


@pytest.fixture(autouse=True)
def _one_suite_per_ticket(request: pytest.FixtureRequest) -> None:
    """Show all the tests of a ticket in one TestOps folder, not one per file."""
    ticket = _ticket_of(request.node)
    if ticket:
        # Both levels, or the default of one of them (the folder, the file) splits the ticket.
        allure.dynamic.parent_suite(ticket)
        allure.dynamic.suite(ticket)


def pytest_configure(config: pytest.Config) -> None:
    """In an evidence run, turn every Playwright action into a step."""
    if _evidence_on(config):
        screenshots = config.getoption("--screenshot") == "on"
        _wrap_actions(Page, PAGE_ACTIONS, screenshots=screenshots)
        _wrap_actions(Locator, LOCATOR_ACTIONS, screenshots=screenshots)


@pytest.hookimpl(tryfirst=True)
def pytest_runtest_setup(item: pytest.Item) -> None:
    """Remember the files there are, to tell this test's evidence from earlier tests'."""
    item.stash[_known_files] = _files_written(item.config)


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item: pytest.Item, call: pytest.CallInfo) -> object:
    """After the test and its fixtures are torn down, the video and trace exist: attach them."""
    outcome = yield
    if call.when == "teardown" and _evidence_on(item.config):
        _attach_evidence(item)
    return outcome


def _evidence_on(config: pytest.Config) -> bool:
    options = (config.getoption("--video"), config.getoption("--tracing"))
    shots = config.getoption("--screenshot")
    return bool(config.getoption("--alluredir")) and any(
        value != "off" for value in (*options, shots)
    )


def _ticket_of(item: pytest.Item) -> str | None:
    """`MIAMIBIKES-293` for a test in `tests/MIAMIBIKES-293/`."""
    try:
        parts = item.path.relative_to(item.config.rootpath).parts
    except ValueError:
        return None
    return parts[1] if len(parts) > 2 and parts[0] == "tests" else None  # noqa: PLR2004


def _files_written(config: pytest.Config) -> frozenset[Path]:
    """Every file in pytest-playwright's output folder."""
    output = Path(config.getoption("--output"))
    return frozenset(path for path in output.rglob("*") if path.is_file())


def _attach_evidence(item: pytest.Item) -> None:
    """Attach what pytest-playwright wrote for this test: the files that were not there before."""
    known = item.stash[_known_files]
    new = sorted(_files_written(item.config) - known)
    files = [(path, EVIDENCE_FILES[path.suffix]) for path in new if path.suffix in EVIDENCE_FILES]
    counts = {
        kind: sum(1 for _, (k, _) in files if k == kind) for kind, _ in EVIDENCE_FILES.values()
    }
    seen: dict[str, int] = {}
    for path, (kind, media_type) in files:
        seen[kind] = seen.get(kind, 0) + 1
        name = kind if counts[kind] == 1 else f"{kind} {seen[kind]}"
        allure.attach.file(path, name=name, attachment_type=media_type, extension=path.suffix[1:])


def _wrap_actions(owner: type, names: tuple[str, ...], *, screenshots: bool) -> None:
    for name in names:
        method = getattr(owner, name, None)
        if method is not None:
            setattr(owner, name, _as_step(method, name, screenshots=screenshots))


def _as_step(method: Callable[..., Any], name: str, *, screenshots: bool) -> Callable[..., Any]:
    """`method` as an Allure step with a screenshot after it, even when it fails."""

    @wraps(method)
    def step(self: object, *args: Any, **kwargs: Any) -> Any:
        if getattr(_inside_action, "active", False):
            return method(self, *args, **kwargs)
        _inside_action.active = True
        try:
            with allure.step(_describe(self, name, args)):
                try:
                    return method(self, *args, **kwargs)
                finally:
                    if screenshots:
                        _screenshot(self)
        finally:
            _inside_action.active = False

    return step


def _describe(target: object, action: str, args: tuple) -> str:
    """`click button "Sign In"`: the action and what it acts on, never a typed value."""
    if action == "goto" and args and isinstance(args[0], str):
        url = urlsplit(args[0])
        return f"goto {url.path or url.netloc or args[0]}"[:MAX_NAME]
    if isinstance(target, Locator):
        return f"{action} {_selector_of(target)}"[:MAX_NAME]
    if action in TARGET_FIRST and args and isinstance(args[0], str):
        return f"{action} {args[0]}"[:MAX_NAME]
    return action


def _selector_of(locator: Locator) -> str:
    text = repr(locator)
    start = text.find("selector='")
    return _readable(text[start + len("selector='") : -2]) if start >= 0 else "locator"


def _readable(selector: str) -> str:
    """`button "Sign In"` for what Playwright writes as `internal:role=button[name="Sign In"i]`."""
    if role := _ROLE.fullmatch(selector):
        return f'{role[1]} "{role[2]}"'
    if label := _LABEL.fullmatch(selector):
        return f'label "{label[1]}"'
    return selector


def _screenshot(target: object) -> None:
    """Attach the page as it is now. A page that is already closed has nothing to show."""
    page = target if isinstance(target, Page) else getattr(target, "page", None)
    try:
        if page is not None:
            allure.attach(
                page.screenshot(), name="screenshot", attachment_type=allure.attachment_type.PNG
            )
    except PlaywrightError:
        return

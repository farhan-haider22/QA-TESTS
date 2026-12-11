import os
import re

from playwright.sync_api import Locator
from playwright.sync_api import Page
from playwright.sync_api import expect

SET_VALUE = (
    "(el, value) => {"
    " Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);"
    " el.dispatchEvent(new Event('input', {bubbles: true}));"
    "}"
)


def username(page: Page) -> Locator:
    return page.get_by_label("Username")


def password(page: Page) -> Locator:
    return page.get_by_label("Password")


def sign_in_button(page: Page) -> Locator:
    return page.get_by_role("button", name="Sign In")


def sidebar(page: Page) -> Locator:
    return page.locator("[data-sidebar=sidebar]")


def user_menu_button(page: Page) -> Locator:
    return page.get_by_role("button", name="Hi,")


def sign_out_button(page: Page) -> Locator:
    return page.get_by_role("button", name="Sign out")


def sign_in(page: Page) -> None:
    """Sign in with the test account; values are set without typing so they stay out of reports."""
    page.goto("/")
    username(page).evaluate(SET_VALUE, os.environ["TEST_USER_EMAIL"])
    password(page).evaluate(SET_VALUE, os.environ["TEST_USER_PASSWORD"])
    sign_in_button(page).click()
    expect(page).to_have_url(re.compile(r"/admin"), timeout=30_000)
    expect(sidebar(page)).to_be_visible(timeout=30_000)


def open_user_menu(page: Page) -> None:
    user_menu_button(page).click()
    expect(sign_out_button(page)).to_be_visible()

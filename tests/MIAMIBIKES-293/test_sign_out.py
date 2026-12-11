from collections.abc import Callable

import allure
from login_helpers import open_user_menu
from login_helpers import password
from login_helpers import sidebar
from login_helpers import sign_in
from login_helpers import sign_in_button
from login_helpers import sign_out_button
from login_helpers import username
from playwright.sync_api import BrowserContext
from playwright.sync_api import Page
from playwright.sync_api import expect


def sign_out(page: Page) -> None:
    open_user_menu(page)
    sign_out_button(page).click()


def expect_sign_in_form(page: Page) -> None:
    expect(username(page)).to_be_visible()
    expect(password(page)).to_be_visible()
    expect(sign_in_button(page)).to_be_visible()
    expect(sidebar(page)).to_have_count(0)


@allure.id("368")
@allure.title("TC-05 User menu offers Sign out and signing out leaves the admin area")
def test_user_menu_sign_out(page: Page) -> None:
    sign_in(page)
    sign_out(page)
    expect(sidebar(page)).to_have_count(0)


@allure.id("369")
@allure.title("TC-06 After sign-out the sign-in page with Username and Password is shown again")
def test_sign_in_form_after_sign_out(page: Page) -> None:
    sign_in(page)
    sign_out(page)
    expect_sign_in_form(page)


@allure.id("370")
@allure.title("TC-07 After sign-out the admin area cannot be reached by browser Back or direct URL")
def test_admin_unreachable_after_sign_out(page: Page) -> None:
    sign_in(page)
    sign_out(page)
    expect_sign_in_form(page)
    page.go_back()
    expect_sign_in_form(page)
    page.goto("/admin")
    expect_sign_in_form(page)


@allure.id("371")
@allure.title("TC-08 Reload keeps the user signed in; a fresh browser must sign in")
def test_reload_keeps_session_fresh_context_does_not(
    page: Page, new_context: Callable[..., BrowserContext]
) -> None:
    sign_in(page)
    page.reload()
    expect(sidebar(page)).to_be_visible()
    fresh = new_context().new_page()
    fresh.goto("/admin")
    expect_sign_in_form(fresh)


@allure.id("372")
@allure.title("TC-09 Sign-out ends the session on the server")
def test_sign_out_ends_server_session(page: Page) -> None:
    sign_in(page)
    open_user_menu(page)
    with page.expect_response("**/user/v2/logout/") as response_info:
        sign_out_button(page).click()
    response = response_info.value
    assert "authorization" in response.request.all_headers()
    assert response.status < 400

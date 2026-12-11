import re

import allure
from login_helpers import password
from login_helpers import sidebar
from login_helpers import sign_in
from login_helpers import sign_in_button
from login_helpers import username
from playwright.sync_api import Page
from playwright.sync_api import expect


@allure.id("364")
@allure.title("TC-01 Sign-in page shows Username, Password and Sign In")
def test_sign_in_page_fields(page: Page) -> None:
    page.goto("/")
    expect(username(page)).to_be_visible()
    expect(password(page)).to_be_visible()
    expect(sign_in_button(page)).to_be_visible()


@allure.id("365")
@allure.title("TC-02 Site Owner signs in and lands in /admin with sidebar navigation")
def test_sign_in_lands_in_admin(page: Page) -> None:
    sign_in(page)
    expect(page).to_have_url(re.compile(r"/admin"))
    expect(sign_in_button(page)).to_have_count(0)
    for name in ("Dashboard", "Manage Companies", "User Management", "Disputes"):
        expect(sidebar(page).get_by_role("link", name=name)).to_be_visible()

import allure
from login_helpers import open_user_menu
from login_helpers import sign_in
from playwright.sync_api import Page
from playwright.sync_api import expect


@allure.id("366")
@allure.title("TC-03 Signed-in account is the Site Owner (Super Admin)")
def test_account_is_site_owner(page: Page) -> None:
    sign_in(page)
    open_user_menu(page)
    expect(page.locator("header").get_by_text("Site Owner").first).to_be_visible()


@allure.id("367")
@allure.title("TC-04 No error is shown after sign-in and no section is stuck loading")
def test_no_error_after_sign_in(page: Page) -> None:
    sign_in(page)
    page.wait_for_load_state("networkidle")
    expect(page.locator("[data-type=error]")).to_have_count(0)
    expect(page.get_by_text("Login failed")).to_have_count(0)
    expect(page.get_by_role("status")).to_have_count(0)

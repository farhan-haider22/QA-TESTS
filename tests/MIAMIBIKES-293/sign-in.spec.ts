import { expectNoErrorMessages, expectSignedOut } from "./assertions";
import { expect, SITE_OWNER, test } from "./fixtures";

test.describe("MIAMIBIKES-293 sign in", () => {
  test("TC-01 Sign-in page shows Username, Password and Sign In @allure.id=265", async ({
    page,
    loginPage,
  }) => {
    await expect(page).toHaveURL(/\/login/);
    await loginPage.expectShown();
    await expect(loginPage.password).toHaveAttribute("type", "password");
    await expect(loginPage.signInButton).toBeEnabled();
  });

  test("TC-02 Site Owner signs in and lands in /admin with sidebar navigation @allure.id=266", async ({
    page,
    loginPage,
    adminPage,
  }) => {
    // The sign-in form can also be served at /admin, so the URL alone proves nothing.
    await expect(page).toHaveURL(/\/admin$/);
    await expect(loginPage.signInButton).toBeHidden();
    await expect(adminPage.sidebar).toBeVisible();
    for (const name of ["Dashboard", "Manage Companies", "User Management"]) {
      await expect(adminPage.sidebarLink(name)).toBeVisible();
    }
  });

  test("TC-03 Signed-in account is the Site Owner (Super Admin) @allure.id=267", async ({
    account,
    adminPage,
  }) => {
    expect(account).toEqual(SITE_OWNER);
    await expect(
      adminPage.sidebarRoleLabel(SITE_OWNER.roleLabel),
    ).toBeVisible();

    await adminPage.openUserMenu();
    await expect(
      adminPage.userMenuRoleLabel(SITE_OWNER.roleLabel),
    ).toBeVisible();
  });

  test("TC-04 No error is shown after sign-in and no section is stuck loading @allure.id=268", async ({
    page,
    adminPage,
    failedApiResponses,
  }) => {
    await expect(adminPage.sidebar).toBeVisible();
    await page.waitForLoadState("networkidle");

    await expect(
      adminPage.loadingPlaceholders,
      "sections still loading",
    ).toHaveCount(0);
    await expectNoErrorMessages(page);
    expect(failedApiResponses, "failed data requests").toEqual([]);
  });

  test("TC-08 Reload keeps the user signed in; a fresh browser must sign in @allure.id=272", async ({
    page,
    loginPage,
    adminPage,
    freshPage,
  }) => {
    await expect(adminPage.sidebar).toBeVisible();

    await page.reload();
    await expect(adminPage.sidebar).toBeVisible();
    await expect(loginPage.signInButton).toBeHidden();

    await freshPage.goto("/admin");
    await expectSignedOut(freshPage);
  });
});

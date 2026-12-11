import { test, expect } from "@playwright/test";
import {
  expectAdminArea,
  expectNoAdminArea,
  expectSignInPage,
  signIn,
  signInForm,
  signOut,
  userMenuButton,
} from "./helpers/auth";

// Production, read-only: sign-in, viewing the landing page and sign-out only.

test("TC-01 Sign-in page shows Username, Password and Sign In @allure.id=232", async ({ page }) => {
  await page.goto("/");
  const form = signInForm(page);
  await expect(form.username).toBeVisible();
  await expect(form.username).toBeEditable();
  await expect(form.password).toBeVisible();
  await expect(form.password).toBeEditable();
  await expect(form.password).toHaveAttribute("type", "password");
  await expect(form.submit).toBeVisible();
  await expect(form.submit).toBeEnabled();
});

test("TC-02 Site Owner signs in and lands in /admin with sidebar navigation @allure.id=233", async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/admin(\/|\?|#|$)/);
  await expect(page).not.toHaveURL(/\/login/);
  await expectAdminArea(page);
  const form = signInForm(page);
  await expect(form.username).toHaveCount(0);
  await expect(form.submit).toHaveCount(0);
});

test("TC-03 Signed-in user is the Site Owner (Super Admin) @allure.id=234", async ({ page }) => {
  await signIn(page);
  const header = page.locator("header");
  const menuButton = userMenuButton(page);
  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");

  const isSuperAdmin = await header
    .getByText("Super Admin", { exact: true })
    .first()
    .isVisible();
  const isSiteOwner = await header
    .getByText("Site Owner", { exact: true })
    .first()
    .waitFor({ state: "visible", timeout: 10_000 })
    .then(() => true, () => false);

  if (!isSuperAdmin || !isSiteOwner) {
    // Wrong account: leave at once, as the ticket requires.
    await header.getByRole("button", { name: "Sign out", exact: true }).click();
    throw new Error("Blocked (wrong test account): signed-in user is not the Site Owner (Super Admin)");
  }
  await expect(header.getByText("Site Owner", { exact: true })).toBeVisible();
  await expect(header.getByText("Super Admin", { exact: true }).first()).toBeVisible();
});

test("TC-04 No error, 'Login failed' text or stuck loading after sign-in @allure.id=235", async ({ page }) => {
  await signIn(page);
  const settle = { timeout: 20_000 };

  await expect(page.getByText(/login failed/i)).toHaveCount(0, settle);
  await expect(
    page.getByRole("alert").filter({ hasText: /\S/ }),
  ).toHaveCount(0, settle);
  await expect(
    page
      .getByRole("region", { name: /Notifications/ })
      .getByRole("listitem")
      .filter({ hasText: /error|fail|invalid|incorrect|expired|denied|wrong|unable/i }),
  ).toHaveCount(0, settle);
  await expect(
    page.getByText(/something went wrong|failed to (load|fetch)|unexpected error/i),
  ).toHaveCount(0, settle);

  // Nothing is still loading once the landing page has settled.
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, settle);
  await expect(page.getByRole("progressbar")).toHaveCount(0, settle);
  await expect(page.getByText(/^\s*loading\b/i)).toHaveCount(0, settle);

  await expectAdminArea(page);
});

test("TC-05 Sign out from the user menu returns to the sign-in page @allure.id=236", async ({ page }) => {
  await signIn(page);
  await signOut(page);
  await expectSignInPage(page);
  await expectNoAdminArea(page);
});

test("TC-06 After sign-out, /admin and the browser back button do not reveal the admin area @allure.id=237", async ({ page }) => {
  await signIn(page);
  await signOut(page);
  await expectSignInPage(page);

  await page.goBack();
  await expectSignInPage(page);
  await expectNoAdminArea(page);

  await page.goto("/admin");
  await expectSignInPage(page);
  await expectNoAdminArea(page);
});

test("TC-07 Reload keeps the session; a fresh browser context is signed out @allure.id=238", async ({ page, browser, baseURL }) => {
  await signIn(page);

  await page.reload();
  await expectAdminArea(page);
  await expect(signInForm(page).username).toHaveCount(0);

  const fresh = await browser.newContext({ baseURL });
  try {
    const freshPage = await fresh.newPage();
    await freshPage.goto("/admin");
    await expectSignInPage(freshPage);
    await expectNoAdminArea(freshPage);
  } finally {
    await fresh.close();
  }
});

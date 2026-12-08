import { expect, test } from "@playwright/test";
import {
  EXPECTED_ROLE,
  expectAdminArea,
  expectSignInPage,
  signIn,
  signInButton,
  signOut,
  signOutItem,
  sidebarLink,
  submitCredentials,
  userMenuButton,
} from "./helpers/auth";

// Production, read-only: sign-in, the landing page and sign-out only.

test("TC-01 Sign-in page shows Username, Password and Sign In @allure.id=133", async ({ page }) => {
  await page.goto("/");
  await expectSignInPage(page);
  await expect(signInButton(page)).toBeEnabled();
});

test("TC-02 Site Owner signs in and lands in the /admin area with sidebar navigation @allure.id=134", async ({ page }) => {
  await submitCredentials(page);
  await expect(page).toHaveURL(/\/admin(\/|\?|$)/, { timeout: 30_000 });
  await expect(signInButton(page)).toBeHidden();
  for (const name of ["Dashboard", "Manage Companies", "User Management"]) {
    await expect(sidebarLink(page, name)).toBeVisible();
  }
});

test("TC-03 Signed-in user is the Site Owner (Super Admin) @allure.id=135", async ({ page }) => {
  await signIn(page); // throws BLOCKED (wrong test account) and signs out on any other role
  await userMenuButton(page).click();
  await expect(signOutItem(page)).toBeVisible();
  // Role is shown in the sidebar footer and in the opened user menu.
  const role = page.getByText(EXPECTED_ROLE, { exact: true });
  await expect(role).toHaveCount(2);
  await expect(role.last()).toBeVisible();
  await expect(page.getByText("Super Admin", { exact: true }).last()).toBeVisible();
});

test("TC-04 No error, error toast or 'Login failed' after sign-in and nothing stuck loading @allure.id=136", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Nothing stuck loading: wait for the landing page to settle.
  const loading = page.locator(
    '[aria-busy="true"], [role="progressbar"], [data-slot="skeleton"], [data-sidebar="menu-skeleton"]',
  );
  await expect(loading).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByText(/loading/i)).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByRole("table").first().getByRole("row").nth(1)).toBeVisible();

  // No error message, error toast or "Login failed".
  await expect(page.getByText(/login failed/i)).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  const toasts = page.getByRole("region", { name: /Notifications/ }).getByRole("listitem");
  await expect(toasts.filter({ hasText: /error|fail|invalid|wrong|expired|denied/i })).toHaveCount(0);
  await expect(page.locator('[data-sonner-toast][data-type="error"]')).toHaveCount(0);
});

test("TC-05 User menu offers Sign out and it returns to the sign-in page @allure.id=137", async ({ page }) => {
  await signIn(page);
  await userMenuButton(page).click();
  await expect(signOutItem(page)).toBeVisible();
  await signOutItem(page).click();
  await expectSignInPage(page);
});

test("TC-06 After sign-out, /admin and the browser back button lead to sign-in @allure.id=138", async ({ page }) => {
  await signIn(page);
  await signOut(page);
  await expectSignInPage(page);

  await page.goBack();
  await expectSignInPage(page);
  await expect(sidebarLink(page, "Dashboard")).toBeHidden();

  await page.goto("/admin");
  await expectSignInPage(page);
  await expect(sidebarLink(page, "Dashboard")).toBeHidden();
});

test("TC-07 Reload keeps the Site Owner signed in @allure.id=139", async ({ page }) => {
  await signIn(page);
  await page.reload();
  await expectAdminArea(page);
  await expect(signInButton(page)).toBeHidden();
  await expect(page.getByText(EXPECTED_ROLE, { exact: true }).first()).toBeVisible();
});

test("TC-08 Signed-out visitor opening /admin is sent to sign-in @allure.id=140", async ({ page }) => {
  await page.goto("/admin");
  await expectSignInPage(page);
  await expect(sidebarLink(page, "Dashboard")).toBeHidden();
});

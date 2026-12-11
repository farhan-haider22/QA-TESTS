import { expect, test } from "@playwright/test";
import {
  expectSignedOut, greeting, loginForm, sidebarLink, signIn, signOut, signOutButton, siteOwnerLabel, userMenu,
} from "./helpers/auth";

// The landing page shows live platform data, which the ticket says to keep local.
test.use({ trace: "off", screenshot: "off" });

test("TC-01 Sign-in page shows Username, Password and Sign In @allure.id=344", async ({ page }) => {
  await page.goto("/login");
  const form = loginForm(page);
  await expect(form.username).toBeVisible();
  await expect(form.password).toBeVisible();
  await expect(form.password).toHaveAttribute("type", "password");
  await expect(form.submit).toBeVisible();
});

test("TC-02 Site Owner signs in and lands in /admin with the sidebar @allure.id=345", async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/admin\/?$/);
  await expect(loginForm(page).username).toHaveCount(0);
  await expect(greeting(page)).toBeVisible();
  for (const name of ["Dashboard", "Manage Companies", "User Management"])
    await expect(sidebarLink(page, name)).toBeVisible();
});

test("TC-03 Signed-in user is the Site Owner (Super Admin) @allure.id=346", async ({ page }) => {
  await signIn(page);
  await expect(siteOwnerLabel(page)).toHaveCount(1); // sidebar
  await userMenu(page).click();
  await expect(signOutButton(page)).toBeVisible();
  await expect(siteOwnerLabel(page)).toHaveCount(2); // sidebar and user menu
  await expect(siteOwnerLabel(page).last()).toBeVisible();
  await expect(page.getByText("Super Admin", { exact: true }).last()).toBeVisible();
});

test("TC-04 No error and nothing stuck loading after signing in @allure.id=347", async ({ page }) => {
  await signIn(page);
  // "Welcome back!" is the app's success toast; any other toast fails the test.
  const otherToasts = page
    .getByRole("region", { name: /Notifications/ })
    .getByRole("listitem")
    .filter({ hasNotText: "Welcome back!" });
  const alertsWithText = page.getByRole("alert").filter({ hasText: /\S/ });
  const expectNoErrors = async () => {
    expect(await page.getByText(/login failed/i).count(), "Login failed text").toBe(0);
    expect(await otherToasts.count(), "toasts other than Welcome back!").toBe(0);
    expect(await alertsWithText.count(), "alerts with text").toBe(0);
  };
  await expectNoErrors();
  // Spinners and skeletons have no role or name here, so they are found by their animation class.
  await expect(page.locator(".animate-spin:visible, .animate-pulse:visible, [aria-busy=true]")).toHaveCount(0, {
    timeout: 30_000,
  });
  await expectNoErrors();
});

test("TC-05 Sign out from the user menu returns to the sign-in page @allure.id=348", async ({ page }) => {
  await signIn(page);
  await signOut(page);
  await expectSignedOut(page);
});

test("TC-06 Admin area stays closed after signing out @allure.id=349", async ({ page }) => {
  await signIn(page);
  await signOut(page);
  await expectSignedOut(page);
  await page.goBack();
  await expectSignedOut(page);
  await page.goto("/admin");
  await expectSignedOut(page);
});

test("TC-07 Reload keeps the user signed in @allure.id=350", async ({ page }) => {
  await signIn(page);
  await page.reload();
  await expect(greeting(page)).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/\/admin\/?$/);
  await expect(sidebarLink(page, "Dashboard")).toBeVisible();
  await expect(siteOwnerLabel(page)).toBeVisible();
});

test("TC-08 A new browser that opens /admin gets the sign-in form @allure.id=351", async ({ page }) => {
  await page.goto("/admin");
  await expectSignedOut(page);
});

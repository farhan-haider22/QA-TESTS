import { test, expect, Page } from "@playwright/test";

const USER = process.env.TEST_USER_EMAIL || process.env.TEST_USERNAME || "";
const PASS = process.env.TEST_USER_PASSWORD || process.env.TEST_PASSWORD || "";

async function openLogin(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible({ timeout: 30_000 });
}

async function signIn(page: Page) {
  expect(USER, "test username env var is set").not.toBe("");
  expect(PASS, "test password env var is set").not.toBe("");
  await openLogin(page);
  await page.getByRole("textbox", { name: "Username" }).fill(USER);
  await page.getByRole("textbox", { name: "Password" }).fill(PASS);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL(/\/admin/, { timeout: 30_000 });
}

// The user menu trigger: the header button that is not part of the sidebar nav.
async function openUserMenu(page: Page) {
  const trigger = page
    .locator("header")
    .getByRole("button")
    .last();
  await trigger.click();
}

test.describe("MIAMIBIKES-293 Login and sign out", () => {
  test("TC-01 Sign-in page shows Username, Password and Sign In @allure.id=100", async ({ page }) => {
    await openLogin(page);
    await expect(page.getByRole("textbox", { name: "Username" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Password" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  });

  test("TC-02 Site Owner signs in and lands in /admin with sidebar, no errors @allure.id=101", async ({ page }) => {
    await signIn(page);
    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Manage Companies" })).toBeVisible();
    await expect(page.getByText(/login failed/i)).toHaveCount(0);
    await expect(page.getByRole("alert").filter({ hasText: /error|failed/i })).toHaveCount(0);
    await expect(page.getByText(/^\s*loading/i)).toHaveCount(0, { timeout: 20_000 });
  });

  test("TC-03 Signed-in user is the Site Owner (Super Admin) @allure.id=102", async ({ page }) => {
    await signIn(page);
    await openUserMenu(page);
    await expect(page.getByText(/site owner/i).first()).toBeVisible();
  });

  test("TC-04 User menu Sign out returns to sign-in page @allure.id=103", async ({ page }) => {
    await signIn(page);
    await openUserMenu(page);
    await page.getByRole("menuitem", { name: /sign out/i }).or(page.getByText(/sign out/i).first()).first().click();
    await expect(page.getByRole("textbox", { name: "Username" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("textbox", { name: "Password" })).toBeVisible();
  });

  test("TC-05 After sign out, protected /admin URL redirects to sign-in @allure.id=104", async ({ page }) => {
    await signIn(page);
    await openUserMenu(page);
    await page.getByRole("menuitem", { name: /sign out/i }).or(page.getByText(/sign out/i).first()).first().click();
    await expect(page.getByRole("textbox", { name: "Username" })).toBeVisible({ timeout: 30_000 });
    await page.goto("/admin");
    // The app serves the sign-in form (URL may stay /admin); admin content must not show.
    await expect(page.getByRole("textbox", { name: "Username" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("link", { name: "Manage Companies" })).toHaveCount(0);
    await page.goBack();
    await expect(page.getByRole("textbox", { name: "Username" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("link", { name: "Manage Companies" })).toHaveCount(0);
  });

  test("TC-06 Reload keeps the user signed in @allure.id=105", async ({ page }) => {
    await signIn(page);
    await page.reload();
    await expect(page).toHaveURL(/\/admin/, { timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Sign In" })).toHaveCount(0);
  });
});

import { expect, type Page } from "@playwright/test";

export const EXPECTED_ROLE = "Site Owner";

export const usernameField = (page: Page) => page.getByRole("textbox", { name: "Username" });
export const passwordField = (page: Page) => page.getByRole("textbox", { name: "Password" });
export const signInButton = (page: Page) => page.getByRole("button", { name: "Sign In", exact: true });
export const userMenuButton = (page: Page) => page.getByRole("button", { name: /Hi,/ });
export const signOutItem = (page: Page) => page.getByRole("button", { name: "Sign out", exact: true });
/** Sidebar navigation of the admin area, found through its always-present Dashboard link. */
export const sidebarLink = (page: Page, name: string) => page.getByRole("link", { name, exact: true });

/**
 * The sign-in form is shown and no admin content is. The URL is not asserted: the app
 * renders the sign-in page in place (e.g. under /admin?expired=1) for signed-out users.
 */
export async function expectSignInPage(page: Page) {
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible({ timeout: 15_000 });
  await expect(sidebarLink(page, "Dashboard")).toBeHidden();
  await expect(userMenuButton(page)).toBeHidden();
  await expect(usernameField(page)).toBeVisible();
  await expect(passwordField(page)).toBeVisible();
  await expect(signInButton(page)).toBeVisible();
}

export async function expectAdminArea(page: Page) {
  await expect(page).toHaveURL(/\/admin(\/|\?|$)/);
  await expect(sidebarLink(page, "Dashboard")).toBeVisible();
}

/** Fill the sign-in form with the test account from the environment and submit. */
export async function submitCredentials(page: Page) {
  const username = process.env.TEST_USER_EMAIL;
  const password = process.env.TEST_USER_PASSWORD;
  if (!username || !password) {
    throw new Error("TEST_USER_EMAIL / TEST_USER_PASSWORD are not set in the environment");
  }
  await page.goto("/login");
  await usernameField(page).fill(username);
  await passwordField(page).fill(password);
  await signInButton(page).click();
}

export async function signOut(page: Page) {
  await userMenuButton(page).click();
  await signOutItem(page).click();
}

/**
 * Sign in and wait for the admin area. Ticket rule: if the account is not the
 * Site Owner (Super Admin), stop, sign out and report the run as Blocked.
 */
export async function signIn(page: Page) {
  await submitCredentials(page);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
  await expectAdminArea(page);
  const isSiteOwner = await page
    .getByText(EXPECTED_ROLE, { exact: true })
    .first()
    .waitFor({ state: "visible", timeout: 15_000 })
    .then(() => true, () => false);
  if (!isSiteOwner) {
    await signOut(page).catch(() => {});
    throw new Error("BLOCKED (wrong test account): signed-in user is not the Site Owner (Super Admin)");
  }
}

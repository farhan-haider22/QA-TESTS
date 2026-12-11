import { expect, type Locator, type Page } from "@playwright/test";

export const usernameField = (page: Page) => page.getByLabel("Username", { exact: true });
export const passwordField = (page: Page) => page.getByLabel("Password", { exact: true });
export const signInButton = (page: Page) => page.getByRole("button", { name: "Sign In", exact: true });
export const sidebarLink = (page: Page, name: string) => page.getByRole("link", { name, exact: true });
export const sidebarFooter = (page: Page) => page.locator('[data-slot="sidebar-footer"]');
export const userMenuButton = (page: Page) => page.locator('header button[aria-haspopup="menu"]');

function credential(name: "TEST_USER_EMAIL" | "TEST_USER_PASSWORD"): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

// fill() and pressSequentially() put the typed text in the report's step titles.
// Setting the value through evaluate() keeps credentials out of reports.
async function enterSecret(field: Locator, value: string) {
  await field.evaluate((el, text) => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setValue.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

export async function expectSignInForm(page: Page) {
  await expect(usernameField(page)).toBeVisible({ timeout: 20_000 });
  await expect(passwordField(page)).toBeVisible();
  await expect(signInButton(page)).toBeVisible();
}

export async function openSignInPage(page: Page) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login(\?|$)/, { timeout: 20_000 });
  await expectSignInForm(page);
}

export async function submitSignIn(page: Page) {
  await enterSecret(usernameField(page), credential("TEST_USER_EMAIL"));
  await enterSecret(passwordField(page), credential("TEST_USER_PASSWORD"));
  await signInButton(page).click();
}

export async function expectAdminArea(page: Page) {
  await expect(page).toHaveURL((url) => url.pathname === "/admin", { timeout: 30_000 });
  await expect(sidebarLink(page, "Dashboard")).toBeVisible({ timeout: 20_000 });
}

export async function signOut(page: Page) {
  await userMenuButton(page).click();
  await page.locator("header").getByRole("button", { name: "Sign out", exact: true }).click();
}

/** The ticket says to stop and sign out if the account is not the Site Owner. */
export async function requireSiteOwner(page: Page) {
  const footer = sidebarFooter(page);
  try {
    await expect(footer.getByText("Site Owner", { exact: true })).toBeVisible();
    await expect(footer.getByText("Super Admin", { exact: true })).toBeVisible();
  } catch {
    await signOut(page);
    throw new Error("Blocked (wrong test account): the signed-in user is not the Site Owner (Super Admin)");
  }
}

export async function signInAsSiteOwner(page: Page) {
  await openSignInPage(page);
  await submitSignIn(page);
  await expectAdminArea(page);
  await requireSiteOwner(page);
}

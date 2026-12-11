import { expect, type Page } from "@playwright/test";

/** Sign-in form controls, located by label / role. */
export function signInForm(page: Page) {
  return {
    username: page.getByRole("textbox", { name: "Username" }),
    password: page.getByRole("textbox", { name: "Password" }),
    submit: page.getByRole("button", { name: "Sign In", exact: true }),
  };
}

/** Links that only the admin sidebar navigation shows. */
export function sidebarLinks(page: Page) {
  return {
    dashboard: page.getByRole("link", { name: "Dashboard", exact: true }),
    companies: page.getByRole("link", { name: "Manage Companies", exact: true }),
    users: page.getByRole("link", { name: "User Management", exact: true }),
  };
}

export function userMenuButton(page: Page) {
  return page.locator("header").getByRole("button", { name: /Hi,/ });
}

export async function expectSignInPage(page: Page) {
  const form = signInForm(page);
  await expect(form.username).toBeVisible();
  await expect(form.password).toBeVisible();
  await expect(form.submit).toBeVisible();
}

export async function expectNoAdminArea(page: Page) {
  const nav = sidebarLinks(page);
  await expect(nav.dashboard).toHaveCount(0);
  await expect(nav.companies).toHaveCount(0);
  await expect(nav.users).toHaveCount(0);
}

export async function expectAdminArea(page: Page) {
  await expect(page).toHaveURL(/\/admin(\/|\?|#|$)/);
  const nav = sidebarLinks(page);
  await expect(nav.dashboard).toBeVisible();
  await expect(nav.companies).toBeVisible();
  await expect(nav.users).toBeVisible();
}

/** Signs in with the test account from the environment. Never logs the values. */
export async function signIn(page: Page) {
  const username = process.env.TEST_USER_EMAIL;
  const password = process.env.TEST_USER_PASSWORD;
  if (!username || !password) {
    throw new Error("TEST_USER_EMAIL / TEST_USER_PASSWORD are not set in the environment");
  }
  await page.goto("/");
  const form = signInForm(page);
  await form.username.fill(username);
  await form.password.fill(password);
  await form.submit.click();
  await expectAdminArea(page);
}

export async function signOut(page: Page) {
  const menuButton = userMenuButton(page);
  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  const signOutItem = page.locator("header").getByRole("button", { name: "Sign out", exact: true });
  await expect(signOutItem).toBeVisible();
  await signOutItem.click();
}

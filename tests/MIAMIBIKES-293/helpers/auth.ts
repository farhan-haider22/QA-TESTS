import { expect, type Locator, type Page } from "@playwright/test";

export const loginForm = (page: Page) => ({
  username: page.getByRole("textbox", { name: "Username" }),
  password: page.getByRole("textbox", { name: "Password" }),
  submit: page.getByRole("button", { name: "Sign In", exact: true }),
});

export const sidebarLink = (page: Page, name: string) => page.getByRole("link", { name, exact: true });
export const greeting = (page: Page) =>
  page.getByRole("heading", { level: 1, name: /^Good (morning|afternoon|evening)/ });
export const userMenu = (page: Page) => page.getByRole("button", { name: /Hi, / });
export const signOutButton = (page: Page) => page.getByRole("button", { name: "Sign out", exact: true });
export const siteOwnerLabel = (page: Page) => page.getByText("Site Owner", { exact: true });

// Not fill(): Playwright puts the typed value in the step title, and CI publishes step titles.
async function enterSecret(field: Locator, envName: string) {
  const value = process.env[envName];
  if (!value) throw new Error(`${envName} is not set`);
  await field.evaluate((el, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

export async function submitSignIn(page: Page) {
  const form = loginForm(page);
  await page.goto("/login");
  await expect(form.submit).toBeVisible();
  await enterSecret(form.username, "TEST_USER_EMAIL");
  await enterSecret(form.password, "TEST_USER_PASSWORD");
  await form.submit.click();
  try {
    await page.waitForURL((url) => url.pathname.startsWith("/admin"), { timeout: 30_000 });
  } catch {
    // Keep the typed values out of the failure's page snapshot.
    for (const field of [form.username, form.password])
      if (await field.count()) await field.evaluate((el) => ((el as HTMLInputElement).value = ""));
    throw new Error(`Sign-in did not reach /admin; still on ${new URL(page.url()).pathname}`);
  }
}

/** Signs in and stops the test when the account is not the Site Owner, as the ticket asks. */
export async function signIn(page: Page) {
  await submitSignIn(page);
  await expect(greeting(page)).toBeVisible({ timeout: 20_000 });
  try {
    await expect(siteOwnerLabel(page).first()).toBeVisible();
  } catch {
    await signOut(page);
    throw new Error("Blocked (wrong test account): the signed-in user is not the Site Owner");
  }
}

export async function signOut(page: Page) {
  await userMenu(page).click();
  await signOutButton(page).click();
}

export async function expectSignedOut(page: Page) {
  const form = loginForm(page);
  await expect(form.username).toBeVisible({ timeout: 20_000 });
  await expect(form.password).toBeVisible();
  await expect(sidebarLink(page, "Manage Companies")).toHaveCount(0);
}

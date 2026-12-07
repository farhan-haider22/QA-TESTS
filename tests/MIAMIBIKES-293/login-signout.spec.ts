import { test, expect, type BrowserContext, type Page } from "@playwright/test";

// MIAMIBIKES-293: Site Owner (Super Admin) signs in, reaches /admin, signs out.
// Production, read-only: sign-in and viewing the landing page only.

// The admin landing page shows live platform data: keep screenshots and traces local (ticket test notes).
test.use(process.env.CI ? { screenshot: "off", trace: "off" } : {});

const form = (page: Page) => ({
  username: page.getByRole("textbox", { name: "Username" }),
  password: page.getByRole("textbox", { name: "Password" }),
  signIn: page.getByRole("button", { name: "Sign In" }),
});

const sidebar = (page: Page) => ({
  dashboard: page.getByRole("link", { name: "Dashboard", exact: true }),
  companies: page.getByRole("link", { name: "Manage Companies", exact: true }),
  users: page.getByRole("link", { name: "User Management", exact: true }),
});

const userMenuButton = (page: Page) => page.getByRole("button", { name: /Hi,/ });
const signOutItem = (page: Page) => page.getByText("Sign out", { exact: true });

async function expectSignInPage(page: Page) {
  const f = form(page);
  await expect(f.username).toBeVisible();
  await expect(f.password).toBeVisible();
  await expect(f.signIn).toBeVisible();
  await expect(sidebar(page).dashboard).toBeHidden();
}

async function expectAdminArea(page: Page) {
  await expect(page).toHaveURL(/\/admin(\/|$|\?)/);
  const s = sidebar(page);
  await expect(s.dashboard).toBeVisible();
  await expect(s.companies).toBeVisible();
  await expect(s.users).toBeVisible();
  await expect(form(page).username).toBeHidden();
}

test("TC-01 Sign-in page shows Username, Password and Sign In @allure.id=75", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
  const f = form(page);
  await expect(f.username).toBeVisible();
  await expect(f.username).toBeEditable();
  await expect(f.password).toBeVisible();
  await expect(f.password).toBeEditable();
  await expect(f.password).toHaveAttribute("type", "password");
  await expect(f.signIn).toBeVisible();
  await expect(f.signIn).toBeEnabled();
});

test("TC-08 A fresh browser is not signed in: /admin shows sign-in @allure.id=82", async ({ page }) => {
  await page.goto("/admin");
  await expectSignInPage(page);
});

// One sign-in for the whole signed-in flow: fewer logins against the production account.
test.describe.serial("signed in as Site Owner", () => {
  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    // Remember every toast the app shows, so a short-lived error toast after sign-in is not missed.
    await context.addInitScript(() => {
      const seen: string[] = [];
      (window as any).__toasts = seen;
      new MutationObserver(() => {
        document.querySelectorAll('[aria-label^="Notifications"] li').forEach((li) => {
          const text = li.textContent?.trim();
          if (text && !seen.includes(text)) seen.push(text);
        });
      }).observe(document, { childList: true, subtree: true });
    });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test("TC-02 Site Owner signs in and lands in /admin with sidebar navigation @allure.id=76", async () => {
    const username = process.env.TEST_USER_EMAIL;
    const password = process.env.TEST_USER_PASSWORD;
    expect(username, "TEST_USER_EMAIL must be set in the environment").toBeTruthy();
    expect(password, "TEST_USER_PASSWORD must be set in the environment").toBeTruthy();

    await page.goto("/login");
    const f = form(page);
    await f.username.fill(username!);
    await f.password.fill(password!);
    await page.evaluate(() => ((window as any).__toasts.length = 0)); // only toasts from sign-in onwards
    await f.signIn.click();

    await expect(page).not.toHaveURL(/\/login/);
    await expectAdminArea(page);
  });

  test("TC-03 Signed-in user is the Site Owner (Super Admin) @allure.id=77", async () => {
    const siteOwner = page.getByText("Site Owner", { exact: true });
    const superAdmin = page.getByText("Super Admin", { exact: true });
    try {
      await expect(siteOwner).toBeVisible();
      await expect(superAdmin.first()).toBeVisible();
    } catch (error) {
      // Ticket: any other role -> stop, sign out, mark the run Blocked.
      await userMenuButton(page).click();
      await signOutItem(page).click();
      await expect(form(page).username).toBeVisible();
      throw new Error(`Blocked (wrong test account): the signed-in user is not shown as Site Owner (Super Admin).\n${error}`);
    }
  });

  test('TC-04 No error, error toast or "Login failed" after sign-in, and nothing stuck loading @allure.id=78', async () => {
    await expect(page).toHaveURL(/\/admin(\/|$|\?)/);
    const main = page.getByRole("main").last();
    // The landing page's sections have rendered.
    await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(main.getByRole("heading", { level: 2 }).first()).toBeVisible();
    await expect(main.getByRole("table").first()).toBeVisible();

    // Nothing is still loading.
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(page.getByText(/^loading\b/i)).toHaveCount(0);
    await expect(page.locator(".animate-spin, .animate-pulse")).toHaveCount(0); // spinners / skeletons have no role

    // No error is shown now...
    await expect(page.getByText(/login failed/i)).toHaveCount(0);
    await expect(page.getByText(/something went wrong|unexpected error|failed to (load|fetch)/i)).toHaveCount(0);
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
    // ...and no error toast was shown at any moment since Sign In was clicked.
    const toasts: string[] = await page.evaluate(() => (window as any).__toasts ?? []);
    const errorToasts = toasts.filter((t) => /fail|error|invalid|incorrect|wrong|expired|unable|denied|unauthori/i.test(t));
    expect(errorToasts, "error toasts shown after sign-in").toEqual([]);
  });

  test("TC-05 Reload keeps the user signed in @allure.id=79", async () => {
    await page.reload();
    await expectAdminArea(page);
    await expect(page.getByText("Site Owner", { exact: true })).toBeVisible();
  });

  test("TC-06 User menu Sign out returns to the sign-in page @allure.id=80", async () => {
    await userMenuButton(page).click();
    await expect(signOutItem(page)).toBeVisible();
    await signOutItem(page).click();
    // The ticket asks for the sign-in page, not a URL: the app shows it at /admin?expired=1.
    await expectSignInPage(page);
  });

  test("TC-07 After sign-out, /admin and the browser back button lead to sign-in @allure.id=81", async () => {
    await page.goBack();
    await expectSignInPage(page);
    await page.goto("/admin");
    await expectSignInPage(page);
    await page.reload();
    await expectSignInPage(page);
  });
});

import { test, expect, type Page } from "@playwright/test";

// Production with live platform data: nothing showing the page may leave this machine,
// so no screenshots, traces, videos or page snapshots are attached to the report.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = "1";
test.use({ screenshot: "off", trace: "off", video: "off" });

const APP_URL = process.env.BASE_URL || "https://app.crm.bike/";

const username = (page: Page) => page.getByLabel("Username", { exact: true });
const password = (page: Page) => page.getByLabel("Password", { exact: true });
const signInButton = (page: Page) => page.getByRole("button", { name: "Sign In", exact: true });
// The sidebar has no landmark role or label, so its data attribute is the only stable hook.
const sidebar = (page: Page) => page.locator('[data-sidebar="sidebar"]');
const userMenuButton = (page: Page) => page.getByRole("button", { name: /Hi,/ });

async function openSignIn(page: Page) {
  await page.goto(APP_URL);
  await expect(page).toHaveURL(/\/login(\?|$)/);
  await expect(username(page)).toBeVisible();
}

async function submitCredentials(page: Page) {
  const user = process.env.TEST_USER_EMAIL;
  const pass = process.env.TEST_USER_PASSWORD;
  if (!user || !pass) throw new Error("TEST_USER_EMAIL and TEST_USER_PASSWORD must be set");
  await username(page).fill(user);
  await password(page).fill(pass);
  await signInButton(page).click();
}

async function expectAdminArea(page: Page) {
  await expect(page).toHaveURL(/\/admin(\/|\?|$)/, { timeout: 30_000 });
  await expect(sidebar(page)).toBeVisible();
}

/** Signed out = the sign-in form is back and no admin navigation is left. The app may show the form on an /admin URL. */
async function expectSignedOut(page: Page) {
  await expect(username(page)).toBeVisible({ timeout: 30_000 });
  await expect(password(page)).toBeVisible();
  await expect(signInButton(page)).toBeVisible();
  await expect(sidebar(page)).toBeHidden();
  await expect(userMenuButton(page)).toBeHidden();
}

async function signOut(page: Page) {
  await userMenuButton(page).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expectSignedOut(page);
}

/** The ticket says to stop and sign out if the account is any other role. */
async function requireSiteOwner(page: Page) {
  const role = sidebar(page).getByText("Site Owner", { exact: true });
  const isSiteOwner = await role.waitFor({ timeout: 15_000 }).then(() => true, () => false);
  if (!isSiteOwner) {
    await signOut(page);
    throw new Error("Blocked (wrong test account): the signed-in user is not the Site Owner");
  }
}

async function signInAsSiteOwner(page: Page) {
  await openSignIn(page);
  await submitCredentials(page);
  await expectAdminArea(page);
  await requireSiteOwner(page);
}

test("TC-01 Sign-in page shows Username, Password and Sign In @allure.id=305", async ({ page }) => {
  await openSignIn(page);
  await expect(username(page)).toBeEditable();
  await expect(password(page)).toBeEditable();
  await expect(password(page)).toHaveAttribute("type", "password");
  await expect(signInButton(page)).toBeVisible();
  await expect(signInButton(page)).toBeEnabled();
});

test("TC-02 Site Owner signs in and lands in the admin area with its sidebar @allure.id=306", async ({ page }) => {
  await openSignIn(page);
  await submitCredentials(page);
  await expectAdminArea(page);
  await expect(username(page)).toBeHidden();
  await expect(sidebar(page).getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();
  await expect(sidebar(page).getByRole("link", { name: "User Management", exact: true })).toBeVisible();
  await requireSiteOwner(page);
  await signOut(page);
});

test("TC-03 Signed-in user is the Site Owner (Super Admin) @allure.id=307", async ({ page }) => {
  await signInAsSiteOwner(page);
  const footer = page.locator('[data-sidebar="footer"]');
  await expect(footer.getByText("Site Owner", { exact: true })).toBeVisible();
  await expect(footer.getByText("Super Admin", { exact: true })).toBeVisible();
  await signOut(page);
});

test("TC-04 Landing page shows no error and finishes loading after sign-in @allure.id=308", async ({ page }) => {
  await openSignIn(page);
  // Record every toast added from here on, so a short-lived error toast is not missed.
  await page.evaluate(() => {
    const w = window as unknown as { errorToasts: number };
    w.errorToasts = 0;
    const seen = new WeakSet<Element>();
    const scan = () =>
      document.querySelectorAll("[data-sonner-toast]").forEach((toast) => {
        const isError =
          toast.getAttribute("data-type") === "error" ||
          /fail|error|wrong|invalid|denied|unable/i.test(toast.textContent ?? "");
        if (isError && !seen.has(toast)) {
          seen.add(toast);
          w.errorToasts++;
        }
      });
    // Toasts already on the sign-in page (the "session has expired" notice) are not sign-in errors.
    document.querySelectorAll("[data-sonner-toast]").forEach((toast) => seen.add(toast));
    new MutationObserver(scan).observe(document, { childList: true, subtree: true, attributes: true });
  });
  await submitCredentials(page);
  await expectAdminArea(page);
  await requireSiteOwner(page);

  const loading = page
    .locator('[aria-busy="true"], [role="progressbar"], .animate-spin, .animate-pulse, [class*="skeleton" i]')
    .or(page.getByText(/^loading\b/i))
    .filter({ visible: true });
  await expect(loading).toHaveCount(0, { timeout: 20_000 });
  // Must stay settled, not just be caught between two loading states.
  await page.waitForTimeout(3_000);
  await expect(loading).toHaveCount(0);

  const errorText = page
    .getByText(/login failed|something went wrong|failed to (load|fetch)|error loading|unexpected error/i)
    .filter({ visible: true });
  await expect(errorText).toHaveCount(0);
  const alerts = page.locator('[role="alert"]:not(#__next-route-announcer__)').filter({ hasText: /\S/, visible: true });
  await expect(alerts).toHaveCount(0);
  const errorToasts = await page.evaluate(() => (window as unknown as { errorToasts?: number }).errorToasts);
  expect(errorToasts, "error toasts shown since sign-in (undefined: the page reloaded and the recorder was lost)").toBe(0);
  await signOut(page);
});

test("TC-05 Signing out from the user menu returns to the sign-in page @allure.id=309", async ({ page }) => {
  await signInAsSiteOwner(page);
  await userMenuButton(page).click();
  const signOutButton = page.getByRole("button", { name: "Sign out", exact: true });
  await expect(signOutButton).toBeVisible();
  await signOutButton.click();
  await expectSignedOut(page);
});

test("TC-06 Admin area is not reachable after signing out @allure.id=310", async ({ page }) => {
  await signInAsSiteOwner(page);
  await signOut(page);

  await page.goBack();
  await expectSignedOut(page);

  await page.goto(new URL("/admin", APP_URL).href);
  await expectSignedOut(page);
});

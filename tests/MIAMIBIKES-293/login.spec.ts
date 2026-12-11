import { expect, test } from "@playwright/test";
import {
  expectAdminArea,
  expectSignInForm,
  openSignInPage,
  passwordField,
  requireSiteOwner,
  sidebarLink,
  signInAsSiteOwner,
  signInButton,
  signOut,
  submitSignIn,
} from "./helpers/auth";

// The landing page shows live platform data, which must not leave the team:
// no screenshots, traces or page snapshots in the report.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = "1";
test.use({ screenshot: "off", trace: "off", video: "off" });

// One sign-in at a time: every test uses the same production account.
test.describe.configure({ mode: "default" });

test("TC-01 Sign-in page shows Username, Password and Sign In @allure.id=331", async ({ page }) => {
  await openSignInPage(page);
  await expect(passwordField(page)).toHaveAttribute("type", "password");
  await expect(signInButton(page)).toBeEnabled();
});

test("TC-02 Site Owner signs in and lands in the admin area with sidebar @allure.id=332", async ({ page }) => {
  await signInAsSiteOwner(page);
  for (const name of ["Dashboard", "Manage Companies", "User Management"]) {
    await expect(sidebarLink(page, name)).toBeVisible();
  }
  await expect(signInButton(page)).toBeHidden();
});

test("TC-03 Signed-in user is the Site Owner (Super Admin) @allure.id=333", async ({ page }) => {
  await openSignInPage(page);
  await submitSignIn(page);
  await expectAdminArea(page);
  await requireSiteOwner(page);
  await expect(page.locator("header").getByText("Super Admin", { exact: true })).toBeVisible();
});

test("TC-04 No error or stuck loading on the landing page after sign-in @allure.id=334", async ({ page }) => {
  // Toasts disappear by themselves, so record them as they appear.
  let errorsShown = 0;
  await page.exposeFunction("reportErrorShown", () => {
    errorsShown += 1;
  });
  await openSignInPage(page);
  await page.evaluate(() => {
    const pattern = /login failed|something went wrong|\berror\b|failed to|unable to/i;
    const selector = '[role="alert"], [data-sonner-toast], section[aria-label^="Notifications"]';
    let last = "";
    const check = () => {
      const text = [...document.querySelectorAll(selector)].map((el) => el.textContent).join("\n");
      if (text !== last && pattern.test(text)) (window as any).reportErrorShown();
      last = text;
    };
    new MutationObserver(check).observe(document, { childList: true, subtree: true, characterData: true });
  });

  await submitSignIn(page);
  await expectAdminArea(page);
  await requireSiteOwner(page);

  const loading = page.locator('[aria-busy="true"], .animate-spin, .animate-pulse').filter({ visible: true });
  await expect(loading).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByText(/^(loading|verifying your access)/i).filter({ visible: true })).toHaveCount(0);
  // Give late requests time to fail visibly before concluding there was no error.
  await page.waitForTimeout(3_000);
  await expect(loading).toHaveCount(0);
  expect(errorsShown, "error messages or toasts shown after signing in").toBe(0);
});

test("TC-05 Sign out from the user menu returns to the sign-in page @allure.id=335", async ({ page }) => {
  await signInAsSiteOwner(page);
  await signOut(page);
  await expectSignInForm(page);
  await expect(sidebarLink(page, "Dashboard")).toBeHidden();
});

test("TC-06 Admin area is not reachable after signing out @allure.id=336", async ({ page }) => {
  await signInAsSiteOwner(page);
  await signOut(page);
  await expectSignInForm(page);

  await page.goBack();
  await expectSignInForm(page);
  await expect(sidebarLink(page, "Dashboard")).toBeHidden();

  await page.goto("/admin");
  await expectSignInForm(page);
  await expect(sidebarLink(page, "Dashboard")).toBeHidden();
});

import { test as base, type Page } from "@playwright/test";
import { AdminPage } from "./pages/admin-page";
import { LoginPage, type Account, type Credentials } from "./pages/login-page";

/** The only account this ticket may be tested with. */
export const SITE_OWNER: Account = {
  role: "SuperAdmin",
  roleLabel: "Site Owner",
};

interface Fixtures {
  /** The sign-in page, already open. */
  loginPage: LoginPage;
  /** Signs in with the test account and gives what the app says it is. */
  account: Account;
  /** The /admin landing page, signed in as the Site Owner. */
  adminPage: AdminPage;
  /** Data requests answered with an error status, recorded from before sign-in. */
  failedApiResponses: string[];
  /** A page in a separate browser context that has never signed in. */
  freshPage: Page;
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set: see .env.example`);
  }
  return value;
}

function testAccountCredentials(): Credentials {
  return {
    username: requiredEnv("TEST_USER_EMAIL"),
    password: requiredEnv("TEST_USER_PASSWORD"),
  };
}

export const test = base.extend<Fixtures>({
  // The ticket's test notes keep captures of live platform data local, and a
  // trace also records the sign-in request, so neither is produced here.
  screenshot: "off",
  trace: "off",

  loginPage: async ({ page }, use) => {
    const loginPage = new LoginPage(page);
    await loginPage.open();
    await use(loginPage);
  },

  failedApiResponses: async ({ page }, use) => {
    const failures: string[] = [];
    page.on("response", (response) => {
      const request = response.request();
      const isDataRequest = ["xhr", "fetch"].includes(request.resourceType());
      if (isDataRequest && response.status() >= 400) {
        const { pathname } = new URL(response.url());
        failures.push(
          `${request.method()} ${pathname} -> ${response.status()}`,
        );
      }
    });
    await use(failures);
  },

  // Depends on failedApiResponses so that recording starts before the sign-in request.
  account: async (
    { loginPage, failedApiResponses: _recordingSinceSignIn },
    use,
  ) => {
    await use(await loginPage.signIn(testAccountCredentials()));
  },

  adminPage: async ({ page, account }, use) => {
    const adminPage = new AdminPage(page);
    if (account.role !== SITE_OWNER.role) {
      const blocked = new Error(
        `Blocked (wrong test account): signed in as "${account.roleLabel}" (${account.role}), not the Site Owner (Super Admin)`,
      );
      await adminPage.signOut().catch((cause: unknown) => {
        blocked.cause = cause;
      });
      throw blocked;
    }
    await use(adminPage);
  },

  freshPage: async ({ browser, baseURL }, use) => {
    const context = await browser.newContext({ baseURL });
    await use(await context.newPage());
    await context.close();
  },
});

export { expect } from "@playwright/test";

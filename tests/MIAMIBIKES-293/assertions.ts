import { expect, type Page } from "@playwright/test";
import { AdminPage } from "./pages/admin-page";
import { LoginPage } from "./pages/login-page";

const ERROR_WORDING = /fail|error|invalid|expired|denied|went wrong/i;

/** No "Login failed" text, error toast or error alert is on the page right now. */
export async function expectNoErrorMessages(page: Page): Promise<void> {
  const toasts = page
    .getByRole("region", { name: /Notifications/ })
    .getByRole("listitem");

  await expect(page.getByText(/login failed/i)).toHaveCount(0);
  await expect(toasts.and(page.locator('[data-type="error"]'))).toHaveCount(0);
  await expect(toasts.filter({ hasText: ERROR_WORDING })).toHaveCount(0);
  await expect(
    page.getByRole("alert").filter({ hasText: ERROR_WORDING }),
  ).toHaveCount(0);
}

/** The sign-in form is shown and the admin area is not. */
export async function expectSignedOut(page: Page): Promise<void> {
  await new LoginPage(page).expectShown();
  await expect(new AdminPage(page).sidebar).toBeHidden();
}

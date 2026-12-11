import { expectNoErrorMessages, expectSignedOut } from "./assertions";
import { expect, test } from "./fixtures";

test.describe("MIAMIBIKES-293 sign out", () => {
  test("TC-05 User menu offers Sign out and signing out leaves the admin area @allure.id=269", async ({
    adminPage,
  }) => {
    await expect(adminPage.userMenuButton).toBeVisible();
    await expect(adminPage.signOutButton).toBeHidden();

    await adminPage.openUserMenu();
    await expect(adminPage.signOutButton).toBeVisible();

    await adminPage.signOutButton.click();
    await expect(adminPage.sidebar).toBeHidden();
    await expect(adminPage.userMenuButton).toBeHidden();
  });

  test("TC-06 After sign-out the sign-in page with Username and Password is shown again @allure.id=270", async ({
    page,
    adminPage,
  }) => {
    await adminPage.signOut();

    await expectSignedOut(page);
    await page.waitForLoadState("networkidle");
    await expectNoErrorMessages(page);
  });

  test("TC-07 After sign-out the admin area cannot be reached by browser Back or direct URL @allure.id=271", async ({
    page,
    adminPage,
  }) => {
    await adminPage.signOut();
    await expectSignedOut(page);

    await page.goBack();
    await expectSignedOut(page);

    await page.goto("/admin");
    await expectSignedOut(page);
  });

  test("TC-09 Sign-out ends the session on the server @allure.id=273", async ({
    page,
    adminPage,
  }) => {
    // Read-only: repeats the landing page's own request for the signed-in user's profile.
    const profileRequestSent = page.waitForRequest(
      (request) =>
        request.method() === "GET" &&
        /\/users\/\d+\/$/.test(new URL(request.url()).pathname),
    );
    await page.reload();
    const profileRequest = await profileRequestSent;
    const authorization =
      (await profileRequest.headerValue("authorization")) ?? "";
    const repeatProfileRequest = () =>
      page.request.get(profileRequest.url(), { headers: { authorization } });
    expect(
      (await repeatProfileRequest()).ok(),
      "server accepts the session while signed in",
    ).toBe(true);

    const signOutResponse = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        new URL(response.url()).pathname.endsWith("/logout/"),
    );
    await adminPage.signOut();
    expect
      .soft(
        (await signOutResponse).status(),
        "status of the app's sign-out request",
      )
      .toBeLessThan(300);

    await expectSignedOut(page);
    expect(
      (await repeatProfileRequest()).ok(),
      "server still accepts the session after sign-out",
    ).toBe(false);
  });
});

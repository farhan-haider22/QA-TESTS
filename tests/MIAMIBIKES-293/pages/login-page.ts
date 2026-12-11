import { expect, type Locator, type Page } from "@playwright/test";

export interface Credentials {
  username: string;
  password: string;
}

/** What the sign-in response reports about the account that signed in. */
export interface Account {
  role: string;
  roleLabel: string;
}

export class LoginPage {
  readonly username: Locator;
  readonly password: Locator;
  readonly signInButton: Locator;

  constructor(private readonly page: Page) {
    this.username = page.getByLabel("Username");
    this.password = page.getByLabel("Password", { exact: true });
    this.signInButton = page.getByRole("button", { name: "Sign In" });
  }

  async open(): Promise<void> {
    await this.page.goto("/");
  }

  async signIn({ username, password }: Credentials): Promise<Account> {
    const signInResponse = this.page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        new URL(response.url()).pathname.endsWith("/login/"),
    );
    await this.username.fill(username);
    await this.password.fill(password);
    await this.signInButton.click();

    const response = await signInResponse;
    if (!response.ok()) {
      throw new Error(`Sign-in was rejected with HTTP ${response.status()}`);
    }
    const body = await response.json();
    return { role: body.role, roleLabel: body.role_label };
  }

  async expectShown(): Promise<void> {
    await expect(this.username).toBeVisible();
    await expect(this.password).toBeVisible();
    await expect(this.signInButton).toBeVisible();
  }
}

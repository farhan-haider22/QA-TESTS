import type { Locator, Page } from "@playwright/test";

/** The /admin landing page. */
export class AdminPage {
  readonly header: Locator;
  readonly sidebar: Locator;
  readonly userMenuButton: Locator;
  readonly signOutButton: Locator;
  /** Skeletons and splash screens: the app marks them all with role="status". */
  readonly loadingPlaceholders: Locator;

  constructor(page: Page) {
    this.header = page.locator("header");
    // The sidebar is not a landmark, so its data attribute is the only handle.
    this.sidebar = page.locator('[data-sidebar="sidebar"]');
    this.userMenuButton = this.header.getByRole("button", { name: /Hi, / });
    this.signOutButton = this.header.getByRole("button", { name: "Sign out" });
    this.loadingPlaceholders = page.getByRole("status");
  }

  sidebarLink(name: string): Locator {
    return this.sidebar.getByRole("link", { name, exact: true });
  }

  sidebarRoleLabel(roleLabel: string): Locator {
    return this.sidebar.getByText(roleLabel, { exact: true });
  }

  /** The role label in the header: only present while the user menu is open. */
  userMenuRoleLabel(roleLabel: string): Locator {
    return this.header.getByText(roleLabel, { exact: true });
  }

  async openUserMenu(): Promise<void> {
    await this.userMenuButton.click();
  }

  async signOut(): Promise<void> {
    await this.openUserMenu();
    await this.signOutButton.click();
  }
}

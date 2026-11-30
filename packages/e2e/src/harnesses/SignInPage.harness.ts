import type { Locator, Page } from "@playwright/test";

/**
 * Playwright harness for the web's Sign in page (`/login` signed out, `SignInPage.vue` — G32–G35): "Sign in with
 * GitHub", the notice of a sign-in that did not finish (G33, `SignInBanner.vue`) and the development sign-in
 * (`DevTokenForm.vue`), which only the local build has.
 */
export class SignInPageHarness {
    readonly root: Locator;
    private readonly page: Page;

    constructor(page: Page) {
        this.page = page;
        this.root = page.getByRole("main");
    }

    /** The headline, the page's only `h1`. */
    get heading(): Locator {
        return this.root.getByRole("heading", { level: 1 });
    }

    /** "Sign in with GitHub", through githq's own app. */
    get signInButton(): Locator {
        return this.root.getByRole("button", { name: "Sign in with GitHub" });
    }

    /** Why the visitor is back from a sign-in (G33): cancelled, failed, signed out. Under the top bar, above `main`. */
    get banner(): Locator {
        return this.page
            .getByRole("status")
            .filter({
                has: this.page.getByRole("button", { name: "Try again" }),
            });
    }

    /** The notice's "Try again". */
    get tryAgainButton(): Locator {
        return this.banner.getByRole("button", { name: "Try again" });
    }

    /** The notice's dismiss button. */
    get dismissButton(): Locator {
        return this.banner.getByRole("button", { name: "Dismiss" });
    }

    /** Signs in with a pasted token (the development sign-in). */
    async signInWithToken(token: string): Promise<void> {
        await this.root.getByText("Use a token (dev only)").click();
        await this.root.getByLabel("Token", { exact: true }).fill(token);
        await this.root
            .getByRole("button", { name: "Sign in with token" })
            .click();
    }
}

import type { Locator, Page } from '@playwright/test';

/**
 * Playwright harness for the web's Sign in page (`/login` signed out, `SignInPage.vue` — G32–G35): "Sign in with
 * GitHub", the way to an organization's own app and the apps remembered on this device (`SignInColumn.vue`), the notice of a sign-in that did not finish (G33, `SignInBanner.vue`) and the development sign-in
 * (`DevTokenForm.vue`), which only the local build has.
 */
export class SignInPageHarness {
    readonly root: Locator;
    private readonly page: Page;

    constructor(page: Page) {
        this.page = page;
        this.root = page.getByRole('main');
    }

    /** The headline, the page's only `h1`. */
    get heading(): Locator {
        return this.root.getByRole('heading', { level: 1 });
    }

    /** "Sign in with GitHub", through githq's own app. */
    get signInButton(): Locator {
        return this.root.getByRole('button', { name: 'Sign in with GitHub' });
    }

    /** "Prefer not to approve a third-party app?": the block that explains the organization's own app (no app remembered yet). */
    get organizationAppOption(): Locator {
        return this.root.getByText('Prefer not to approve a third-party app?');
    }

    /** "Sign in with your organization's app" (no app remembered yet): the organization-app page. */
    get organizationAppLink(): Locator {
        return this.root.getByRole('link', { name: "Sign in with your organization's app" });
    }

    /** A remembered organization app's row (its client ID and, when known, its organization), with its ×. */
    rememberedApp(clientId: string): Locator {
        return this.root.getByTestId('sign-in-remembered-app').filter({ hasText: clientId });
    }

    /** The remembered app's link: straight to a code with its client ID. */
    rememberedAppLink(clientId: string): Locator {
        return this.rememberedApp(clientId).getByRole('link');
    }

    /** × on the remembered app's row: forget it on this device. */
    forgetButton(clientId: string): Locator {
        return this.rememberedApp(clientId).getByRole('button', { name: 'Forget this app' });
    }

    /** "Use another app", beside the remembered apps: the organization-app page with no client ID. */
    get useAnotherAppLink(): Locator {
        return this.root.getByRole('link', { name: 'Use another app' });
    }

    /** What GitHub's next screen will ask for: the permissions githq needs, under the buttons. */
    get permissions(): Locator {
        return this.root.getByRole('heading', { name: "What GitHub's next screen will ask for" });
    }

    /** Why the visitor is back from a sign-in (G33): cancelled, failed, signed out. Under the top bar, above `main`. */
    get banner(): Locator {
        return this.page.getByRole('status').filter({
            has: this.page.getByRole('button', { name: 'Try again' }),
        });
    }

    /** The notice's "Try again". */
    get tryAgainButton(): Locator {
        return this.banner.getByRole('button', { name: 'Try again' });
    }

    /** The notice's dismiss button. */
    get dismissButton(): Locator {
        return this.banner.getByRole('button', { name: 'Dismiss' });
    }

    /** Signs in with a pasted token (the development sign-in). */
    async signInWithToken(token: string): Promise<void> {
        await this.root.getByText('Use a token (dev only)').click();
        await this.root.getByLabel('Token', { exact: true }).fill(token);
        await this.root.getByRole('button', { name: 'Sign in with token' }).click();
    }
}

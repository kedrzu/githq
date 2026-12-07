import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { SignInPageHarness } from './SignInPage.harness.js';

/**
 * Playwright harness for the landing page (`/` signed out, `LandingScreen.vue`): its headline, "Download the app" and
 * every "Sign in", each a link to the Sign in page (`/login`, {@link SignInPageHarness}).
 */
export class LandingHarness {
    readonly root: Locator;
    private readonly page: Page;

    constructor(page: Page) {
        this.page = page;
        this.root = page.getByRole('main');
    }

    /** The hero's headline, the page's only `h1`. */
    get heading(): Locator {
        return this.root.getByRole('heading', { level: 1 });
    }

    /** The hero's "Sign in with GitHub", the first of the page's two (the other closes the page). */
    get signInLink(): Locator {
        return this.root.getByRole('link', { name: 'Sign in with GitHub' }).first();
    }

    /** "Sign in" in the top bar. */
    get navSignInLink(): Locator {
        return this.page.getByRole('banner').getByRole('link', { name: 'Sign in', exact: true });
    }

    /** The hero's "Download the app", the first of the page's two (the other closes the page). */
    get downloadLink(): Locator {
        return this.root.getByRole('link', { name: 'Download the app' }).first();
    }

    /** The logo of the visitor's system on {@link downloadLink}, there only once the page knows the system. */
    downloadLogo(system: string): Locator {
        return this.downloadLink.getByTestId(`landing-download-logo-${system}`);
    }

    /**
     * Opens the Sign in page through the top bar's "Sign in", keeping where the landing page's address says to go
     * after signing in — once the page has taken it into its links (the prerendered page's carry none).
     */
    async openSignIn(): Promise<SignInPageHarness> {
        const query = new URL(this.page.url()).searchParams;
        if (query.has('next') || query.has('return_to')) {
            await expect(this.navSignInLink).toHaveAttribute('href', /[?&](next|return_to)=/);
        }

        await this.navSignInLink.click();
        const signInPage = new SignInPageHarness(this.page);
        await expect(signInPage.heading).toBeVisible();
        return signInPage;
    }

    /** Signs in with a pasted token: the Sign in page's development sign-in, reached from here. */
    async signInWithToken(token: string): Promise<void> {
        await (await this.openSignIn()).signInWithToken(token);
    }
}

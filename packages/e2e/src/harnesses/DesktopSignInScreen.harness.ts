import type { Locator, Page } from '@playwright/test';

/**
 * Playwright harness for the desktop app's sign-in (home signed out, `DesktopSignIn.vue` — S4–S12): "Sign in with
 * GitHub", then the wait for the browser with "Open GitHub again".
 */
export class DesktopSignInScreenHarness {
    readonly root: Locator;

    constructor(page: Page) {
        this.root = page.getByRole('main');
    }

    /** "Sign in with GitHub" (S5). */
    get signInButton(): Locator {
        return this.root.getByRole('button', { name: 'Sign in with GitHub' });
    }

    /** "Sign in with your organization's app" (S5): the organization-app page. */
    get organizationAppLink(): Locator {
        return this.root.getByRole('link', { name: "Sign in with your organization's app" });
    }

    /** "Finish signing in in your browser" (S10): githq waits for the browser to come back from GitHub. */
    get waitingHeading(): Locator {
        return this.root.getByRole('heading', { name: 'Finish signing in in your browser' });
    }

    /** "Open GitHub again" (S10). */
    get openAgainButton(): Locator {
        return this.root.getByRole('button', { name: 'Open GitHub again' });
    }
}

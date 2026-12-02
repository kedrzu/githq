import type { Locator, Page } from '@playwright/test';

/**
 * Playwright harness for the page the desktop app's sign-in leaves the system browser on (`/auth/desktop`,
 * `DesktopSignInDoneScreen.vue` — G36–G38): its headline and line, under the landing page's top bar without "Sign in".
 */
export class DesktopSignInDonePageHarness {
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

    /** The line under the headline. */
    get line(): Locator {
        return this.root.getByRole('paragraph');
    }

    /** Anything on the page that would sign this browser in: a "Sign in" link or button anywhere. */
    get signIn(): Locator {
        return this.page
            .getByRole('link', { name: /sign in/i })
            .or(this.page.getByRole('button', { name: /sign in/i }));
    }
}

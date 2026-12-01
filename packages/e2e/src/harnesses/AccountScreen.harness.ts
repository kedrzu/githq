import type { Locator, Page } from '@playwright/test';

/** Playwright harness for Settings' Account section (`AccountView.vue`, G9). */
export class AccountScreenHarness {
    readonly page: Page;
    readonly root: Locator;

    constructor(page: Page) {
        this.page = page;
        this.root = page.getByRole('main');
    }

    /** An organisation's row: its name, whether it hides its private data, and when approval was requested. */
    organization(login: string): Locator {
        return this.root.getByTestId('account-organization').filter({ hasText: login });
    }

    /** "Request approval" of an organisation hiding its private data: GitHub's page, in a new tab. */
    requestApproval(login: string): Locator {
        return this.root.getByRole('link', { name: `Request approval: ${login}` });
    }

    /** The client ID of the organization's app the session signed in through (T31); absent for githq's own. */
    get appClientId(): Locator {
        return this.root.getByTestId('account-app-client-id');
    }

    /** "Review or revoke on GitHub": the organization app's page in the user's GitHub settings, in a new tab. */
    get reviewAppLink(): Locator {
        return this.root.getByRole('link', { name: 'Review or revoke on GitHub' });
    }

    /** What this browser keeps: "15 repositories, 1 project · 3,020 items · 48 MB". */
    get copy(): Locator {
        return this.root.getByTestId('account-copy');
    }

    /** The switch to open githq links in the desktop app (web only), in "This browser". */
    get openLinksSwitch(): Locator {
        return this.root.getByRole('switch', { name: 'Open links in the desktop app' });
    }

    /** "Sign out and clear". */
    get signOutButton(): Locator {
        return this.root.getByRole('button', { name: 'Sign out and clear' });
    }
}

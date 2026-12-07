import type { Locator, Page } from '@playwright/test';

/**
 * Playwright harness for the page that signs in through an organization's own OAuth App (`/auth/organization-app`,
 * `OrganizationAppScreen.vue` — G20–G31 on the web, S6–S7 on the desktop): the client ID, then the device code, and the
 * notice of what went wrong.
 */
export class OrganizationAppPageHarness {
    readonly root: Locator;

    constructor(page: Page) {
        this.root = page.getByRole('main');
    }

    /** The client ID field (step 2). */
    get clientIdField(): Locator {
        return this.root.getByRole('textbox', { name: 'Client ID' });
    }

    /** "Continue": asks GitHub for a code for the client ID. */
    get continueButton(): Locator {
        return this.root.getByRole('button', { name: 'Continue' });
    }

    /** The device code the user types on GitHub (step 3). */
    get deviceCode(): Locator {
        return this.root.getByTestId('device-code');
    }

    /** "Cancel" beside the code. */
    get cancelButton(): Locator {
        return this.root.getByRole('button', { name: 'Cancel' });
    }

    /** What went wrong — the code refused, the token refused, the app no longer accepted — and what to do. */
    get notice(): Locator {
        return this.root.getByTestId('organization-app-notice');
    }

    /** Enters the client ID and continues to the code. */
    async enterClientId(clientId: string): Promise<void> {
        await this.clientIdField.fill(clientId);
        await this.continueButton.click();
    }
}

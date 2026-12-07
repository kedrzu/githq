import { expect } from '@playwright/test';
import type { Locator } from '@playwright/test';

/**
 * Playwright harness for the separators of a stack title convention (`StackSeparators.vue`): "Add separator" and its
 * field. Settings › Pull requests and a tracked repository's own convention both show it.
 */
export class StackSeparatorsHarness {
    readonly root: Locator;

    constructor(parent: Locator) {
        this.root = parent.getByRole('region', { name: 'Separators', exact: true });
    }

    /** Opens the field with "Add separator", types `separator` and adds it with Enter. */
    async add(separator: string): Promise<void> {
        await this.root.getByRole('button', { name: 'Add separator', exact: true }).click();
        const field = this.root.getByRole('textbox', { name: 'New separator' });
        await field.fill(separator);
        await field.press('Enter');
        await expect(field).toHaveCount(0);
    }
}

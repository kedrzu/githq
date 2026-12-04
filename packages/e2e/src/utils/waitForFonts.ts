import type { Page } from '@playwright/test';

/**
 * Waits for the fonts the page shows. `load` does not wait for a font the browser asks for only once it lays the page
 * out, which under load can come after a click's target was found stable: the page then lays out again in its own
 * faces, and what was under the pointer may have moved (#196, #407).
 *
 * @util
 */
export async function waitForFonts(page: Page) {
    // Laying the page out asks for every font it uses; `ready` then waits for them.
    await page.evaluate(async () => {
        document.body.getBoundingClientRect();
        await document.fonts.ready;
    });
}

import { expect, test } from '../fixtures.js';
import { DesktopSignInDonePageHarness } from '../harnesses/DesktopSignInDonePage.harness.js';
import { signIn } from '../session.js';

// Where the desktop app's sign-in sends the system browser once GitHub came back to it. The page reads the same in a
// browser signed in to githq or not, stays at its address (no guard, not handed off to github.com like the rest of
// `/auth/…`) and offers nothing that would sign this browser in.

const RECEIVED = {
    headline: 'Return to githq',
    line: 'GitHub sent you back. githq takes it from here: you can close this tab.',
};

test('back from GitHub, the browser is told to return to githq, signed out and signed in alike', async ({
    page,
    github,
}) => {
    const done = new DesktopSignInDonePageHarness(page);

    await test.step('signed out', async () => {
        await page.goto('/auth/desktop?result=received');
        await expect(done.heading).toHaveText(RECEIVED.headline);
        await expect(done.line).toHaveText(RECEIVED.line);
        await expect(page).toHaveURL('/auth/desktop?result=received');
        await expect(page).toHaveTitle('Back from GitHub · githq');
        await expect(done.signIn).toHaveCount(0);
    });

    await test.step('signed in', async () => {
        await signIn(page, github);
        await page.goto('/auth/desktop?result=received');
        await expect(done.heading).toHaveText(RECEIVED.headline);
        await expect(done.line).toHaveText(RECEIVED.line);
        await expect(page).toHaveURL('/auth/desktop?result=received');
        await expect(done.signIn).toHaveCount(0);
    });
});

test('a cancelled sign-in says so; an unknown result reads as one that did not finish', async ({ page }) => {
    const done = new DesktopSignInDonePageHarness(page);

    await page.goto('/auth/desktop?result=denied');
    await expect(done.heading).toHaveText('Sign-in cancelled');
    await expect(done.line).toHaveText('You can close this tab and try again in githq.');
    await expect(page).toHaveURL('/auth/desktop?result=denied');

    for (const address of ['/auth/desktop?result=whatever', '/auth/desktop']) {
        await page.goto(address);
        await expect(done.heading).toHaveText("Sign-in didn't finish");
        await expect(done.line).toHaveText('Return to githq to try again. You can close this tab.');
        await expect(page).toHaveURL(address);
        await expect(done.signIn).toHaveCount(0);
    }
});

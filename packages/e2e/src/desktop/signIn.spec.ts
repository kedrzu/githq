import type { Page } from '@playwright/test';

import { parseOAuthCredentials } from '@githq/app/auth/utils/parseOAuthCredentials.js';

import { SAMPLE_REFRESH_TOKEN, SAMPLE_TOKEN, SAMPLE_VIEWER } from '../github/sampleViewer.js';
import { AppShellHarness } from '../harnesses/AppShell.harness.js';
import { DesktopSignInScreenHarness } from '../harnesses/DesktopSignInScreen.harness.js';
import { FirstSignInHarness } from '../harnesses/FirstSignIn.harness.js';
import { OrganizationAppPageHarness } from '../harnesses/OrganizationAppPage.harness.js';
import { answerTrackingCandidates } from '../tracking/answerTracking.js';

import { expect, test } from './desktopFixtures.js';
import { readWebStorage, signInInTheBrowser, signInOnDesktop } from './desktopSession.js';

const LOGIN = SAMPLE_VIEWER.viewer.login;

test("signing in opens GitHub's consent screen in the system browser, waits for it to come back, and lands in the app once the code is traded", async ({
    page,
    github,
    native,
}) => {
    github.graphql('Viewer', SAMPLE_VIEWER);
    answerTrackingCandidates(github, { login: LOGIN });

    await page.goto('/');
    await signInInTheBrowser({ page, github, native });
    expect(native.consentScreens).toHaveLength(1);
    expect(native.opened).toEqual([]);

    await expect(page).toHaveURL('/settings/tracking/new');
    await new FirstSignInHarness(page).continueButton.click();
    await expect(new AppShellHarness(page).account(LOGIN)).toBeVisible();
    await expect(page).toHaveURL('/');
    expect(page.context().pages()).toHaveLength(1);
});

test("signing in through the organization's own app hands its client ID to the native device flow, and neither the sign-in nor signing out asks githq's servers anything", async ({
    page,
    github,
    native,
    githqRequests,
}) => {
    const clientId = 'Ov23liZ9y8X7w6V5u4T3';
    github.graphql('Viewer', SAMPLE_VIEWER);
    answerTrackingCandidates(github, { login: LOGIN });

    await page.goto('/');
    await new DesktopSignInScreenHarness(page).organizationAppLink.click();
    const appPage = new OrganizationAppPageHarness(page);
    await appPage.enterClientId(clientId);
    await expect(appPage.deviceCode).toHaveText(native.deviceCode.userCode);
    expect(native.deviceStartClientIds).toEqual([clientId]);

    native.approveDeviceSignIn(SAMPLE_TOKEN);
    await new FirstSignInHarness(page).continueButton.click();
    const shell = new AppShellHarness(page);
    await expect(shell.account(LOGIN)).toBeVisible();
    expect(parseOAuthCredentials(native.keychain)).toEqual({
        accessToken: SAMPLE_TOKEN,
        refreshToken: null,
        expiresAt: null,
        clientId,
    });

    await shell.signOut(LOGIN);
    await expect(new DesktopSignInScreenHarness(page).signInButton).toBeVisible();
    await expect.poll(() => native.keychain).toBeNull();
    // Revoking takes the app's secret: no request to githq.dev, nor to the build's own stand-in for it.
    expect(github.revokedTokens).toEqual([]);
    expect(githqRequests).toEqual([]);
});

test('signed out, the app opens on its own sign-in, never on the landing page: at home, at a deep link and at `/login` after GitHub rejected the token', async ({
    page,
}) => {
    const signIn = new DesktopSignInScreenHarness(page);
    const landingHeading = page.getByRole('heading', { name: /All your repos/ });

    await page.goto('/');
    await expect(signIn.signInButton).toBeVisible();
    await expect(page).toHaveURL('/');
    await expect(signIn.root.getByRole('heading', { name: "What GitHub's next screen will ask for" })).toBeVisible();
    await expect(landingHeading).toBeHidden();

    await page.goto('/octo/hello/issues/1');
    await expect(signIn.signInButton).toBeVisible();
    await expect(page).toHaveURL('/?next=/octo/hello/issues/1');
    await expect(landingHeading).toBeHidden();

    await page.goto('/login?failed=tokenRejected');
    await expect(signIn.signInButton).toBeVisible();
    await expect(page).toHaveURL('/?failed=tokenRejected');
    await expect(
        signIn.root.getByText("GitHub no longer accepts githq's access, so you were signed out."),
    ).toBeVisible();
    await expect(landingHeading).toBeHidden();
});

test('the token is kept in the OS keychain, never in web storage — signed in after a reload — and signing out deletes and revokes it', async ({
    page,
    github,
    native,
}) => {
    const shell = await signInOnDesktop({ page, github, native });

    const kept = parseOAuthCredentials(native.keychain);
    expect(kept?.accessToken).toBe(SAMPLE_TOKEN);
    expect(kept?.refreshToken).toBe(SAMPLE_REFRESH_TOKEN);
    expect(kept?.expiresAt).toBeGreaterThan(Date.now());
    await expectNoTokenInWebStorage(page);

    // A new start of the app reads the token from the keychain.
    await page.reload();
    await expect(shell.account(LOGIN)).toBeVisible();
    await expectNoTokenInWebStorage(page);

    await shell.signOut(LOGIN);
    await expect(new DesktopSignInScreenHarness(page).signInButton).toBeVisible();
    await expect.poll(() => native.keychain).toBeNull();
    await expect.poll(() => github.revokedTokens).toEqual([SAMPLE_TOKEN]);
    await expectNoTokenInWebStorage(page);

    // Started again, the app is signed out.
    await page.reload();
    await expect(new DesktopSignInScreenHarness(page).signInButton).toBeVisible();
});

/** Neither the access token nor the refresh token is anywhere in the webview's storages. */
async function expectNoTokenInWebStorage(page: Page) {
    const stored = await readWebStorage(page);
    expect(stored).not.toContainEqual(expect.stringContaining(SAMPLE_TOKEN));
    expect(stored).not.toContainEqual(expect.stringContaining(SAMPLE_REFRESH_TOKEN));
}

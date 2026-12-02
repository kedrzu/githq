import { createHash } from 'node:crypto';

import type { Page } from '@playwright/test';

import { parseOAuthCredentials } from '@githq/app/auth/utils/parseOAuthCredentials.js';
import { assert } from '@nzyme/utils/assert.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';

import { SAMPLE_REFRESH_TOKEN, SAMPLE_TOKEN, SAMPLE_VIEWER } from '../github/sampleViewer.js';
import { E2E_CLIENT_ID } from '../localApp.js';
import { AppShellHarness } from '../harnesses/AppShell.harness.js';
import { DesktopSignInScreenHarness } from '../harnesses/DesktopSignInScreen.harness.js';
import { FirstSignInHarness } from '../harnesses/FirstSignIn.harness.js';
import { OrganizationAppPageHarness } from '../harnesses/OrganizationAppPage.harness.js';
import { answerTrackingCandidates } from '../tracking/answerTracking.js';

import { expect, test } from './desktopFixtures.js';
import { FAKE_LOOPBACK_PORT } from './FakeNativeBridge.js';
import { readWebStorage, signInInTheBrowser, signInOnDesktop } from './desktopSession.js';

const LOGIN = SAMPLE_VIEWER.viewer.login;

/** Where GitHub sends the browser back to: the port the fake listener opened. */
const REDIRECT_URI = `http://127.0.0.1:${FAKE_LOOPBACK_PORT}/auth/callback`;

test("signing in opens GitHub's consent screen in the system browser with a PKCE challenge, waits for it to come back, and lands in the app once the Worker traded the code with the verifier", async ({
    page,
    github,
    native,
    githqRequests,
}) => {
    github.graphql('Viewer', SAMPLE_VIEWER);
    answerTrackingCandidates(github, { login: LOGIN });

    await page.goto('/');
    await signInInTheBrowser({ page, github, native });
    expect(native.opened).toEqual([]);
    expect(native.consentScreens).toHaveLength(1);
    const consent = new URL(native.consentScreens[0]!);
    const state = consent.searchParams.get('state');
    expect(consent.origin + consent.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(state).toMatch(/^[\w-]{43}$/);
    expect(native.loopbackStarts).toEqual([{ state, doneUrl: 'https://githq.dev/auth/desktop' }]);

    await expect.poll(() => github.desktopTokenExchangeBodies).toHaveLength(1);
    const exchange = github.desktopTokenExchangeBodies[0];
    assert(isPlainObject(exchange) && typeof exchange.codeVerifier === 'string');
    expect(exchange).toEqual({ code: 'sample-code', redirectUri: REDIRECT_URI, codeVerifier: exchange.codeVerifier });
    expect(github.tokenExchangeBodies).toEqual([]);
    expect(Object.fromEntries(consent.searchParams)).toEqual({
        client_id: E2E_CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        scope: 'repo project read:org',
        state,
        code_challenge: createHash('sha256').update(exchange.codeVerifier).digest('base64url'),
        code_challenge_method: 'S256',
    });

    await expect(page).toHaveURL('/settings/tracking/new');
    await new FirstSignInHarness(page).continueButton.click();
    await expect(new AppShellHarness(page).account(LOGIN)).toBeVisible();
    await expect(page).toHaveURL('/');
    expect(page.context().pages()).toHaveLength(1);
    // Only the exchange of the code went to the build's own stand-in for githq.dev.
    expect(githqRequests).toEqual([]);
});

test('declined on GitHub, or not finished within 10 minutes, the sign-in says so and offers to sign in again, trading nothing', async ({
    page,
    github,
    native,
}) => {
    const signIn = new DesktopSignInScreenHarness(page);
    await page.goto('/');

    await signIn.signInButton.click();
    await expect(signIn.waitingHeading).toBeVisible();
    native.failBrowserSignIn('denied');
    await expect(signIn.root.getByText('You cancelled the sign-in on GitHub.')).toBeVisible();
    await expect(signIn.waitingHeading).toBeHidden();

    await signIn.signInButton.click();
    await expect(signIn.waitingHeading).toBeVisible();
    native.failBrowserSignIn('timedOut');
    await expect(signIn.root.getByText("The sign-in wasn't finished on GitHub within 10 minutes.")).toBeVisible();
    await expect(signIn.signInButton).toBeVisible();
    expect(native.loopbackStarts).toHaveLength(2);
    expect(github.desktopTokenExchangeBodies).toEqual([]);
});

test('while it waits for the browser, "Open GitHub again" opens the same consent screen once more, and Esc stops listening and goes back to the sign-in', async ({
    page,
    github,
    native,
}) => {
    const signIn = new DesktopSignInScreenHarness(page);
    await page.goto('/');

    await signIn.signInButton.click();
    await expect(signIn.waitingHeading).toBeVisible();
    await signIn.openAgainButton.click();
    await expect.poll(() => native.consentScreens).toHaveLength(2);
    expect(native.consentScreens[1]).toBe(native.consentScreens[0]);
    expect(native.loopbackStarts).toHaveLength(1);

    await page.keyboard.press('Escape');
    await expect(signIn.signInButton).toBeVisible();
    await expect(signIn.waitingHeading).toBeHidden();
    await expect.poll(() => native.loopbackCancelCount).toBe(1);
    expect(github.desktopTokenExchangeBodies).toEqual([]);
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

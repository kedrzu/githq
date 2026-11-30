import { OAUTH_CALLBACK_PATH, OAUTH_SCOPES } from '@githq/github/oauth.js';
import { createPromise } from '@nzyme/utils/createPromise.js';

import { expect, test } from '../fixtures.js';
import { GitHubHttpError } from '../github/GitHubMock.js';
import {
    SAMPLE_REFRESH_TOKEN,
    SAMPLE_TOKEN,
    SAMPLE_TOKEN_LIFETIME_SECONDS,
    SAMPLE_VIEWER,
} from '../github/sampleViewer.js';
import { AppShellHarness } from '../harnesses/AppShell.harness.js';
import { LandingHarness } from '../harnesses/Landing.harness.js';
import { FirstSignInHarness } from '../harnesses/FirstSignIn.harness.js';
import { MyWorkScreenHarness } from '../harnesses/MyWorkScreen.harness.js';
import { SignInPageHarness } from '../harnesses/SignInPage.harness.js';
import { E2E_BASE_URL, E2E_CLIENT_ID } from '../localApp.js';
import { readStoredCredentials, signIn } from '../session.js';
import { answerTrackingCandidates } from '../tracking/answerTracking.js';

import { answerAuthorize } from './answerAuthorize.js';

const LOGIN = SAMPLE_VIEWER.viewer.login;

test('signed out, home is the landing page', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveURL('/');
    const landing = new LandingHarness(page);
    await expect(landing.root.getByRole('heading', { level: 1 })).toContainText('All your repos');
    await expect(landing.signInLink).toBeVisible();
    await expect(page.getByRole('status')).toBeHidden();
});

test("GitHub's sign-in address is the Sign in page, and signing in there goes where GitHub's link was heading", async ({
    page,
    github,
}) => {
    const authorize = answerAuthorize(github, state => ({ code: 'e2e-code', state }));
    github.tokenExchange({ accessToken: SAMPLE_TOKEN, refreshToken: null, expiresIn: null, scopes: OAUTH_SCOPES });
    github.graphql('Viewer', SAMPLE_VIEWER);
    answerTrackingCandidates(github, { login: LOGIN });

    await page.goto(`/login?return_to=${encodeURIComponent('https://github.com/pulls')}&other=1`);
    const signInPage = new SignInPageHarness(page);
    await expect(signInPage.banner).toBeHidden();
    await signInPage.signInButton.click();
    await authorize;

    await expect(page).toHaveURL('/settings/tracking/new?next=/pulls');
});

test('signed in, the Sign in page goes home, on to where it was heading', async ({ page, github }) => {
    await signIn(page, github);

    await page.goto('/login');
    await expect(page).toHaveURL('/');
    await expect(new AppShellHarness(page).account(LOGIN)).toBeVisible();

    await page.goto('/login?next=/pulls');
    await expect(page).toHaveURL('/pulls');
});

test('"Sign in with GitHub" asks GitHub for the scopes, and a cancel on GitHub comes back explained', async ({
    page,
    github,
}) => {
    const authorize = answerAuthorize(github, state => ({ error: 'access_denied', state }));
    await page.goto('/');
    const signInPage = await new LandingHarness(page).openSignIn();
    await signInPage.signInButton.click();

    const query = (await authorize).searchParams;
    expect(query.get('client_id')).toBe(E2E_CLIENT_ID);
    expect(query.get('scope')).toBe(OAUTH_SCOPES.join(' '));
    expect(query.get('redirect_uri')).toBe(`${E2E_BASE_URL}${OAUTH_CALLBACK_PATH}`);
    expect(query.get('state')).toMatch(/^[\w-]{43}$/);

    await expect(page).toHaveURL('/login?failed=cancelled');
    await expect(signInPage.banner).toContainText("Sign-in didn't finish.");
    await expect(signInPage.banner).toContainText("Access was cancelled on GitHub's screen");
    expect(await readStoredCredentials(page)).toBeNull();

    // The reason is in the address, so a reload still explains it.
    await page.reload();
    await expect(signInPage.banner).toContainText("Access was cancelled on GitHub's screen");

    // "Try again" goes back to GitHub.
    const again = answerAuthorize(github, state => ({ error: 'access_denied', state }));
    await signInPage.tryAgainButton.click();
    await again;
    await expect(page).toHaveURL('/login?failed=cancelled');

    // Dismissed, it is gone, and stays gone on a reload.
    await signInPage.dismissButton.click();
    await expect(signInPage.banner).toBeHidden();
    await expect(page).toHaveURL('/login');
    await page.reload();
    await expect(signInPage.signInButton).toBeVisible();
    await expect(signInPage.banner).toBeHidden();
});

test('a return from GitHub with a state this tab did not issue fails without signing in', async ({ page, github }) => {
    // The code is never exchanged: the token exchange is not mocked, so a call to it would fail the test.
    const authorize = answerAuthorize(github, () => ({ code: 'e2e-code', state: 'not-the-state-this-tab-sent' }));
    await page.goto('/login');
    const signInPage = new SignInPageHarness(page);
    await signInPage.signInButton.click();
    await authorize;

    await expect(page).toHaveURL('/login?failed=failed');
    await expect(signInPage.banner).toContainText("GitHub couldn't complete the sign-in.");
    expect(await readStoredCredentials(page)).toBeNull();
});

test('signing in with GitHub ends in the app, where the user was heading, keeping what renews the token', async ({
    page,
    github,
}) => {
    const authorize = answerAuthorize(github, state => ({ code: 'e2e-code', state }));
    github.tokenExchange({
        accessToken: SAMPLE_TOKEN,
        refreshToken: SAMPLE_REFRESH_TOKEN,
        expiresIn: SAMPLE_TOKEN_LIFETIME_SECONDS,
        scopes: OAUTH_SCOPES,
    });
    const signInStarted = Date.now();
    github.graphql('Viewer', SAMPLE_VIEWER);
    answerTrackingCandidates(github, { login: LOGIN });

    // Signed out, the app address leads to the landing page, which keeps it.
    await page.goto('/pulls');
    await expect(page).toHaveURL('/?next=/pulls');
    await (await new LandingHarness(page).openSignIn()).signInButton.click();
    await authorize;

    // The first sign-in chooses what to track first (here nothing: the user has no repositories), then goes on to
    // where the user was heading: "My pull requests", empty, its note naming it (D15, ES12).
    await expect(page).toHaveURL('/settings/tracking/new?next=/pulls');
    await new FirstSignInHarness(page).continueButton.click();
    await expect(new AppShellHarness(page).account(LOGIN)).toBeVisible();
    await expect(page).toHaveURL('/pulls');
    await expect(
        new MyWorkScreenHarness(page).root.getByRole('heading', { name: 'Nothing in My pull requests, for now' }),
    ).toBeVisible();
    const stored = await readStoredCredentials(page);
    expect(stored?.accessToken).toBe(SAMPLE_TOKEN);
    expect(stored?.refreshToken).toBe(SAMPLE_REFRESH_TOKEN);
    // Counted from the exchange: GitHub's 8 hours, not "never".
    expect(stored?.expiresAt).toBeGreaterThanOrEqual(signInStarted + SAMPLE_TOKEN_LIFETIME_SECONDS * 1000);
    expect(stored?.expiresAt).toBeLessThanOrEqual(Date.now() + SAMPLE_TOKEN_LIFETIME_SECONDS * 1000);
});

test('signed in with a token, the shell shows the user and the allowance, and opens at once on reload', async ({
    page,
    github,
}) => {
    github.graphql('Viewer', ({ token }) =>
        token === SAMPLE_TOKEN ? SAMPLE_VIEWER : new GitHubHttpError(401, 'Bad credentials'),
    );
    answerTrackingCandidates(github, { login: LOGIN });
    await page.goto('/login');
    await new SignInPageHarness(page).signInWithToken(SAMPLE_TOKEN);
    await new FirstSignInHarness(page).continueButton.click();

    const shell = new AppShellHarness(page);
    await expect(page).toHaveURL('/');
    await expect(shell.account(LOGIN)).toContainText(LOGIN);
    await expect(shell.account(LOGIN).locator('img')).toHaveJSProperty('naturalWidth', 1);
    await expect(shell.statusBar).toContainText('4,812 of 5,000 left this hour');

    // After a reload GitHub is asked who the user is again; the shell does not wait for the answer.
    const answer = createPromise();
    github.graphql('Viewer', async () => {
        await answer.promise;
        return SAMPLE_VIEWER;
    });
    github.rateLimit = { ...github.rateLimit, remaining: 4811 };
    await page.reload();

    await expect(shell.account(LOGIN)).toBeVisible();
    await expect(shell.statusBar).not.toContainText('left this hour');
    answer.resolve();
    await expect(shell.statusBar).toContainText('4,811 of 5,000 left this hour');
});

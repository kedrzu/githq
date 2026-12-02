import type { Page } from '@playwright/test';

import { OAUTH_SCOPES } from '@githq/github/oauth.js';

import { expect, test } from '../fixtures.js';
import { GitHubDeviceFailure, GitHubHttpError, SAMPLE_DEVICE_CODE } from '../github/GitHubMock.js';
import type { GitHubMock } from '../github/GitHubMock.js';
import { SAMPLE_TOKEN_LIFETIME_SECONDS, SAMPLE_VIEWER } from '../github/sampleViewer.js';
import { AccountScreenHarness } from '../harnesses/AccountScreen.harness.js';
import { AppShellHarness } from '../harnesses/AppShell.harness.js';
import { FirstSignInHarness } from '../harnesses/FirstSignIn.harness.js';
import { LandingHarness } from '../harnesses/Landing.harness.js';
import { OrganizationAppPageHarness } from '../harnesses/OrganizationAppPage.harness.js';
import { SignInPageHarness } from '../harnesses/SignInPage.harness.js';
import { readStoredCredentials, skipTokenRechecks } from '../session.js';
import { answerTrackingCandidates } from '../tracking/answerTracking.js';

const LOGIN = SAMPLE_VIEWER.viewer.login;

/** The client ID of the organization's own OAuth App the user signs in through. */
const CLIENT_ID = 'Ov23liA1b2C3d4E5f6G7';

/** The token GitHub issues through that app: one that never expires. */
const APP_TOKEN = 'gho_e2eOrganizationAppToken';

/** The app's page in the user's GitHub settings: where its approval is requested, and where it is revoked. */
const APP_SETTINGS_URL = `https://github.com/settings/connections/applications/${CLIENT_ID}`;

test("from the landing page through the organization's app to a code, signed in once GitHub approves it — GitHub asked with that app's token, the app's page linked from the account, and signing out revokes nothing", async ({
    page,
    github,
}) => {
    const viewerTokens: (string | null)[] = [];
    github.graphql('Viewer', ({ token }) => {
        viewerTokens.push(token);
        return SAMPLE_VIEWER;
    });
    answerTrackingCandidates(github, { login: LOGIN });
    github.deviceCode();
    github.devicePoll('pending');
    const shell = new AppShellHarness(page);

    await test.step('the Sign in page offers the organization app beside GitHub, and the client ID gets a code', async () => {
        await page.goto('/');
        const signInPage = await new LandingHarness(page).openSignIn();
        await expect(page).toHaveURL('/login');
        await expect(signInPage.signInButton).toBeVisible();
        await expect(signInPage.permissions).toBeVisible();
        await expect(signInPage.organizationAppOption).toBeVisible();
        await signInPage.organizationAppLink.click();

        await expect(page).toHaveURL('/auth/organization-app');
        const appPage = new OrganizationAppPageHarness(page);
        await appPage.enterClientId(CLIENT_ID);
        await expect(appPage.deviceCode).toHaveText(SAMPLE_DEVICE_CODE.userCode);
        expect(github.deviceCodeBodies).toEqual([{ clientId: CLIENT_ID }]);

        // Still waiting for the user to approve it on GitHub, polled with the same app.
        await expect.poll(() => github.devicePollBodies.length).toBeGreaterThanOrEqual(2);
        await expect(appPage.deviceCode).toBeVisible();
        for (const body of github.devicePollBodies) {
            expect(body).toMatchObject({ clientId: CLIENT_ID, deviceCode: SAMPLE_DEVICE_CODE.deviceCode });
        }
    });

    await test.step('approved on GitHub, the user is signed in with the app token, which never expires', async () => {
        github.devicePoll({ accessToken: APP_TOKEN, scopes: OAUTH_SCOPES });
        await expect(page).toHaveURL('/settings/tracking/new');
        await new FirstSignInHarness(page).continueButton.click();
        await expect(shell.account(LOGIN)).toBeVisible();

        const stored = await readStoredCredentials(page);
        expect(stored).toEqual({ accessToken: APP_TOKEN, refreshToken: null, expiresAt: null, clientId: CLIENT_ID });
        expect(viewerTokens).toEqual([APP_TOKEN]);
    });

    await test.step("the account says the session goes through the organization's app and links to its page", async () => {
        answerTrackingCandidates(github, { login: LOGIN, hidingOrganizations: ['secretive'] });
        // The organisations are read once a session: a reload reads them again.
        await page.reload();
        await shell.openAccount(LOGIN);

        const account = new AccountScreenHarness(page);
        await expect(account.appClientId).toHaveText(CLIENT_ID);
        await expect(account.reviewAppLink).toHaveAttribute('href', APP_SETTINGS_URL);
        // An organisation's approval is requested of this app, not of githq's own.
        await expect(account.requestApproval('secretive')).toHaveAttribute('href', APP_SETTINGS_URL);
        await expect(account.root).toContainText("Your token stays valid on GitHub: githq can't revoke it");
        expect(viewerTokens.every(token => token === APP_TOKEN)).toBe(true);

        await account.signOutButton.click();
        await expect(new LandingHarness(page).signInLink).toBeVisible();
        expect(await readStoredCredentials(page)).toBeNull();
    });

    await test.step('signed out, the Sign in page offers the app again; one click asks for a code with it', async () => {
        await page.goto('/login');
        const signInPage = new SignInPageHarness(page);
        await expect(signInPage.rememberedApp(CLIENT_ID)).toBeVisible();
        await expect(signInPage.organizationAppLink).toBeHidden();

        // Not approved on GitHub this time, so the cancel ends the attempt however long it takes to come.
        github.devicePoll('pending');
        await signInPage.rememberedAppLink(CLIENT_ID).click();
        const appPage = new OrganizationAppPageHarness(page);
        await expect(appPage.deviceCode).toHaveText(SAMPLE_DEVICE_CODE.userCode);
        expect(github.deviceCodeBodies).toEqual([{ clientId: CLIENT_ID }, { clientId: CLIENT_ID }]);
        await appPage.cancelButton.click();

        // Signing out sent no revocation: only the app's secret can, and githq never has it.
        expect(github.revokedTokens).toEqual([]);
    });

    await test.step('"Use another app" opens the organization-app page empty, and a forgotten app is gone', async () => {
        await page.goto('/login');
        const signInPage = new SignInPageHarness(page);
        await signInPage.useAnotherAppLink.click();
        await expect(page).toHaveURL('/auth/organization-app');
        await expect(new OrganizationAppPageHarness(page).clientIdField).toHaveValue('');

        await page.goto('/login');
        await signInPage.forgetButton(CLIENT_ID).click();
        await expect(signInPage.rememberedApp(CLIENT_ID)).toBeHidden();
        await expect(signInPage.organizationAppLink).toBeVisible();
        await page.reload();
        await expect(signInPage.organizationAppLink).toBeVisible();
        await expect(signInPage.rememberedApp(CLIENT_ID)).toBeHidden();
    });
});

test("a token of the organization's app that expires is refused, and the page says what to change in the app's settings", async ({
    page,
    github,
}) => {
    // `Viewer` is not answered: a token kept would ask GitHub who the user is, and fail the test.
    await requestCode(page, github);
    github.devicePoll({
        accessToken: APP_TOKEN,
        refreshToken: 'ghr_e2eOrganizationAppRefreshToken',
        expiresIn: SAMPLE_TOKEN_LIFETIME_SECONDS,
        scopes: OAUTH_SCOPES,
    });

    const appPage = new OrganizationAppPageHarness(page);
    await expect(appPage.notice).toContainText("Your organization's app gives tokens that expire.");
    await expect(appPage.notice).toContainText('opt out of expiring user tokens');
    await expect(page).toHaveURL('/auth/organization-app');
    expect(await readStoredCredentials(page)).toBeNull();
});

test('a token with less access than githq asks for is refused, and the page says which scopes to grant', async ({
    page,
    github,
}) => {
    await requestCode(page, github);
    github.devicePoll({ accessToken: APP_TOKEN, scopes: ['repo', 'read:org'] });

    const appPage = new OrganizationAppPageHarness(page);
    await expect(appPage.notice).toContainText('GitHub gave githq less access than it needs.');
    await expect(appPage.notice).toContainText('repo, project and read:org');
    await expect(page).toHaveURL('/auth/organization-app');
    expect(await readStoredCredentials(page)).toBeNull();
});

test("a code declined on GitHub's screen signs nobody in and says so", async ({ page, github }) => {
    await requestCode(page, github);
    github.devicePoll(new GitHubDeviceFailure('access_denied'));

    const appPage = new OrganizationAppPageHarness(page);
    await expect(appPage.notice).toContainText("Access was cancelled on GitHub's screen.");
    expect(await readStoredCredentials(page)).toBeNull();
});

test("a token of the organization's app GitHub stops accepting lands on the app's page, its client ID filled in", async ({
    page,
    github,
}) => {
    github.graphql('Viewer', SAMPLE_VIEWER);
    answerTrackingCandidates(github, { login: LOGIN });
    await requestCode(page, github);
    github.devicePoll({ accessToken: APP_TOKEN, scopes: OAUTH_SCOPES });
    await new FirstSignInHarness(page).continueButton.click();
    await expect(new AppShellHarness(page).account(LOGIN)).toBeVisible();

    // The organization deleted the app, say.
    await page.clock.install();
    github.graphql('Viewer', new GitHubHttpError(401, 'Bad credentials'));
    await page.reload();
    await skipTokenRechecks(page, 'organizationAppRejected');

    const appPage = new OrganizationAppPageHarness(page);
    await expect(page).toHaveURL('/auth/organization-app?failed=organizationAppRejected');
    await expect(appPage.notice).toContainText("Your organization's app stopped working.");
    await expect(appPage.clientIdField).toHaveValue(CLIENT_ID);
    expect(await readStoredCredentials(page)).toBeNull();
    expect(github.revokedTokens).toEqual([]);
});

/** Opens the organization-app page, enters {@link CLIENT_ID} and waits for the code, GitHub waiting for approval. */
async function requestCode(page: Page, github: GitHubMock) {
    github.deviceCode();
    github.devicePoll('pending');
    await page.goto('/auth/organization-app');
    const appPage = new OrganizationAppPageHarness(page);
    await appPage.enterClientId(CLIENT_ID);
    await expect(appPage.deviceCode).toHaveText(SAMPLE_DEVICE_CODE.userCode);
}

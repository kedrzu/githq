import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import { OAUTH_SCOPES } from '@githq/github/oauth.js';

import type { GitHubMock } from '../github/GitHubMock.js';
import type { GitHubWorld } from '../github/GitHubWorld.js';
import {
    SAMPLE_REFRESH_TOKEN,
    SAMPLE_TOKEN,
    SAMPLE_TOKEN_LIFETIME_SECONDS,
    SAMPLE_VIEWER,
} from '../github/sampleViewer.js';
import { AppShellHarness } from '../harnesses/AppShell.harness.js';
import { DesktopSignInScreenHarness } from '../harnesses/DesktopSignInScreen.harness.js';
import { FirstSignInHarness } from '../harnesses/FirstSignIn.harness.js';
import { answerTrackingCandidates } from '../tracking/answerTracking.js';

import type { FakeNativeBridge } from './FakeNativeBridge.js';

/** The parameters of {@link signInOnDesktop}. */
export interface SignInOnDesktopParams {
    readonly page: Page;
    readonly github: GitHubMock;
    readonly native: FakeNativeBridge;
    /** What GitHub answers besides who the user is: "my work" and its items; nothing by default. */
    readonly world?: GitHubWorld;
    /** Track what `world` offers on the first sign-in, instead of choosing nothing. */
    readonly track?: boolean;
}

/**
 * Signs in to the desktop app as {@link SAMPLE_VIEWER} in the browser: GitHub opens and sends the browser back with a
 * code at once, which the Worker trades for an expiring token and its refresh token, as GitHub issues them. Then goes
 * through the first sign-in's choice — with nothing to track, unless told to — and waits for the shell — and, given a
 * `world`, for "my work" to arrive.
 */
export async function signInOnDesktop({
    page,
    github,
    native,
    world,
    track = false,
}: SignInOnDesktopParams): Promise<AppShellHarness> {
    world?.install(github);
    github.graphql('Viewer', SAMPLE_VIEWER);
    if (!track) {
        answerTrackingCandidates(github, { login: SAMPLE_VIEWER.viewer.login });
    }

    await page.goto('/login');
    await signInInTheBrowser({ page, github, native });
    const firstSignIn = new FirstSignInHarness(page);
    if (track) {
        await firstSignIn.trackAndOpenMyWork();
    } else {
        await firstSignIn.continueButton.click();
    }

    const shell = new AppShellHarness(page);
    await expect(shell.account(SAMPLE_VIEWER.viewer.login)).toBeVisible();
    if (world) {
        await expect(shell.myWorkCount('My work')).toHaveText(/^\d+$/);
    }

    return shell;
}

/** The parameters of {@link signInInTheBrowser}. */
export interface SignInInTheBrowserParams {
    readonly page: Page;
    readonly github: GitHubMock;
    readonly native: FakeNativeBridge;
}

/**
 * Starts the desktop app's sign-in in the browser from its sign-in screen and has GitHub send the browser back with a
 * code, which the Worker trades for {@link SAMPLE_TOKEN}, expiring, with its refresh token. GitHub says whose it is.
 */
export async function signInInTheBrowser({ page, github, native }: SignInInTheBrowserParams): Promise<void> {
    github.tokenExchange({
        accessToken: SAMPLE_TOKEN,
        refreshToken: SAMPLE_REFRESH_TOKEN,
        expiresIn: SAMPLE_TOKEN_LIFETIME_SECONDS,
        scopes: [...OAUTH_SCOPES],
    });
    const signIn = new DesktopSignInScreenHarness(page);
    await signIn.signInButton.click();
    await expect(signIn.waitingHeading).toBeVisible();
    native.returnFromGitHub('sample-code');
}

/** The values of the app's `localStorage` and `sessionStorage`, to look for the token in. */
export async function readWebStorage(page: Page): Promise<string[]> {
    return await page.evaluate(() =>
        [localStorage, sessionStorage].flatMap(storage =>
            Array.from({ length: storage.length }, (_, index) => {
                const key = storage.key(index) ?? '';
                return `${key}=${storage.getItem(key) ?? ''}`;
            }),
        ),
    );
}

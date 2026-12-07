import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import * as stories from './MobileSignIn.stories.js';

const { SignIn, SigningIn, CancelledOnGitHub, SignInFailed, Offline, MissingScopes, NoKeychain } =
    composeStories(stories);

test('the token sign-in is one link away, keeping where to go; the data stays on this iPhone', async () => {
    await SignIn.run();

    await expect
        .element(page.getByRole('link', { name: 'Sign in with a token' }))
        .toHaveAttribute('href', '/auth/token?next=/pulls');
    await expect.element(page.getByText('On this iPhone, and nowhere else.', { exact: false })).toBeVisible();
});

test('while signing in, Sign in with GitHub is busy and the token link and the organization app are disabled', async () => {
    await SigningIn.run();

    await expect
        .element(page.getByRole('button', { name: 'Sign in with GitHub' }))
        .toHaveAttribute('aria-busy', 'true');
    await expect
        .element(page.getByRole('link', { name: 'Sign in with a token' }))
        .toHaveAttribute('aria-disabled', 'true');
    await expect
        .element(page.getByRole('link', { name: "Sign in with your organization's app" }))
        .toHaveAttribute('aria-disabled', 'true');
});

test("the banner says in one line why the sign-in didn't end signed in", async () => {
    const cases = [
        [CancelledOnGitHub, 'Sign-in cancelled on GitHub.'],
        [SignInFailed, "GitHub couldn't finish the sign-in."],
        [Offline, "githq can't reach GitHub. Check your connection."],
        [MissingScopes, 'GitHub granted less access than githq needs.'],
        [NoKeychain, "githq can't reach the Keychain, so you'll sign in again next time."],
    ] as const;
    for (const [story, text] of cases) {
        await story.run();
        await expect.element(page.getByRole('status')).toHaveTextContent(text);
    }
});

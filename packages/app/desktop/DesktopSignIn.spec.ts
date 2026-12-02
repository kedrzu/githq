import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './DesktopSignIn.stories.js';

const { BeforeSigningIn, NoKeychain, TimedOut, Waiting } = composeStories(stories);

const NO_KEYCHAIN = "githq can't reach your system keychain, so you'll sign in again next time you open it.";

test('without a keychain to keep the token, a note says so up front', async () => {
    await NoKeychain.run();

    await expect.element(page.getByText(NO_KEYCHAIN)).toBeVisible();
});

test('with a keychain, there is no note', async () => {
    await BeforeSigningIn.run();

    await expect.element(page.getByRole('button', { name: 'Sign in with GitHub' })).toBeVisible();
    await expect.element(page.getByText(NO_KEYCHAIN)).not.toBeInTheDocument();
});

test('before signing in, Enter signs in, as the button does; Esc does nothing', async () => {
    const { onStart, onCancel } = BeforeSigningIn.args;
    await BeforeSigningIn.run();

    await userEvent.keyboard('{Enter}');
    expect(onStart).toHaveBeenCalledTimes(1);
    await userEvent.click(page.getByRole('button', { name: 'Sign in with GitHub' }));
    expect(onStart).toHaveBeenCalledTimes(2);

    await userEvent.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
});

test('while githq waits for GitHub, Enter opens GitHub again and Esc cancels, each once per press', async () => {
    const { onStart, onReopen, onCancel } = Waiting.args;
    await Waiting.run();

    await expect.element(page.getByRole('heading', { name: 'Finish signing in in your browser' })).toBeVisible();

    await userEvent.keyboard('{Enter}');
    expect(onReopen).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
    await userEvent.click(page.getByRole('button', { name: 'Open GitHub again' }));
    expect(onReopen).toHaveBeenCalledTimes(2);

    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
    await userEvent.click(page.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(2);
});

test('a failed attempt says why above the headline and offers to sign in again, on Enter too', async () => {
    const { onStart } = TimedOut.args;
    await TimedOut.run();

    await expect.element(page.getByText("The sign-in wasn't finished on GitHub within 10 minutes.")).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'Sign in with GitHub' }));
    expect(onStart).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('{Enter}');
    expect(onStart).toHaveBeenCalledTimes(2);
});

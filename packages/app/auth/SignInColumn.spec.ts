import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './SignInColumn.stories.js';

const { OneRememberedApp, Retry, TwoRememberedApps, Web } = composeStories(stories);

test('with no app remembered, Enter signs in with GitHub, and the organization app is one link away', async () => {
    const { onSignIn } = Web.args;
    await Web.run();

    await userEvent.keyboard('{Enter}');
    expect(onSignIn).toHaveBeenCalledTimes(1);
    await userEvent.click(page.getByRole('button', { name: 'Sign in with GitHub' }));
    expect(onSignIn).toHaveBeenCalledTimes(2);

    await expect
        .element(page.getByRole('link', { name: "Sign in with your organization's app" }))
        .toHaveAttribute('href', '/auth/organization-app?next=/pulls');
    await expect.element(page.getByText('In this browser, and nowhere else.', { exact: false })).toBeVisible();
});

test("a remembered app's row starts its sign-in, keeping where to go; GitHub's own app stays a button", async () => {
    const { onSignIn } = OneRememberedApp.args;
    await OneRememberedApp.run();

    await expect
        .element(page.getByRole('link', { name: 'acme-health Ov23liA7fQk2mZ9xWb4e' }))
        .toHaveAttribute('href', '/auth/organization-app?next=/pulls&client_id=Ov23liA7fQk2mZ9xWb4e');
    await expect
        .element(page.getByRole('link', { name: 'Use another app' }))
        .toHaveAttribute('href', '/auth/organization-app?next=/pulls');
    await expect.element(page.getByText('Prefer not to approve a third-party app?')).not.toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Sign in with GitHub' }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
});

test('↑↓ move between the remembered apps and Enter opens the highlighted one, not GitHub', async () => {
    const { onSignIn } = TwoRememberedApps.args;
    await TwoRememberedApps.run();
    const acme = page.getByRole('link', { name: 'acme-health Ov23liA7fQk2mZ9xWb4e' });
    const typed = page.getByRole('link', { name: 'Ov23liKd3sP8vYt1nQ6r' });

    // The most recent one first.
    await expect.element(acme).toHaveAttribute('aria-keyshortcuts', 'Enter');
    await expect.element(typed).not.toHaveAttribute('aria-keyshortcuts');

    await userEvent.keyboard('{ArrowDown}');
    await expect.element(typed).toHaveAttribute('aria-keyshortcuts', 'Enter');
    await expect.element(acme).not.toHaveAttribute('aria-keyshortcuts');
    // Past the last one it stays.
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(typed).toHaveAttribute('aria-keyshortcuts', 'Enter');

    await userEvent.keyboard('{Enter}');
    expect(onSignIn).not.toHaveBeenCalled();

    await userEvent.keyboard('{ArrowUp}');
    await expect.element(acme).toHaveAttribute('aria-keyshortcuts', 'Enter');
});

test('× forgets that app alone', async () => {
    const { onForget } = TwoRememberedApps.args;
    await TwoRememberedApps.run();

    await userEvent.click(page.getByRole('button', { name: 'Forget this app' }).nth(1));
    expect(onForget).toHaveBeenCalledExactlyOnceWith('Ov23liKd3sP8vYt1nQ6r');
});

test('after a failure, what GitHub asks for waits behind "Why?"', async () => {
    await Retry.run();

    await expect.element(page.getByRole('button', { name: 'Get a new code' })).toBeVisible();
    await expect.element(page.getByText("What GitHub's next screen will ask for")).not.toBeInTheDocument();
    await userEvent.click(page.getByRole('button', { name: 'Why?' }));
    await expect.element(page.getByText("What GitHub's next screen will ask for")).toBeVisible();
});

import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './SignInColumn.stories.js';

const { DesktopSigningIn, OneRememberedApp, Phone, PhoneRememberedApp, TwoRememberedApps, Web } =
    composeStories(stories);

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
        .element(page.getByRole('link', { name: 'acme-health Ov23liA7fQk2mZ9xWb4e' }))
        .not.toHaveAttribute('aria-disabled');
    await expect
        .element(page.getByRole('link', { name: 'Use another app' }))
        .toHaveAttribute('href', '/auth/organization-app?next=/pulls');
    await expect.element(page.getByText('Prefer not to approve a third-party app?')).not.toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Sign in with GitHub' }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
});

test('while signing in, the remembered apps are disabled with the other way in, and off the phone the busy button shows the spinner alone', async () => {
    await DesktopSigningIn.run();

    for (const name of ['acme-health Ov23liA7fQk2mZ9xWb4e', 'Ov23liKd3sP8vYt1nQ6r', 'Use another app']) {
        await expect.element(page.getByRole('link', { name })).toHaveAttribute('aria-disabled', 'true');
    }
    await expect
        .element(page.getByRole('button', { name: 'Sign in with GitHub', exact: false }))
        .toHaveAttribute('aria-busy', 'true');
    await expect.element(page.getByText('Signing in…')).not.toBeInTheDocument();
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

test('on a phone, the organization-app button fills the column at 40px, and Sign in with GitHub shows no ↵', async () => {
    await Phone.run();

    const signIn = page.getByRole('button', { name: 'Sign in with GitHub' });
    await expect.element(signIn).toBeVisible();
    expect(signIn.element().querySelector('kbd')).toBeNull();

    const ownApp = page.getByRole('link', { name: "Sign in with your organization's app" }).element();
    const card = ownApp.closest('section')?.getBoundingClientRect();
    expect(ownApp.getBoundingClientRect().height).toBe(40);
    // The card's 16px padding and 1px border on each side.
    expect(ownApp.getBoundingClientRect().width).toBe((card?.width ?? 0) - 34);
});

test("on a phone, a remembered app's × is a finger's size, its row shows no ↵, and the other ways stack across the column", async () => {
    await PhoneRememberedApp.run();

    const forget = page.getByRole('button', { name: 'Forget this app' }).element();
    expect(forget.getBoundingClientRect().height).toBe(44);
    expect(forget.getBoundingClientRect().width).toBe(44);
    const row = page.getByRole('link', { name: 'acme-health Ov23liA7fQk2mZ9xWb4e' }).element();
    expect(row.querySelector('kbd')).toBeNull();

    const signIn = page.getByRole('button', { name: 'Sign in with GitHub' }).element().getBoundingClientRect();
    const another = page.getByRole('link', { name: 'Use another app' }).element().getBoundingClientRect();
    expect(another.top).toBeGreaterThan(signIn.bottom);
    expect(another.width).toBe(signIn.width);
    expect(signIn.width).toBe(row.closest('ul')?.getBoundingClientRect().width);
});

test('off the phone, the remembered app keeps its ↵ and the other ways sit side by side', async () => {
    await OneRememberedApp.run();

    const row = page.getByRole('link', { name: 'acme-health Ov23liA7fQk2mZ9xWb4e' });
    await expect.element(row).toBeVisible();
    expect(row.element().querySelector('kbd')).not.toBeNull();
    const signIn = page.getByRole('button', { name: 'Sign in with GitHub' }).element().getBoundingClientRect();
    const another = page.getByRole('link', { name: 'Use another app' }).element().getBoundingClientRect();
    expect(another.top).toBe(signIn.top);
});

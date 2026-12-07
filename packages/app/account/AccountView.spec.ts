import { composeStories } from '@storybook/vue3';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './AccountView.stories.js';

const { Account, Failed, NotRequested, OrganizationApp, Phone, PhoneOrganizationApp } = composeStories(stories);

test('an organisation hiding its private data says so, with a link to request approval that is remembered', async () => {
    const onRequestApproval = vi.fn();
    await NotRequested.run({ args: { ...NotRequested.args, onRequestApproval } });

    await expect.element(page.getByText('Private repositories and projects hidden')).toBeVisible();
    await expect.element(page.getByText(/You requested approval/)).not.toBeInTheDocument();
    const request = page.getByRole('link', { name: 'Request approval: acme-health' });
    await expect.element(request).toHaveAttribute('href', 'https://githq.test/api/auth/approval');
    await expect.element(request).toHaveAttribute('target', '_blank');

    await userEvent.click(request);
    expect(onRequestApproval).toHaveBeenCalledWith('acme-health');
});

test('the account, its organisations, what this browser keeps and signing out', async () => {
    const onSignOut = vi.fn();
    await Account.run({ args: { ...Account.args, onSignOut } });

    await expect.element(page.getByText('Signed in with GitHub · member of 3 organisations')).toBeVisible();
    await expect.element(page.getByText('You requested approval on Oct 28.', { exact: false })).toBeVisible();
    // Its approval was requested from here and it hides nothing now; the other never hid anything.
    await expect
        .element(page.getByRole('listitem').filter({ hasText: 'skyline-labs' }))
        .toHaveTextContent(/skyline-labs\s*Approved/);
    await expect
        .element(page.getByRole('listitem').filter({ hasText: 'kedrzu-labs' }))
        .toHaveTextContent(/kedrzu-labs\s*No restrictions/);
    await expect.element(page.getByText('15 repositories, 1 project · 3,020 items · 48.2 MB')).toBeVisible();
    await expect.element(page.getByText('In the background, about every 30 seconds · last 14s ago')).toBeVisible();
    await expect
        .element(page.getByTestId('account-allowance'))
        .toHaveTextContent(/^4,812 of 5,000 left this hour · resets at \d\d:\d\d$/);

    // Signed in through githq's own app (G9): no Sign-in block, and signing out reads as it always did.
    await expect.element(page.getByRole('heading', { name: 'Sign-in' })).not.toBeInTheDocument();
    await expect.element(page.getByText('Nothing changes on GitHub.', { exact: false })).toBeVisible();
    await expect.element(page.getByRole('link', { name: 'Revoke it on GitHub' })).not.toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Sign out and clear' }));
    expect(onSignOut).toHaveBeenCalled();
});

test('T31: signed in through an organization app, the account shows the app, links to its page and says signing out keeps the token', async () => {
    const appPage = 'https://github.com/settings/connections/applications/Ov23liA7kQ2mX9pR4sTe';
    await OrganizationApp.run();

    await expect.element(page.getByText("Through your organization's app · member of 3 organisations")).toBeVisible();
    await expect.element(page.getByRole('heading', { name: 'Sign-in' })).toBeVisible();
    await expect.element(page.getByTestId('account-app-client-id')).toHaveTextContent('Ov23liA7kQ2mX9pR4sTe');
    await expect
        .element(page.getByRole('link', { name: 'Review or revoke on GitHub' }))
        .toHaveAttribute('href', appPage);
    await expect
        .element(page.getByText('github.com/settings/connections/applications/Ov23liA7kQ2mX9pR4sTe'))
        .toBeVisible();

    await expect
        .element(page.getByRole('listitem').filter({ hasText: 'Through its own app' }))
        .toHaveTextContent(/^acme-health\s*Through its own app/u);
    const fitloop = page.getByRole('listitem').filter({ hasText: 'fitloop' });
    await expect.element(fitloop).toHaveTextContent(/doesn't carry over to acme-health's/u);
    await expect
        .element(fitloop.getByRole('link', { name: 'Request approval: fitloop' }))
        .toHaveAttribute('href', appPage);

    await expect.element(page.getByText('Your token stays valid on GitHub', { exact: false })).toBeVisible();
    await expect.element(page.getByText('Nothing changes on GitHub', { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole('link', { name: 'Revoke it on GitHub' })).toHaveAttribute('href', appPage);
});

test('organisations GitHub could not be asked for can be asked for again', async () => {
    const onRetry = vi.fn();
    await Failed.run({ args: { ...Failed.args, onRetry } });

    await userEvent.click(page.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
});

test('MB156, MB157: on a phone signing out asks once in a sheet saying what it deletes, and Cancel signs nobody out', async () => {
    const onSignOut = vi.fn();
    await Phone.run({ args: { ...Phone.args, onSignOut } });

    await expect.element(page.getByText(/^Private\sdata\shidden$/u)).toBeVisible();
    await expect
        .element(page.getByRole('link', { name: 'Request approval on GitHub: acme-health' }))
        .toHaveAttribute('href', 'https://githq.test/api/auth/approval');

    await userEvent.click(page.getByRole('button', { name: 'Sign out and clear' }));
    const sheet = page.getByRole('dialog', { name: 'Sign out and clear this phone?' });
    await expect.element(sheet.getByText(/15\srepositories,\s1\sproject/u)).toBeVisible();
    // Signed in through githq's own app, the sheet is MB157 unchanged.
    await expect.element(sheet.getByText('Nothing changes on GitHub', { exact: false })).toBeVisible();
    await expect.element(sheet.getByRole('link', { name: 'Revoke it on GitHub' })).not.toBeInTheDocument();
    await userEvent.click(sheet.getByRole('button', { name: 'Cancel' }));
    await expect.element(sheet).not.toBeInTheDocument();
    expect(onSignOut).not.toHaveBeenCalled();

    await userEvent.click(page.getByRole('button', { name: 'Sign out and clear' }));
    await userEvent.click(
        page
            .getByRole('dialog', { name: 'Sign out and clear this phone?' })
            .getByRole('button', { name: 'Sign out and clear' }),
    );
    expect(onSignOut).toHaveBeenCalledOnce();
});

test('MB273: on a phone through an organization app, the sheet says the token stays valid on GitHub and links to revoke it', async () => {
    await PhoneOrganizationApp.run();

    await userEvent.click(page.getByRole('button', { name: 'Sign out and clear' }));
    const sheet = page.getByRole('dialog', { name: 'Sign out and clear this phone?' });
    await expect.element(sheet.getByText('Your token stays valid on GitHub', { exact: false })).toBeVisible();
    await expect.element(sheet.getByText('Nothing changes on GitHub', { exact: false })).not.toBeInTheDocument();
    await expect
        .element(sheet.getByRole('link', { name: 'Revoke it on GitHub' }))
        .toHaveAttribute('href', 'https://github.com/settings/connections/applications/Ov23liA7kQ2mX9pR4sTe');
});

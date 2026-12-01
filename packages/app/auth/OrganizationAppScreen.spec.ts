import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './OrganizationAppScreen.stories.js';

const { CodeShown, Expired, ExpiringToken, Fresh, UnknownApp } = composeStories(stories);

const CLIENT_ID = 'Ov23liA7kQ2mX9pR4sTe';

test('GitHub refusing the client ID is explained on step 2; editing the ID clears it', async () => {
    const { onCancel } = UnknownApp.args;
    await UnknownApp.run();

    const clientIdStep = page.getByRole('region', { name: 'Client ID' });
    await expect.element(clientIdStep).toHaveTextContent("GitHub didn't accept this client ID.");
    await expect.element(page.getByRole('region', { name: 'The code' })).not.toHaveTextContent("didn't accept");

    await userEvent.type(page.getByRole('textbox', { name: 'Client ID' }), 'x');
    expect(onCancel).toHaveBeenCalled();
});

test('an app giving expiring tokens unfolds step 1 with the notice; Enter tries again with the same app', async () => {
    const { onStart } = ExpiringToken.args;
    await ExpiringToken.run();

    const appStep = page.getByRole('region', { name: "Your organization's app" });
    await expect.element(appStep).toHaveTextContent("Your organization's app gives tokens that expire.");
    await expect.element(appStep).toHaveTextContent('In Optional features, opt out of expiring user tokens');
    await expect.element(page.getByRole('region', { name: 'Client ID (done)' })).toHaveTextContent(CLIENT_ID);

    await userEvent.keyboard('{Enter}');
    expect(onStart).toHaveBeenCalledWith(CLIENT_ID, 'acme-health');
});

test('an expired code is explained on step 3, where Enter gets a new one', async () => {
    const { onStart } = Expired.args;
    await Expired.run();

    const codeStep = page.getByRole('region', { name: 'The code' });
    await expect.element(codeStep).toHaveTextContent('The code expired before it was used on GitHub.');
    await expect.element(codeStep.getByRole('button', { name: 'Get a new code' })).toBeVisible();
    await expect.element(page.getByRole('region', { name: 'Client ID (done)' })).toBeVisible();

    await userEvent.keyboard('{Enter}');
    expect(onStart).toHaveBeenCalledWith(CLIENT_ID, null);
});

test('"Enter its client ID" folds step 1 and puts the cursor in the field', async () => {
    await Fresh.run();

    await userEvent.click(page.getByRole('button', { name: 'Enter its client ID' }));

    await expect.element(page.getByRole('region', { name: "Your organization's app (done)" })).toBeVisible();
    await expect.element(page.getByRole('textbox', { name: 'Client ID' })).toHaveFocus();
});

test('the organization login builds the link to the page where the app is created', async () => {
    const { onOpenUrl } = Fresh.args;
    await Fresh.run();

    await userEvent.click(page.getByRole('button', { name: 'Open on GitHub' }));
    expect(onOpenUrl).toHaveBeenCalledWith('https://github.com/organizations/acme-health/settings/applications/new');

    await userEvent.fill(page.getByRole('textbox', { name: 'Your organization on GitHub' }), 'not a login');
    await expect.element(page.getByRole('button', { name: 'Open on GitHub' })).not.toBeInTheDocument();
});

test('with the code shown, Enter copies it and opens GitHub; Esc and Change abandon it', async () => {
    const { onOpen, onCancel } = CodeShown.args;
    await CodeShown.run();

    await userEvent.keyboard('{Enter}');
    expect(onOpen).toHaveBeenCalledTimes(1);

    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
    await userEvent.click(page.getByRole('button', { name: 'Change' }));
    expect(onCancel).toHaveBeenCalledTimes(2);
});

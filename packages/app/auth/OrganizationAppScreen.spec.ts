import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './OrganizationAppScreen.stories.js';

const { CodeShown, Desktop, Expired, ExpiringToken, Fresh, Phone, PhoneCodeShown, PhoneUnknownApp, UnknownApp } =
    composeStories(stories);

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

test('the callback URL is any address, http://localhost, and its copy button copies it', async () => {
    const { onCopy } = Fresh.args;
    await Fresh.run();

    await expect
        .element(page.getByRole('definition').filter({ hasText: 'http://localhost' }))
        .toHaveTextContent('any address works');
    await userEvent.click(page.getByRole('button', { name: 'Copy Authorization callback URL' }));
    expect(onCopy).toHaveBeenCalledWith('http://localhost');
});

test("on the web, Download icon downloads githq's icon", async () => {
    const { onOpenUrl } = Fresh.args;
    await Fresh.run();

    const download = page.getByRole('link', { name: 'Download icon' });
    await expect.element(download).toHaveAttribute('href', 'https://githq.dev/icon-512.png');
    await expect.element(download).toHaveAttribute('download', 'githq.png');
    expect(onOpenUrl).not.toHaveBeenCalled();
});

test("on the desktop, Download icon opens githq's icon on githq.dev, which the desktop app hands to the system browser", async () => {
    const { onOpenUrl } = Desktop.args;
    await Desktop.run();

    await userEvent.click(page.getByRole('button', { name: 'Download icon' }));
    expect(onOpenUrl).toHaveBeenCalledWith('https://githq.dev/icon-512.png');
});

test('Back is a 32px hit area with a focus ring, its arrow where the headline starts', async () => {
    await Fresh.run();

    const back = page.getByRole('link', { name: 'Other ways to sign in' }).element();
    const headline = page.getByRole('heading', { level: 1 }).element();
    const arrow = back.querySelector('svg');
    expect(back.getBoundingClientRect().height).toBeGreaterThanOrEqual(32);
    expect(arrow?.getBoundingClientRect().left).toBe(headline.getBoundingClientRect().left);

    // Past the top bar's links, by the keyboard: the ring is for keyboard focus.
    for (let presses = 0; presses < 10 && document.activeElement !== back; presses++) {
        await userEvent.tab();
    }
    expect(document.activeElement).toBe(back);
    expect(getComputedStyle(back).outlineStyle).toBe('solid');
    expect(getComputedStyle(back).outlineWidth).toBe('2px');
});

test("on the phone, the page is this iPhone's: back to Sign in in the top bar, none of the web's or the desktop's chrome", async () => {
    await Phone.run();

    await expect.element(page.getByRole('button', { name: 'Back to Sign in' })).toBeVisible();
    await expect.element(page.getByText('straight to this iPhone, into its Keychain', { exact: false })).toBeVisible();
    await expect.element(page.getByRole('link', { name: 'Other ways to sign in' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('link', { name: 'Back' })).not.toBeInTheDocument();
    await expect.element(page.getByText('Free and open source')).not.toBeInTheDocument();
});

test("on the phone, each value to type into GitHub has its own copy button, a finger's size", async () => {
    const { onCopy } = Phone.args;
    await Phone.run();

    for (const [label, value] of [
        ['Application name', 'githq'],
        ['Homepage URL', 'https://githq.dev'],
        ['Authorization callback URL', 'http://localhost'],
    ]) {
        const copy = page.getByRole('button', { name: `Copy ${label}` });
        const box = copy.element().getBoundingClientRect();
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        await userEvent.click(copy);
        expect(onCopy).toHaveBeenLastCalledWith(value);
    }

    await userEvent.click(page.getByRole('button', { name: 'Copy link' }));
    expect(onCopy).toHaveBeenLastCalledWith('https://github.com/organizations/acme-health/settings/applications/new');
});

test("on the phone, Save icon opens githq's icon outside the app", async () => {
    const { onOpenUrl } = Phone.args;
    await Phone.run();

    await userEvent.click(page.getByRole('button', { name: 'Save icon' }));
    expect(onOpenUrl).toHaveBeenCalledWith('https://githq.dev/icon-512.png');
});

test('on the phone, "Copy code and open GitHub" is the code\'s main action, Cancel abandons it; no key hints', async () => {
    const { onOpen, onCancel } = PhoneCodeShown.args;
    await PhoneCodeShown.run();

    await expect.element(page.getByText('Waiting for GitHub…')).toBeVisible();
    const open = page.getByRole('button', { name: 'Copy code and open GitHub' });
    await expect.element(open).not.toHaveTextContent('↵');
    await userEvent.click(open);
    expect(onOpen).toHaveBeenCalledTimes(1);

    await userEvent.click(page.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
});

test('on the phone, GitHub refusing the client ID is explained on step 2; Show the steps opens step 1', async () => {
    await PhoneUnknownApp.run();

    const clientIdStep = page.getByRole('region', { name: 'Client ID' });
    await expect.element(clientIdStep).toHaveTextContent("GitHub didn't accept this client ID.");
    await userEvent.click(clientIdStep.getByRole('button', { name: 'Show the steps' }));
    await expect.element(page.getByRole('region', { name: "Your organization's app", exact: true })).toBeVisible();
});

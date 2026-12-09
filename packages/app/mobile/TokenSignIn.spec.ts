import { assert } from '@nzyme/utils/assert.js';
import { composeStories } from '@storybook/vue3';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './TokenSignIn.stories.js';

const { Refused, SignInWithToken, Unchecked } = composeStories(stories);

test('Sign in sends the pasted token without the spaces around it; an empty field sends nothing', async () => {
    const { onSignIn } = SignInWithToken.args;
    await SignInWithToken.run();
    const submit = page.getByRole('button', { name: 'Sign in', exact: true });

    await userEvent.click(submit);
    expect(onSignIn).not.toHaveBeenCalled();

    await userEvent.type(page.getByRole('textbox', { name: 'Token' }), '  ghp_token  ');
    await userEvent.click(submit);
    expect(onSignIn).toHaveBeenCalledWith('ghp_token');
});

test('a refused token turns the field red with why, until the token is edited', async () => {
    await Refused.run();
    const field = page.getByRole('textbox', { name: 'Token' });

    await expect.element(field).toHaveAttribute('aria-invalid', 'true');
    await expect.element(field).toHaveAccessibleDescription("GitHub didn't accept this token.");

    await userEvent.type(field, 'x');
    await expect.element(field).not.toHaveAttribute('aria-invalid');
    await expect.element(page.getByText("GitHub didn't accept this token.")).not.toBeInTheDocument();
});

test('GitHub out of reach keeps the token and the field as they are, with a notice until the token is sent again', async () => {
    const { onSignIn } = Unchecked.args;
    await Unchecked.run();
    const field = page.getByRole('textbox', { name: 'Token' });
    const notice = page.getByText("githq can't reach GitHub.");

    await expect.element(notice).toBeVisible();
    await expect.element(page.getByText('Check your connection and try again.')).toBeVisible();
    await expect.element(field).not.toHaveAttribute('aria-invalid');
    await expect.element(field).toHaveValue('ghp_R7kQ2mVx9TfLc4Wn8YpZ1sHd3JbE6uAo0Gt5');
    await expect.element(page.getByText("GitHub didn't accept this token.")).not.toBeInTheDocument();

    // Asked again, and this time GitHub takes its time.
    assert(onSignIn);
    vi.mocked(onSignIn).mockImplementation(() => new Promise<void>(() => {}));
    await userEvent.click(page.getByRole('button', { name: 'Sign in', exact: true }));
    await expect.element(notice).not.toBeInTheDocument();
    expect(onSignIn).toHaveBeenLastCalledWith('ghp_R7kQ2mVx9TfLc4Wn8YpZ1sHd3JbE6uAo0Gt5');
});

test('editing the token clears the notice of GitHub out of reach', async () => {
    await Unchecked.run();

    await userEvent.type(page.getByRole('textbox', { name: 'Token' }), 'x');
    await expect.element(page.getByText("githq can't reach GitHub.")).not.toBeInTheDocument();
});

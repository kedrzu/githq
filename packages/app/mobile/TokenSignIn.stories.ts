import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { TokenUncheckedError } from '@/auth/useTokenForm.js';
import { withPhoneLayout } from '@/testing/withPhoneLayout.js';

import TokenSignIn from './TokenSignIn.vue';

const meta = {
    component: TokenSignIn,
    args: { onSignIn: fn(), onBack: fn() },
    // As wide as an iPhone, in the phone layout.
    decorators: [() => ({ template: '<div style="width: 390px"><story /></div>' }), withPhoneLayout(true)],
} satisfies Meta<typeof TokenSignIn>;

export default meta;

type Story = StoryObj<typeof meta>;

/** IP7: the token sign-in, its field empty. */
export const SignInWithToken: Story = {};

/** Sign in tapped: busy while GitHub is asked about the token (here, never). */
export const SigningIn: Story = {
    args: { onSignIn: fn(() => new Promise<void>(() => {})) },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.type(
            canvas.getByRole('textbox', { name: 'Token' }),
            'ghp_R7kQ2mVx9TfLc4Wn8YpZ1sHd3JbE6uAo0Gt5',
        );
        const submit = canvas.getByRole('button', { name: 'Sign in' });
        await userEvent.click(submit);
        await expect(submit).toHaveAttribute('aria-busy', 'true');
    },
};

/** IP8: GitHub refused the token pasted: the field red, with why under it. */
export const Refused: Story = {
    args: { onSignIn: fn(() => Promise.reject(new Error('Refused'))) },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.type(
            canvas.getByRole('textbox', { name: 'Token' }),
            'ghp_R7kQ2mVx9TfLc4Wn8YpZ1sHd3JbE6uAo0Gt5',
        );
        await userEvent.click(canvas.getByRole('button', { name: 'Sign in' }));
        await expect(await canvas.findByText("GitHub didn't accept this token.")).toBeVisible();
    },
};

/** IP12: GitHub couldn't be asked about the token (no network, a timeout, its 5xx): the token kept, a notice above. */
export const Unchecked: Story = {
    args: { onSignIn: fn(() => Promise.reject(new TokenUncheckedError('Unchecked'))) },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.type(
            canvas.getByRole('textbox', { name: 'Token' }),
            'ghp_R7kQ2mVx9TfLc4Wn8YpZ1sHd3JbE6uAo0Gt5',
        );
        await userEvent.click(canvas.getByRole('button', { name: 'Sign in' }));
        await expect(await canvas.findByText("githq can't reach GitHub.")).toBeVisible();
    },
};

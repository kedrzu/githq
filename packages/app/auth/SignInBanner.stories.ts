import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import { withPhoneLayout } from '@/testing/withPhoneLayout.js';

import SignInBanner from './SignInBanner.vue';

const meta = {
    component: SignInBanner,
    args: { failure: 'cancelled', onTryAgain: fn(), onDismiss: fn() },
    // The story frame is narrower than a phone's width: the computer's layout unless a story says otherwise.
    decorators: [withPhoneLayout(false)],
} satisfies Meta<typeof SignInBanner>;

export default meta;

type Story = StoryObj<typeof meta>;

/** G33: back from GitHub after "Cancel" on its consent screen. */
export const Cancelled: Story = {};

/** Back from GitHub, but the sign-in could not be finished (a foreign `state`, a refused code, the network). */
export const Failed: Story = { args: { failure: 'failed' } };

/** GitHub granted fewer scopes than githq asked for. */
export const MissingScopes: Story = { args: { failure: 'missingScopes' } };

/** Signed out because GitHub stopped accepting the stored token. */
export const TokenRejected: Story = { args: { failure: 'tokenRejected' } };

/** Signed out because GitHub stopped accepting the token of the organization's own app (G30's notice). */
export const OrganizationAppRejected: Story = { args: { failure: 'organizationAppRejected' } };

/** MB276: on a phone the detail doesn't fit the line, so the title alone says what happened. */
export const PhoneCancelled: Story = {
    decorators: [() => ({ template: '<div style="width: 390px"><story /></div>' }), withPhoneLayout(true)],
};

/** MB276's caption: a sign-in that failed on the way back, on a phone. */
export const PhoneFailed: Story = { ...PhoneCancelled, args: { failure: 'failed' } };

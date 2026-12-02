import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import { withPhoneLayout } from '@/testing/withPhoneLayout.js';

import type { OrganizationApp } from './OrganizationApps.js';
import SignInColumn from './SignInColumn.vue';

const ACME: OrganizationApp = { clientId: 'Ov23liA7fQk2mZ9xWb4e', organization: 'acme-health', lastUsedAt: 2 };
const TYPED_ID: OrganizationApp = { clientId: 'Ov23liKd3sP8vYt1nQ6r', organization: null, lastUsedAt: 1 };

const meta = {
    component: SignInColumn,
    args: { apps: [], returnQuery: { next: '/pulls' }, onSignIn: fn(), onForget: fn() },
    // The story frame is narrower than a phone's width: the computer's layout unless a story says otherwise.
    decorators: [withPhoneLayout(false)],
} satisfies Meta<typeof SignInColumn>;

export default meta;

type Story = StoryObj<typeof meta>;

/** G32: the web's Sign in page, before any organization app was used here. */
export const Web: Story = {};

/** G34: one organization app remembered, ↵ signs in with it. */
export const OneRememberedApp: Story = { args: { apps: [ACME] } };

/** G35: two remembered, the most recent one highlighted; the other was typed in as a client ID alone. */
export const TwoRememberedApps: Story = { args: { apps: [ACME, TYPED_ID] } };

/** S5: the desktop app's, with its wordmark and the data staying on this computer. */
export const Desktop: Story = { args: { desktop: true } };

/** S9: the desktop app's, with two remembered apps. */
export const DesktopRememberedApps: Story = { args: { desktop: true, apps: [ACME, TYPED_ID] } };

/** After a failed attempt: "Get a new code", what GitHub asks for behind "Why?". */
export const Retry: Story = { args: { desktop: true, retry: true } };

/** MB275: the web's Sign in page on a phone, its column at the phone's width. */
export const Phone: Story = {
    decorators: [() => ({ template: '<div style="width: 350px"><story /></div>' }), withPhoneLayout(true)],
};

/** MB277: one organization app remembered, on a phone. */
export const PhoneRememberedApp: Story = {
    args: { apps: [ACME] },
    decorators: [() => ({ template: '<div style="width: 350px"><story /></div>' }), withPhoneLayout(true)],
};

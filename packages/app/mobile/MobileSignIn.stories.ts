import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import type { OrganizationApp } from '@/auth/OrganizationApps.js';
import { withPhoneLayout } from '@/testing/withPhoneLayout.js';

import MobileSignIn from './MobileSignIn.vue';

const ACME: OrganizationApp = { clientId: 'Ov23liA7fQk2mZ9xWb4e', organization: 'acme-health', lastUsedAt: 2 };

const meta = {
    component: MobileSignIn,
    args: { apps: [], returnQuery: { next: '/pulls' }, onSignIn: fn(), onForget: fn(), onDismiss: fn() },
    // As wide as an iPhone, in the phone layout.
    decorators: [() => ({ template: '<div style="width: 390px"><story /></div>' }), withPhoneLayout(true)],
} satisfies Meta<typeof MobileSignIn>;

export default meta;

type Story = StoryObj<typeof meta>;

/** IP1: the phone app's sign-in, before any organization app was used on this iPhone. */
export const SignIn: Story = {};

/** IP1 with an organization app remembered on this iPhone. */
export const RememberedApp: Story = { args: { apps: [ACME] } };

/** Signed out because GitHub stopped accepting the kept token: the banner at the top. */
export const TokenRejected: Story = { args: { failure: 'tokenRejected' } };

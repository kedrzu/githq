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

/** IP4: GitHub's code being traded for a token: Sign in with GitHub says "Signing in…", the other ways in disabled. */
export const SigningIn: Story = { args: { busy: true } };

/** IP5: back from GitHub's page with access declined there. */
export const CancelledOnGitHub: Story = { args: { failure: 'cancelled' } };

/** IP6: the sign-in couldn't finish. */
export const SignInFailed: Story = { args: { failure: 'failed' } };

/** IP6: GitHub or githq's token service out of reach. */
export const Offline: Story = { args: { failure: 'offline' } };

/** IP6: GitHub granted less than githq asks for. */
export const MissingScopes: Story = { args: { failure: 'missingScopes' } };

/** IP6: the Keychain does not work, so the sign-in lasts this run only. */
export const NoKeychain: Story = { args: { failure: 'noKeychain' } };

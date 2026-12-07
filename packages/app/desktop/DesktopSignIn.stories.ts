import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import DesktopSignIn from './DesktopSignIn.vue';

const meta = {
    component: DesktopSignIn,
    args: { state: { kind: 'idle' }, persistent: true, onStart: fn(), onReopen: fn(), onCancel: fn() },
    // As tall as the desktop app's window: the screen fills it.
    render: args => ({
        components: { DesktopSignIn },
        setup: () => ({ args }),
        template: '<div style="height: 100vh"><DesktopSignIn v-bind="args" /></div>',
    }),
} satisfies Meta<typeof DesktopSignIn>;

export default meta;

type Story = StoryObj<typeof meta>;

/** S5: before signing in, with the organization's own app, what GitHub will ask for and that the data stays on this computer. */
export const BeforeSigningIn: Story = {};

/** Opening GitHub in the browser: the button is busy. */
export const Requesting: Story = { args: { state: { kind: 'requesting' } } };

/** S10: GitHub open in the browser, githq waiting for it to come back. */
export const Waiting: Story = {
    args: { state: { kind: 'waiting', authorizeUrl: 'https://github.com/login/oauth/authorize?client_id=Ov23li' } },
};

/** S11: the user cancelled on GitHub. */
export const Denied: Story = { args: { state: { kind: 'failed', failure: 'denied' } } };

/** S12: GitHub did not send the browser back within 10 minutes. */
export const TimedOut: Story = { args: { state: { kind: 'failed', failure: 'timedOut' } } };

/** S12's other lines: GitHub or githq's sign-in service could not be reached. */
export const Offline: Story = { args: { state: { kind: 'failed', failure: 'offline' } } };

/** S12's other lines: GitHub granted fewer scopes than githq asks for, so the token was refused. */
export const MissingScopes: Story = { args: { state: { kind: 'failed', failure: 'missingScopes' } } };

/** S12's other lines: the system browser could not be opened. */
export const NoBrowser: Story = { args: { state: { kind: 'failed', failure: 'noBrowser' } } };

/** S12's other lines: anything else went wrong. */
export const Failed: Story = { args: { state: { kind: 'failed', failure: 'failed' } } };

/** S4: no system keychain, so the user will sign in again at the next start. */
export const NoKeychain: Story = { args: { persistent: false } };

/** Signed out because GitHub stopped accepting the kept token. */
export const SignedOut: Story = { args: { signedOut: true } };

/** S8: one organization app remembered on this computer. */
export const OneRememberedApp: Story = {
    args: { apps: [{ clientId: 'Ov23liA7fQk2mZ9xWb4e', organization: 'acme-health', lastUsedAt: 2 }] },
};

/** S9: two remembered, the one typed in as a client ID alone second. */
export const TwoRememberedApps: Story = {
    args: {
        apps: [
            { clientId: 'Ov23liA7fQk2mZ9xWb4e', organization: 'acme-health', lastUsedAt: 2 },
            { clientId: 'Ov23liKd3sP8vYt1nQ6r', organization: null, lastUsedAt: 1 },
        ],
    },
};

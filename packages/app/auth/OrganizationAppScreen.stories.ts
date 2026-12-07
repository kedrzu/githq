import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import { SAMPLE_VIEWER } from '@/testing/sampleViewer.js';
import { withPhoneLayout } from '@/testing/withPhoneLayout.js';

import OrganizationAppScreen from './OrganizationAppScreen.vue';

const CLIENT_ID = 'Ov23liA7kQ2mX9pR4sTe';
const CODE = { userCode: 'WDJB-MJHT', verificationUri: 'https://github.com/login/device', expiresIn: 900 };

const meta = {
    component: OrganizationAppScreen,
    args: {
        state: { kind: 'idle' },
        origin: 'https://githq.dev',
        otherWaysLink: '/login',
        appLink: '/',
        onStart: fn(),
        onOpen: fn(),
        onCancel: fn(),
        onCopy: fn(),
        onOpenUrl: fn(),
    },
} satisfies Meta<typeof OrganizationAppScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

/** G20: the three steps, step 1 open with the organization's login building the link to GitHub's new-app page. */
export const Fresh: Story = { args: { organization: 'acme-health' } };

/** Asking GitHub for a code: Continue is busy. */
export const Requesting: Story = { args: { state: { kind: 'requesting' }, clientId: CLIENT_ID } };

/** G22: the code, steps 1 and 2 folded; also where a remembered app's link starts. */
export const CodeShown: Story = { args: { state: { kind: 'waiting', code: CODE }, clientId: CLIENT_ID } };

/** G23: GitHub refused the client ID — no such OAuth App, or its Device Flow is off; the notice is on step 2. */
export const UnknownApp: Story = {
    args: { state: { kind: 'failed', failure: 'unknownApp' }, clientId: CLIENT_ID },
};

/** G25: the code expired before it was used; step 3 offers a new one. */
export const Expired: Story = { args: { state: { kind: 'failed', failure: 'expired' }, clientId: CLIENT_ID } };

/** G26: the user cancelled on GitHub's screen. */
export const Denied: Story = { args: { state: { kind: 'failed', failure: 'denied' }, clientId: CLIENT_ID } };

/** G27: GitHub could not be reached before a code was given: the notice is on step 2, and Continue tries again. */
export const Offline: Story = { args: { state: { kind: 'failed', failure: 'offline' }, clientId: CLIENT_ID } };

/** Anything else went wrong before a code was given. */
export const Failed: Story = { args: { state: { kind: 'failed', failure: 'failed' }, clientId: CLIENT_ID } };

/** G28: the app gives expiring tokens: step 1 unfolds with the notice and the setting to change. */
export const ExpiringToken: Story = {
    args: {
        state: { kind: 'failed', failure: 'expiringToken' },
        clientId: CLIENT_ID,
        organization: 'acme-health',
    },
};

/** G29: GitHub granted fewer scopes than githq asks for. */
export const MissingScopes: Story = {
    args: { state: { kind: 'failed', failure: 'missingScopes' }, clientId: CLIENT_ID },
};

/** G30: GitHub stopped accepting the session's organization app; the last client ID is filled in. */
export const AppStoppedWorking: Story = { args: { rejected: true, clientId: CLIENT_ID } };

/** G31: opened while signed in through an organization's app. */
export const SignedIn: Story = {
    args: {
        session: { login: SAMPLE_VIEWER.login, avatarUrl: SAMPLE_VIEWER.avatarUrl, clientId: CLIENT_ID },
    },
};

/** Opened while signed in through githq's own app. */
export const SignedInThroughGithqApp: Story = {
    args: { session: { login: SAMPLE_VIEWER.login, avatarUrl: SAMPLE_VIEWER.avatarUrl, clientId: null } },
};

/** S6: in the desktop app's window, the token going straight to this computer. */
export const Desktop: Story = { args: { app: 'desktop', otherWaysLink: '/' } };

/** S7: the code in the desktop app's window. */
export const DesktopCodeShown: Story = {
    args: { app: 'desktop', otherWaysLink: '/', state: { kind: 'waiting', code: CODE }, clientId: CLIENT_ID },
};

// The phone app's page, as wide and tall as an iPhone, in the phone layout: the page scrolls under its top bar.
const phoneDecorators = [
    () => ({ template: '<div style="width: 390px; height: 844px"><story /></div>' }),
    withPhoneLayout(true),
];

/** IP13: in the phone app, the whole page: step 1 with each value's copy button, step 2's field. */
export const Phone: Story = {
    args: { app: 'phone', otherWaysLink: '/', organization: 'acme-health' },
    decorators: phoneDecorators,
};

/** IP14: the code in the phone app, "Copy code and open GitHub" its main action. */
export const PhoneCodeShown: Story = {
    args: { app: 'phone', otherWaysLink: '/', state: { kind: 'waiting', code: CODE }, clientId: CLIENT_ID },
    decorators: phoneDecorators,
};

/** IP15: GitHub refused the client ID in the phone app: the notice on step 2. */
export const PhoneUnknownApp: Story = {
    args: { app: 'phone', otherWaysLink: '/', state: { kind: 'failed', failure: 'unknownApp' }, clientId: CLIENT_ID },
    decorators: phoneDecorators,
};

/** G27 in the phone app: GitHub out of reach before a code was given: the notice on step 2, Continue tries again. */
export const PhoneOffline: Story = {
    args: { app: 'phone', otherWaysLink: '/', state: { kind: 'failed', failure: 'offline' }, clientId: CLIENT_ID },
    decorators: phoneDecorators,
};

/** G28 in the phone app: the app gives expiring tokens: step 1 unfolds with the notice and the setting to change. */
export const PhoneExpiringToken: Story = {
    args: {
        app: 'phone',
        otherWaysLink: '/',
        state: { kind: 'failed', failure: 'expiringToken' },
        clientId: CLIENT_ID,
        organization: 'acme-health',
    },
    decorators: phoneDecorators,
};

/** G31 in the phone app: opened while signed in through an organization's app. */
export const PhoneSignedIn: Story = {
    args: {
        app: 'phone',
        otherWaysLink: '/',
        session: { login: SAMPLE_VIEWER.login, avatarUrl: SAMPLE_VIEWER.avatarUrl, clientId: CLIENT_ID },
    },
    decorators: phoneDecorators,
};

/** In the phone app, opened while signed in through githq's own app. */
export const PhoneSignedInThroughGithqApp: Story = {
    args: {
        app: 'phone',
        otherWaysLink: '/',
        session: { login: SAMPLE_VIEWER.login, avatarUrl: SAMPLE_VIEWER.avatarUrl, clientId: null },
    },
    decorators: phoneDecorators,
};

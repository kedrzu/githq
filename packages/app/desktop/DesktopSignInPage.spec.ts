import type { OAuthCredentials } from '@githq/github/oauth.js';
import { LanguageContext } from '@nzyme/i18n/LanguageContext.js';
import { createPromise } from '@nzyme/utils/createPromise.js';
import type { PromiseWrapper } from '@nzyme/utils/createPromise.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { IocPlugin } from '@nzyme/vue-ioc/IocPlugin.js';
import { expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createApp } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { AuthStore } from '@/auth/AuthStore.js';
import { TokenVault } from '@/auth/TokenVault.js';
import type { TokenVaultShape } from '@/auth/TokenVault.js';
import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import { Browser } from '@/services/Browser.js';
import type { BrowserShape } from '@/services/Browser.js';

import DesktopSignInPage from './DesktopSignInPage.vue';
import { NativeBridge } from './NativeBridge.js';
import type { LoopbackCode, NativeBridgeShape } from './NativeBridge.js';

const VIEWER = { login: 'octocat', name: null, avatarUrl: 'https://avatars.test/octocat' };

test('leaving the page closes the port and abandons the attempt: a code the browser brings back afterwards is not traded', async () => {
    const { leave, auth, vault, native, fetched } = mount();

    await userEvent.click(page.getByRole('button', { name: 'Sign in with GitHub' }));
    await expect.element(page.getByRole('heading', { name: 'Finish signing in in your browser' })).toBeVisible();
    expect(native.opened).toEqual([expect.stringMatching(/^https:\/\/github\.com\/login\/oauth\/authorize\?/)]);

    leave();
    expect(native.invoked).toContain('loopback_cancel');
    native.finishes[0]?.resolve({ code: 'abc123' });
    await new Promise(resolve => {
        setTimeout(resolve, 20);
    });

    expect(fetched).toEqual([]);
    expect(auth.signedIn).toBe(false);
    expect(vault.read()).toBeNull();
});

test('Esc stops waiting: the port closes and the sign-in comes back', async () => {
    const { native } = mount();

    await userEvent.click(page.getByRole('button', { name: 'Sign in with GitHub' }));
    await expect.element(page.getByRole('heading', { name: 'Finish signing in in your browser' })).toBeVisible();

    await userEvent.keyboard('{Escape}');

    await expect.element(page.getByRole('button', { name: 'Sign in with GitHub' })).toBeVisible();
    expect(native.invoked.filter(command => command === 'loopback_cancel')).toHaveLength(1);
});

/**
 * The page in an app of its own, signed out, with the native side faked and a GitHub that names the owner of any
 * token; the token is kept in memory and pages opened beside the app are only recorded.
 */
function mount() {
    const native = createFakeNative();
    const fetched: string[] = [];
    const stored = new Map<string, string>();
    let credentials: OAuthCredentials | null = null;

    const container = createContainer();
    const browser: BrowserShape = {
        ...createContainer().resolve(Browser),
        fetch: input => {
            fetched.push(input instanceof Request ? input.url : String(input));
            return Promise.resolve(Response.json({ data: { viewer: VIEWER } }));
        },
        localStorage: {
            getItem: key => stored.get(key) ?? null,
            setItem: (key, value) => {
                stored.set(key, value);
            },
            removeItem: key => {
                stored.delete(key);
            },
        },
    };
    const vault: TokenVaultShape = {
        persistent: true,
        read: () => credentials,
        write: value => {
            credentials = value;
        },
        remove: () => {
            credentials = null;
        },
        onChange: () => {},
    };
    container.set(LanguageContext, () => APP_LANGUAGE);
    container.set(Browser, browser);
    container.set(TokenVault, vault);
    container.set(NativeBridge, native.bridge);

    const host = document.createElement('div');
    document.body.append(host);
    const app = createApp(DesktopSignInPage, { signedOut: false });
    app.use(IocPlugin, { container });
    // The organization apps' links need a router; any path renders nothing.
    app.use(
        createRouter({
            history: createMemoryHistory(),
            routes: [{ path: '/:path(.*)*', component: { render: () => null } }],
        }),
    );
    app.mount(host);
    onTestFinished(leave);

    return {
        /** Leaves the page, as navigating away does. */
        leave,
        native,
        /** What the page fetched: the Worker's exchange, GitHub. */
        fetched,
        auth: container.resolve(AuthStore),
        vault,
    };

    function leave() {
        if (host.isConnected) {
            app.unmount();
            host.remove();
        }
    }
}

/** The native side: the loopback commands answered by the test, the system browser a log. */
function createFakeNative() {
    const invoked: string[] = [];
    const opened: string[] = [];
    const finishes: PromiseWrapper<LoopbackCode>[] = [];
    const notExpected = () => Promise.reject(new Error('Not expected'));
    const bridge: NativeBridgeShape = {
        startLoopbackSignIn: () => {
            invoked.push('loopback_start');
            return Promise.resolve({ port: 51_234 });
        },
        finishLoopbackSignIn: () => {
            invoked.push('loopback_finish');
            const finish = createPromise<LoopbackCode>();
            finishes.push(finish);
            return finish.promise;
        },
        cancelLoopbackSignIn: () => {
            invoked.push('loopback_cancel');
            return Promise.resolve();
        },
        openExternal: url => {
            opened.push(url);
            return Promise.resolve();
        },
        loadToken: notExpected,
        saveToken: notExpected,
        deleteToken: notExpected,
        startDeviceSignIn: notExpected,
        finishDeviceSignIn: notExpected,
        onUpdateState: notExpected,
        checkForUpdate: notExpected,
        setUpdateStream: notExpected,
        updateStatus: notExpected,
        restartToUpdate: notExpected,
        readJobLog: notExpected,
        uploadAttachment: notExpected,
        cancelAttachment: notExpected,
        onWindowResized: notExpected,
        isFullscreen: notExpected,
        onScrollPhase: notExpected,
        takeOpenedLink: notExpected,
        onLinkOpened: notExpected,
        onCloseWindowPressed: notExpected,
        startAuthSession: notExpected,
    };

    return { bridge, invoked, opened, finishes };
}

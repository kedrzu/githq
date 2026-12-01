import type { OAuthCredentials } from '@githq/github/oauth.js';
import { LanguageContext } from '@nzyme/i18n/LanguageContext.js';
import { createPromise } from '@nzyme/utils/createPromise.js';
import type { PromiseWrapper } from '@nzyme/utils/createPromise.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { IocPlugin } from '@nzyme/vue-ioc/IocPlugin.js';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createApp } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { AuthStore } from '@/auth/AuthStore.js';
import { DeviceFlow } from '@/auth/DeviceFlow.js';
import type { DeviceCode, DeviceGrant } from '@/auth/DeviceFlow.js';
import { TokenVault } from '@/auth/TokenVault.js';
import type { TokenVaultShape } from '@/auth/TokenVault.js';
import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import { Browser } from '@/services/Browser.js';
import type { BrowserShape } from '@/services/Browser.js';

import DesktopSignInPage from './DesktopSignInPage.vue';
import type { NativeBridgeShape } from './NativeBridge.js';
import { createNativeDeviceFlow } from './NativeDeviceFlow.js';

const VIEWER = { login: 'octocat', name: null, avatarUrl: 'https://avatars.test/octocat' };
const CODE: DeviceCode = { userCode: 'WDJB-MJHT', verificationUri: 'https://github.com/login/device', expiresIn: 900 };

test('leaving the page abandons the attempt: a token approved afterwards is not accepted', async () => {
    const { leave, auth, vault, finishes } = mount();

    await userEvent.click(page.getByRole('button', { name: 'Sign in with GitHub' }));
    await expect.element(page.getByText(CODE.userCode)).toBeVisible();

    leave();
    finishes[0]?.resolve({ token: 'gho_octocat', scope: 'repo,project,read:org', refreshToken: null, expiresIn: null });
    await new Promise(resolve => {
        setTimeout(resolve, 20);
    });

    expect(auth.signedIn).toBe(false);
    expect(vault.read()).toBeNull();
});

test('"Copy code and open GitHub" copies the code and opens GitHub\'s page', async () => {
    const { opened } = mount();
    // The test browser may not write to the system clipboard.
    const copy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    onTestFinished(() => copy.mockRestore());

    await userEvent.click(page.getByRole('button', { name: 'Sign in with GitHub' }));
    await userEvent.click(page.getByRole('button', { name: 'Copy code and open GitHub' }));

    await expect.poll(() => opened).toEqual([CODE.verificationUri]);
    expect(copy).toHaveBeenCalledWith(CODE.userCode);
});

/**
 * The page in an app of its own, signed out, with the native side faked and a GitHub that names the owner of any
 * token; the token is kept in memory and pages opened beside the app are only recorded.
 */
function mount() {
    const finishes: PromiseWrapper<DeviceGrant>[] = [];
    const opened: string[] = [];
    const stored = new Map<string, string>();
    let credentials: OAuthCredentials | null = null;

    const container = createContainer();
    const browser: BrowserShape = {
        ...createContainer().resolve(Browser),
        fetch: () => Promise.resolve(Response.json({ data: { viewer: VIEWER } })),
        localStorage: {
            getItem: key => stored.get(key) ?? null,
            setItem: (key, value) => {
                stored.set(key, value);
            },
            removeItem: key => {
                stored.delete(key);
            },
        },
        openInNewTab: url => {
            opened.push(url);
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
    const bridge: NativeBridgeShape = {
        loadToken: () => Promise.reject(new Error('Not expected')),
        saveToken: () => Promise.reject(new Error('Not expected')),
        deleteToken: () => Promise.reject(new Error('Not expected')),
        openExternal: () => Promise.reject(new Error('Not expected')),
        startDeviceSignIn: () => Promise.resolve(CODE),
        finishDeviceSignIn: () => {
            const finish = createPromise<DeviceGrant>();
            finishes.push(finish);
            return finish.promise;
        },
        onUpdateState: () => Promise.reject(new Error('Not expected')),
        checkForUpdate: () => Promise.reject(new Error('Not expected')),
        setUpdateStream: () => Promise.reject(new Error('Not expected')),
        updateStatus: () => Promise.reject(new Error('Not expected')),
        restartToUpdate: () => Promise.reject(new Error('Not expected')),
        readJobLog: () => Promise.reject(new Error('Not expected')),
        uploadAttachment: () => Promise.reject(new Error('Not expected')),
        cancelAttachment: () => Promise.reject(new Error('Not expected')),
        onWindowResized: () => Promise.reject(new Error('Not expected')),
        isFullscreen: () => Promise.reject(new Error('Not expected')),
        onScrollPhase: () => Promise.reject(new Error('Not expected')),
        takeOpenedLink: () => Promise.reject(new Error('Not expected')),
        onLinkOpened: () => Promise.reject(new Error('Not expected')),
        onCloseWindowPressed: () => Promise.reject(new Error('Not expected')),
    };
    container.set(DeviceFlow, createNativeDeviceFlow(bridge));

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
        finishes,
        opened,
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

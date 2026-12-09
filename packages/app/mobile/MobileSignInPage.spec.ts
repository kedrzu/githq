import { LanguageContext } from '@nzyme/i18n/LanguageContext.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { IocPlugin } from '@nzyme/vue-ioc/IocPlugin.js';
import { expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createApp, defineComponent, h } from 'vue';
import { RouterView, createMemoryHistory, createRouter } from 'vue-router';

import { TokenVault } from '@/auth/TokenVault.js';
import type { TokenVaultShape } from '@/auth/TokenVault.js';
import { NativeBridge } from '@/desktop/NativeBridge.js';
import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import { fakeNativeBridge } from '@/testing/fakeNativeBridge.js';

import MobileSignInPage from './MobileSignInPage.vue';

test("the sheet's failure is forgotten once the sign-in page is left: it does not come back with the page", async () => {
    const { router } = await mount();

    await userEvent.click(page.getByRole('button', { name: 'Sign in with GitHub' }));
    await expect.element(page.getByRole('status')).toBeVisible();

    await router.push('/elsewhere');
    await router.push('/');

    await expect.element(page.getByRole('button', { name: 'Sign in with GitHub' })).toBeVisible();
    await expect.element(page.getByRole('status')).not.toBeInTheDocument();
});

test("dismissing another banner keeps the Keychain's; dismissed, it stays away for the run, past the page", async () => {
    const { router } = await mount({ persistent: false, address: '/?failed=cancelled' });

    await expect.element(page.getByRole('status')).toHaveTextContent('Sign-in cancelled on GitHub.');
    await userEvent.click(page.getByRole('button', { name: 'Dismiss' }));
    await expect.element(page.getByRole('status')).toHaveTextContent("githq can't reach the Keychain");

    await userEvent.click(page.getByRole('button', { name: 'Dismiss' }));
    await expect.element(page.getByRole('status')).not.toBeInTheDocument();

    await router.push('/elsewhere');
    await router.push('/');
    await expect.element(page.getByRole('button', { name: 'Sign in with GitHub' })).toBeVisible();
    await expect.element(page.getByRole('status')).not.toBeInTheDocument();
});

/**
 * The page at `/` of an app of its own, opened at `address`, signed out, beside an empty page at any other address;
 * iOS's sign-in sheet fails at once, and the token is kept in memory, in a vault that is `persistent` or not.
 */
async function mount(options: MountOptions = {}) {
    const container = createContainer();
    const vault: TokenVaultShape = {
        persistent: options.persistent ?? true,
        read: () => null,
        write: () => {},
        remove: () => {},
        onChange: () => {},
    };
    container.set(LanguageContext, () => APP_LANGUAGE);
    container.set(TokenVault, vault);
    container.set(NativeBridge, fakeNativeBridge({ startAuthSession: () => Promise.reject(new Error('No sheet')) }));

    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/', component: MobileSignInPage },
            { path: '/:path(.*)*', component: defineComponent({ render: () => null }) },
        ],
    });
    await router.push(options.address ?? '/');

    const host = document.createElement('div');
    document.body.append(host);
    const app = createApp(defineComponent({ render: () => h(RouterView) }));
    app.use(router);
    app.use(IocPlugin, { container });
    app.mount(host);
    onTestFinished(() => {
        app.unmount();
        host.remove();
    });

    return { router };
}

interface MountOptions {
    /** Whether the token outlives the run (`TokenVault.persistent`); `true` by default. */
    persistent?: boolean;
    /** Where the app opens; `/` by default. */
    address?: string;
}

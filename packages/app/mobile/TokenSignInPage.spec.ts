import { LanguageContext } from '@nzyme/i18n/LanguageContext.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { IocPlugin } from '@nzyme/vue-ioc/IocPlugin.js';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createApp, defineComponent, h } from 'vue';
import { RouterView, createMemoryHistory, createRouter } from 'vue-router';

import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import { Browser } from '@/services/Browser.js';

import TokenSignInPage from './TokenSignInPage.vue';

test.each([
    ['a zero-width space inside', 'ghp_R7kQ2mVx9TfLc4​Wn8YpZ1sHd3JbE6uAo0Gt5'],
    ['a letter beyond Latin-1', 'ghp_R7kQ2mVx9TfLc4Wn8Yр'],
])('a token with %s is refused without asking GitHub, not taken for GitHub out of reach', async (_case, token) => {
    const fetch = await mount();

    await userEvent.fill(page.getByRole('textbox', { name: 'Token' }), token);
    await userEvent.click(page.getByRole('button', { name: 'Sign in', exact: true }));

    await expect
        .element(page.getByRole('textbox', { name: 'Token' }))
        .toHaveAccessibleDescription("GitHub didn't accept this token.");
    await expect.element(page.getByText("githq can't reach GitHub.")).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
});

test('a printable token goes to GitHub, and its 403 is a refusal too', async () => {
    const fetch = await mount();

    await userEvent.fill(page.getByRole('textbox', { name: 'Token' }), 'ghp_R7kQ2mVx9TfLc4Wn8YpZ1sHd3JbE6uAo0Gt5');
    await userEvent.click(page.getByRole('button', { name: 'Sign in', exact: true }));

    await expect
        .element(page.getByRole('textbox', { name: 'Token' }))
        .toHaveAccessibleDescription("GitHub didn't accept this token.");
    expect(fetch).toHaveBeenCalledOnce();
});

/** The page in an app of its own, signed out, with GitHub answering every request with 403. */
async function mount() {
    const fetch = vi.fn(() => Promise.resolve(Response.json({ message: 'Forbidden' }, { status: 403 })));
    const stored = new Map<string, string>();
    const container = createContainer();
    container.set(LanguageContext, () => APP_LANGUAGE);
    container.set(Browser, {
        ...createContainer().resolve(Browser),
        localStorage: {
            getItem: key => stored.get(key) ?? null,
            setItem: (key, value) => {
                stored.set(key, value);
            },
            removeItem: key => {
                stored.delete(key);
            },
        },
        writeCookie: () => {},
        fetch,
    });

    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/:path(.*)*', component: TokenSignInPage }],
    });
    await router.push('/auth/token');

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

    return fetch;
}

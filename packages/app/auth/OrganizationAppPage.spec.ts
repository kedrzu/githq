import type { OAuthCredentials } from '@githq/github/oauth.js';
import { LanguageContext } from '@nzyme/i18n/LanguageContext.js';
import { createPromise } from '@nzyme/utils/createPromise.js';
import type { PromiseWrapper } from '@nzyme/utils/createPromise.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { IocPlugin } from '@nzyme/vue-ioc/IocPlugin.js';
import { expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createApp, defineComponent, h } from 'vue';
import { RouterView, createMemoryHistory, createRouter } from 'vue-router';

import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import { Browser } from '@/services/Browser.js';
import type { BrowserShape } from '@/services/Browser.js';

import { VIEWER_KEY } from './AuthStore.js';
import { DeviceFlow } from './DeviceFlow.js';
import type { DeviceCode, DeviceFlowResult, DeviceGrant } from './DeviceFlow.js';
import { ORGANIZATION_APPS_KEY } from './OrganizationApps.js';
import type { OrganizationApp } from './OrganizationApps.js';
import OrganizationAppPage from './OrganizationAppPage.vue';
import { ORGANIZATION_APP_PATH } from './routeAccess.js';
import { TokenVault } from './TokenVault.js';
import type { TokenVaultShape } from './TokenVault.js';

const CLIENT_ID = 'Ov23liA7kQ2mX9pR4sTe';
const VIEWER = { login: 'mlaine', name: null, avatarUrl: 'https://avatars.test/mlaine' };
const CODE: DeviceCode = { userCode: 'WDJB-MJHT', verificationUri: 'https://github.com/login/device', expiresIn: 900 };
const GRANT: DeviceGrant = { token: 'gho_mlaine', scope: 'repo,project,read:org', refreshToken: null, expiresIn: null };
const REMEMBERED: OrganizationApp = { clientId: CLIENT_ID, organization: 'acme-health', lastUsedAt: 1 };

test('a malformed client ID is refused before GitHub is asked for anything', async () => {
    const { requested } = await mount(ORGANIZATION_APP_PATH);

    await userEvent.fill(page.getByRole('textbox', { name: 'Client ID' }), 'Iv23liQk8mZr3TbXw1Ns');
    await userEvent.click(page.getByRole('button', { name: 'Continue' }));
    await expect.element(page.getByText("This is a GitHub App's client ID.", { exact: false })).toBeVisible();

    await userEvent.fill(page.getByRole('textbox', { name: 'Client ID' }), 'a'.repeat(40));
    await userEvent.click(page.getByRole('button', { name: 'Continue' }));
    await expect.element(page.getByText('This is the client secret.', { exact: false })).toBeVisible();

    expect(requested).toEqual([]);

    await userEvent.fill(page.getByRole('textbox', { name: 'Client ID' }), CLIENT_ID);
    await userEvent.click(page.getByRole('button', { name: 'Continue' }));
    await expect.element(page.getByText(CODE.userCode)).toBeVisible();
    expect(requested).toEqual([CLIENT_ID]);
});

test("a remembered app's link asks for the code at once, steps 1 and 2 folded", async () => {
    const { requested } = await mount(`${ORGANIZATION_APP_PATH}?client_id=${CLIENT_ID}`, { apps: [REMEMBERED] });

    await expect.element(page.getByText(CODE.userCode)).toBeVisible();
    expect(requested).toEqual([CLIENT_ID]);
    await expect.element(page.getByRole('region', { name: "Your organization's app (done)" })).toBeVisible();
    await expect.element(page.getByRole('region', { name: 'Client ID (done)' })).toHaveTextContent(CLIENT_ID);
    await expect.element(page.getByRole('textbox', { name: 'Client ID' })).not.toBeInTheDocument();
});

test('a successful sign-in goes on through home, keeping where the user was heading', async () => {
    const { router, finishes } = await mount(`${ORGANIZATION_APP_PATH}?client_id=${CLIENT_ID}&next=/acme/web/issues/1`);

    await expect.element(page.getByText(CODE.userCode)).toBeVisible();
    finishes[0]?.resolve({ ok: true, value: GRANT });

    await expect
        .poll(() => ({ path: router.currentRoute.value.path, query: router.currentRoute.value.query }))
        .toEqual({ path: '/', query: { next: '/acme/web/issues/1' } });
});

test('the connection lost while waiting for GitHub is explained on the code step, which asks for a new code', async () => {
    const { finishes, requested } = await mount(`${ORGANIZATION_APP_PATH}?client_id=${CLIENT_ID}`);

    await expect.element(page.getByText(CODE.userCode)).toBeVisible();
    finishes[0]?.resolve({ ok: false, failure: 'offline' });

    const codeStep = page.getByRole('region', { name: 'The code' });
    await expect.element(codeStep).toHaveTextContent("githq can't reach GitHub.");
    await userEvent.click(codeStep.getByRole('button', { name: 'Get a new code' }));
    expect(requested).toEqual([CLIENT_ID, CLIENT_ID]);
});

test("after GitHub rejected the organization app's session, the page says so with the last client ID filled in", async () => {
    const { requested } = await mount(`${ORGANIZATION_APP_PATH}?failed=organizationAppRejected`, {
        apps: [REMEMBERED, { clientId: 'Ov23liZZZZZZZZZZZZZZ', organization: 'other', lastUsedAt: 0 }],
    });

    await expect.element(page.getByText("Your organization's app stopped working.")).toBeVisible();
    await expect.element(page.getByRole('textbox', { name: 'Client ID' })).toHaveValue(CLIENT_ID);
    await expect.element(page.getByText('The client ID you signed in with last time.')).toBeVisible();
    expect(requested).toEqual([]);
});

test('opened while signed in through an organization app, it says so and asks for nothing', async () => {
    const { requested } = await mount(`${ORGANIZATION_APP_PATH}?next=/acme/web`, {
        credentials: { accessToken: 'gho_mlaine', refreshToken: null, expiresAt: null, clientId: CLIENT_ID },
    });

    await expect
        .element(page.getByRole('heading', { name: "You're signed in through your organization's app" }))
        .toBeVisible();
    await expect.element(page.getByRole('main')).toHaveTextContent(CLIENT_ID);
    await expect
        .element(page.getByRole('main').getByRole('link', { name: 'Open githq' }))
        .toHaveAttribute('href', '/acme/web');
    await expect.element(page.getByRole('textbox', { name: 'Client ID' })).not.toBeInTheDocument();
    expect(requested).toEqual([]);
});

interface MountOptions {
    /** The organization apps this browser remembers. */
    readonly apps?: readonly OrganizationApp[];
    /** Signed in with these credentials, as `VIEWER`. */
    readonly credentials?: OAuthCredentials;
}

/**
 * The page at `address` in an app of its own, with a GitHub whose device flow gives `CODE` and waits for the test to
 * finish it (`finishes`), and that names `VIEWER` as the owner of any token; pages opened beside the app are only
 * recorded.
 */
async function mount(address: string, options: MountOptions = {}) {
    const requested: (string | null)[] = [];
    const finishes: PromiseWrapper<DeviceFlowResult<DeviceGrant>>[] = [];
    const stored = new Map<string, string>();
    let credentials = options.credentials ?? null;
    if (options.apps) {
        stored.set(ORGANIZATION_APPS_KEY, JSON.stringify(options.apps));
    }
    if (credentials) {
        stored.set(VIEWER_KEY, JSON.stringify(VIEWER));
    }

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
        openInNewTab: () => {},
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
    container.set(DeviceFlow, {
        requestCode: clientId => {
            requested.push(clientId);
            return Promise.resolve({ ok: true, value: CODE });
        },
        awaitGrant: () => {
            const finish = createPromise<DeviceFlowResult<DeviceGrant>>();
            finishes.push(finish);
            return finish.promise;
        },
    });

    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: ORGANIZATION_APP_PATH, component: OrganizationAppPage },
            { path: '/:path(.*)*', component: defineComponent({ render: () => null }) },
        ],
    });
    await router.push(address);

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

    return { router, requested, finishes };
}

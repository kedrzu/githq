/// <reference types="bun" />
import { expect, test } from 'bun:test';

import { createTestSession, TEST_START } from '@/testing/createTestSession.js';

import { AuthStore } from './AuthStore.js';
import { ORGANIZATION_APPS_KEY, OrganizationApps } from './OrganizationApps.js';

const A = 'Ov23liAAAAAAAAAAAAAA';
const B = 'Ov23liBBBBBBBBBBBBBB';
const C = '0123456789abcdef0123';

function setup(stored?: string) {
    const session = createTestSession({ login: 'octocat', answer: () => undefined });
    if (stored !== undefined) {
        session.localStorage.set(ORGANIZATION_APPS_KEY, stored);
    }

    return { session, apps: session.container.resolve(OrganizationApps) };
}

test('remembered apps stay most recent first, without duplicates, and keep a known organization', async () => {
    const { session, apps } = setup();
    apps.remember({ clientId: A, organization: 'acme' });
    await session.clock.advance(1000);
    apps.remember({ clientId: B, organization: null });
    await session.clock.advance(1000);
    apps.remember({ clientId: A, organization: null });

    expect(apps.apps).toEqual([
        { clientId: A, organization: 'acme', lastUsedAt: TEST_START + 2000 },
        { clientId: B, organization: null, lastUsedAt: TEST_START + 1000 },
    ]);

    apps.remember({ clientId: B, organization: 'globex' });
    expect(apps.apps.map(app => [app.clientId, app.organization])).toEqual([
        [B, 'globex'],
        [A, 'acme'],
    ]);
});

test('forgetting an app removes only it', () => {
    const { apps } = setup();
    apps.remember({ clientId: A, organization: 'acme' });
    apps.remember({ clientId: B, organization: null });
    apps.forget(A);

    expect(apps.apps.map(app => app.clientId)).toEqual([B]);
});

test('only the five most recent apps are kept', () => {
    const { apps } = setup();
    for (let index = 0; index < 7; index++) {
        apps.remember({ clientId: `0123456789abcdef012${index}`, organization: null });
    }

    expect(apps.apps).toHaveLength(5);
    expect(apps.apps[0]?.clientId).toBe('0123456789abcdef0126');
});

test('remembered apps survive sign-out and a token rejection', () => {
    const { session, apps } = setup();
    apps.remember({ clientId: A, organization: 'acme' });

    session.container.resolve(AuthStore).signOut();
    expect(apps.apps.map(app => app.clientId)).toEqual([A]);

    session.container.resolve(AuthStore).signOut('tokenRejected');
    expect(apps.apps.map(app => app.clientId)).toEqual([A]);
    expect(session.localStorage.has(ORGANIZATION_APPS_KEY)).toBe(true);
});

test('a malformed entry is dropped, not half-read', () => {
    const good = { clientId: A, organization: 'acme', lastUsedAt: 5 };
    const { apps } = setup(
        JSON.stringify([
            { clientId: 'nope', organization: null, lastUsedAt: 1 },
            { clientId: B, organization: 'not a login', lastUsedAt: 1 },
            { clientId: B, organization: null },
            'text',
            good,
            { ...good, organization: null },
            { clientId: C, organization: null, lastUsedAt: 2 },
        ]),
    );

    expect(apps.apps).toEqual([good, { clientId: C, organization: null, lastUsedAt: 2 }]);
    expect(setup('{"not":"a list"}').apps.apps).toEqual([]);
    expect(setup('{').apps.apps).toEqual([]);
});

test('another tab changing the list is followed', () => {
    const { session, apps } = setup();
    session.fromAnotherTab({
        [ORGANIZATION_APPS_KEY]: JSON.stringify([{ clientId: C, organization: null, lastUsedAt: 1 }]),
    });
    expect(apps.apps.map(app => app.clientId)).toEqual([C]);

    session.clearFromAnotherTab();
    expect(apps.apps).toEqual([]);
});

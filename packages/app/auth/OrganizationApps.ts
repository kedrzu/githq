import { isOAuthAppClientId } from '@githq/github/oauth.js';
import { parseJson } from '@githq/github/utils/parseJson.js';
import type { Resolved } from '@nzyme/ioc/Injectable.js';
import { defineService } from '@nzyme/ioc/Service.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';
import { shallowRef } from 'vue';

import { Browser } from '@/services/Browser.js';
import { Clock } from '@/services/Clock.js';

/** Where the remembered apps are kept: per browser, not per user, and left alone by sign-out. */
export const ORGANIZATION_APPS_KEY = 'githq.organizationApps';

/** How many apps are remembered; the least recently used one makes room for a new one. */
const MAX_REMEMBERED = 5;

/** A GitHub login: letters, digits and single hyphens, at most 39 characters. */
const LOGIN_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

/** An organization's OAuth App the user signed in through before, offered again on the Sign in page. */
export interface OrganizationApp {
    /** The app's public client ID. */
    readonly clientId: string;
    /** The organization that owns it, when the user said so; `null` when they gave only the client ID. */
    readonly organization: string | null;
    /** When the user last signed in through it (epoch ms). */
    readonly lastUsedAt: number;
}

/** The organization apps the user signed in through on this device, most recent first. */
export type OrganizationApps = Resolved<typeof OrganizationApps>;
export const OrganizationApps = defineService({
    name: 'OrganizationApps',
    deps: { browser: Browser, clock: Clock },
    setup({ browser, clock }) {
        const appsRef = shallowRef<readonly OrganizationApp[]>(read());

        // Another tab remembered or forgot one (`null`: it cleared the whole storage).
        browser.onLocalStorageChange(key => {
            if (key === ORGANIZATION_APPS_KEY || key === null) {
                appsRef.value = read();
            }
        });

        return {
            /** The remembered apps, most recent first; reactive. */
            get apps() {
                return appsRef.value;
            },
            remember,
            forget,
        };

        /**
         * Remembers a successful sign-in through the app, now: it moves to the top. A known organization is kept when
         * the sign-in does not name one.
         */
        function remember(app: Pick<OrganizationApp, 'clientId' | 'organization'>) {
            // Read again: another tab may have changed the list since.
            const apps = read();
            const earlier = apps.find(candidate => candidate.clientId === app.clientId);
            const remembered: OrganizationApp = {
                clientId: app.clientId,
                organization: app.organization ?? earlier?.organization ?? null,
                lastUsedAt: clock.now(),
            };
            save(
                [remembered, ...apps.filter(candidate => candidate.clientId !== app.clientId)].slice(0, MAX_REMEMBERED),
            );
        }

        /** Forgets the app with the client ID; the others stay. */
        function forget(clientId: string) {
            save(read().filter(app => app.clientId !== clientId));
        }

        function save(apps: readonly OrganizationApp[]) {
            appsRef.value = apps;
            browser.localStorage.setItem(ORGANIZATION_APPS_KEY, JSON.stringify(apps));
        }

        function read(): readonly OrganizationApp[] {
            const stored = parseJson(browser.localStorage.getItem(ORGANIZATION_APPS_KEY));
            if (!Array.isArray(stored)) {
                return [];
            }

            const apps: OrganizationApp[] = [];
            for (const entry of stored) {
                const app = parseApp(entry);
                if (app !== null && !apps.some(known => known.clientId === app.clientId)) {
                    apps.push(app);
                }
            }

            return apps.slice(0, MAX_REMEMBERED);
        }
    },
});

function parseApp(entry: unknown): OrganizationApp | null {
    if (!isPlainObject(entry)) {
        return null;
    }

    const { clientId, organization, lastUsedAt } = entry;
    if (
        typeof clientId !== 'string' ||
        !isOAuthAppClientId(clientId) ||
        typeof lastUsedAt !== 'number' ||
        !Number.isFinite(lastUsedAt) ||
        (organization !== null && (typeof organization !== 'string' || !LOGIN_PATTERN.test(organization)))
    ) {
        return null;
    }

    return { clientId, organization, lastUsedAt };
}

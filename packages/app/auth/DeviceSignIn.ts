import { hasOAuthScopes, isOAuthAppClientId } from '@githq/github/oauth.js';
import type { Resolved } from '@nzyme/ioc/Injectable.js';
import { defineService } from '@nzyme/ioc/Service.js';
import { assert } from '@nzyme/utils/assert.js';
import { shallowRef } from 'vue';

import { AuthStore } from './AuthStore.js';
import { DeviceFlow } from './DeviceFlow.js';
import type { DeviceCode, DeviceFlowFailure } from './DeviceFlow.js';
import { OrganizationApps } from './OrganizationApps.js';

/**
 * Why a device sign-in did not end signed in: the device flow's reasons ({@link DeviceFlowFailure}); `missingScopes`
 * — GitHub granted less than githq asks for; `expiringToken` — an organization's own app issued a token that expires,
 * which githq cannot renew without the app's secret. Either way the token was refused.
 */
export type DeviceSignInFailure = DeviceFlowFailure | 'missingScopes' | 'expiringToken';

/**
 * Where the device sign-in is: `idle` — nothing started (S1); `requesting` — asking GitHub for a code; `waiting` —
 * the code is shown and githq waits for the user to approve it on GitHub, then for GitHub to say whose the token is
 * (S2); `failed` — the attempt ended without signing in, and a new code is the way on (S3). Signed in, the session
 * moves the app on from the sign-in screen.
 */
export type DeviceSignInState =
    | { readonly kind: 'idle' }
    | { readonly kind: 'requesting' }
    | { readonly kind: 'waiting'; readonly code: DeviceCode }
    | { readonly kind: 'failed'; readonly failure: DeviceSignInFailure };

/** What {@link DeviceSignInShape.start} signs in through beside the client ID. */
export interface DeviceSignInOptions {
    /** The login of the organization owning the app, when the user gave it; remembered with the app. */
    readonly organization: string | null;
}

/** The sign-in with GitHub's device flow, over the platform's {@link DeviceFlow}. */
export interface DeviceSignInShape {
    /** Reactive. */
    readonly state: DeviceSignInState;
    /**
     * Asks GitHub for a new code for the OAuth App `clientId` — an organization's own, of a valid shape — or githq's
     * own with `null` (the desktop app only), abandoning any attempt under way; resolves once the code is shown or the
     * request failed. The rest — waiting for the user, checking the token, signing in — goes on behind it.
     */
    start(clientId: string | null, options?: DeviceSignInOptions): Promise<void>;
    /**
     * Abandons the attempt under way and goes back to `idle`: whatever it still answers — a token too — is dropped.
     */
    cancel(): void;
}

/**
 * The device sign-in of the desktop app (S1–S4) and of an organization's own OAuth App on both platforms: one attempt
 * at a time, each a code from GitHub and a wait for the user to approve it there. A token is accepted only from the
 * attempt still current, only with every scope githq asks for (`hasOAuthScopes`), from an organization's app only when
 * it never expires, and is kept through `AuthStore.signInWithToken` once GitHub has said whose it is. An organization's
 * app signed in through is remembered (`OrganizationApps`).
 */
export type DeviceSignIn = Resolved<typeof DeviceSignIn>;
export const DeviceSignIn = defineService({
    name: 'DeviceSignIn',
    deps: {
        auth: AuthStore,
        flow: DeviceFlow,
        organizationApps: OrganizationApps,
    },
    setup({ auth, flow, organizationApps }): DeviceSignInShape {
        const stateRef = shallowRef<DeviceSignInState>({ kind: 'idle' });
        // Aborted when the attempt is abandoned — started again or cancelled — so nothing it answers later counts.
        let attempt = new AbortController();

        return {
            get state() {
                return stateRef.value;
            },
            start,
            cancel,
        };

        async function start(clientId: string | null, options?: DeviceSignInOptions) {
            assert(clientId === null || isOAuthAppClientId(clientId), 'Not an OAuth App client ID');
            const signal = abandon();
            stateRef.value = { kind: 'requesting' };

            const answer = await flow.requestCode(clientId).catch(() => null);
            if (signal.aborted) {
                return;
            }

            if (!answer?.ok) {
                stateRef.value = { kind: 'failed', failure: answer?.failure ?? 'failed' };
                return;
            }

            stateRef.value = { kind: 'waiting', code: answer.value };
            void finish(signal, clientId, options?.organization ?? null);
        }

        function cancel() {
            abandon();
            stateRef.value = { kind: 'idle' };
        }

        async function finish(signal: AbortSignal, clientId: string | null, organization: string | null) {
            const answer = await flow.awaitGrant(signal).catch(() => null);
            if (signal.aborted) {
                return;
            }

            if (!answer?.ok) {
                settle(signal, answer?.failure ?? 'failed');
                return;
            }

            const grant = answer.value;
            if (!hasOAuthScopes(readScopes(grant.scope))) {
                settle(signal, 'missingScopes');
                return;
            }

            // Renewing it would take the app's secret, which githq never has: the session would end within hours.
            if (clientId !== null && (grant.refreshToken !== null || grant.expiresIn !== null)) {
                settle(signal, 'expiringToken');
                return;
            }

            // Rejects only when abandoned while GitHub was saying whose the token is: then nothing was kept.
            const result = await auth
                .signInWithToken(grant.token, {
                    clientId,
                    refreshToken: grant.refreshToken,
                    expiresIn: grant.expiresIn,
                    signal,
                })
                .catch(() => null);
            if (!result?.ok) {
                settle(signal, 'failed');
                return;
            }

            if (clientId !== null) {
                organizationApps.remember({ clientId, organization });
            }
        }

        /** Ends the attempt with `failure`, unless it was abandoned meanwhile. */
        function settle(signal: AbortSignal, failure: DeviceSignInFailure) {
            if (!signal.aborted) {
                stateRef.value = { kind: 'failed', failure };
            }
        }

        /** Abandons the current attempt; the signal of the next one. */
        function abandon() {
            attempt.abort();
            attempt = new AbortController();
            return attempt.signal;
        }
    },
});

/** GitHub's granted scopes, comma-separated (`repo,project,read:org`), as a list. */
function readScopes(scope: string): string[] {
    return scope
        .split(',')
        .map(part => part.trim())
        .filter(part => part !== '');
}

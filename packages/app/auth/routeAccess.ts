import type { LocationQuery, LocationQueryRaw, RouteLocationRaw } from 'vue-router';

import { SETTINGS_PATH } from '@/settings/settingsRoutes.js';
import { GITHUB_ORIGIN } from '@/tracking/trackingRoutes.js';

import type { SignInFailure } from './AuthStore.js';

/**
 * Who may open a route (`meta.auth` in `app/router.options.ts`); a route without it is open to everyone (the
 * OAuth callback, which runs before anyone is signed in).
 */
export type RouteAuth =
    /** Signed-in users only: the app. */
    | 'signedIn'
    /**
     * Home (`/`, and "my work" narrowed to a group): the app for a signed-in user, who goes on to where a sign-in
     * link was heading (`next`, `return_to`); at `/` itself the landing page for a signed-out visitor.
     */
    | 'home'
    /**
     * Signed-out visitors only: the web's Sign in page (`/login`). A signed-in user goes home, which goes on to where
     * the sign-in was heading.
     */
    | 'signedOut';

/**
 * A step of the first sign-in (D20): choosing what to track (G2), which a user who made the choice no longer
 * gets.
 */
export type FirstSignInStep = 'choose';

declare module 'vue-router' {
    interface RouteMeta {
        auth?: RouteAuth;
        /** The route is a step of the first sign-in: a user who has not chosen what to track may open it. */
        firstSignIn?: FirstSignInStep;
    }
}

/**
 * GitHub's own sign-in address — so GitHub's sign-in links (`/login?return_to=…`) work here too. On the web the Sign
 * in page (G32–G35), where every sign-in failure lands; the desktop app's leads to `/`, its sign-in.
 */
export const SIGN_IN_PATH = '/login';

/**
 * Signing in through the user's organization's own OAuth App (G20–G31), open to everyone; where a session of such an
 * app lands once GitHub rejects its token (G30), on the web and the desktop alike.
 */
export const ORGANIZATION_APP_PATH = '/auth/organization-app';

/**
 * Signing in with a pasted token (IP7, mobile D6): Apple's reviewers' way in, in the phone app only. A static path under
 * `/auth`, ahead of its hand-off to github.com; signed-out users only.
 */
export const TOKEN_SIGN_IN_PATH = '/auth/token';

/**
 * Where the desktop app's sign-in sends the system browser once GitHub came back to it (G36–G38), with how it went
 * (`result`): the web's page saying the tab can close. Open to everyone, on the web only.
 */
export const AUTH_DESKTOP_PATH = '/auth/desktop';

/**
 * githq.dev's origin, for what a native app (desktop or phone) points the web at — the organization apps' Homepage URL,
 * githq's icon, the page the desktop app's browser sign-in ends on — since its window's own origin is not a web address.
 */
export const NATIVE_WEB_ORIGIN = 'https://githq.dev';

/**
 * Which app the guard decides for: a native app's (desktop or phone) signed-out `/` is its sign-in, so its failures
 * stay there and its `/login` leads there too (otherwise `/` and `/login` would send to each other).
 */
export type AppPlatform = 'web' | 'native';

/** Home: "my work" signed in, the landing page signed out (the sign-in itself in the desktop app). */
export const HOME_PATH = '/';

/** Where a user who has not chosen what to track yet goes first (G2), under GitHub's reserved `/settings`. */
export const TRACKING_CHOICE_PATH = '/settings/tracking/new';

/** The session, as far as the guard looks at it (`AuthStore`). */
export interface GuardedSession {
    readonly signedIn: boolean;
    /** Why the session ended, carried to the landing page so it can say so — after a reload too. */
    readonly failure: SignInFailure | null;
    /**
     * The signed-in user chose what to track (G2) — in this browser's copy of their data. Signing in again later
     * finds it there and goes straight to their work.
     */
    readonly trackingChosen: boolean;
}

/** The route being opened, as far as the guard looks at it. */
export interface GuardedRoute {
    readonly path: string;
    readonly fullPath: string;
    readonly query: LocationQuery;
    readonly meta: { readonly auth?: RouteAuth; readonly firstSignIn?: FirstSignInStep };
}

/**
 * Where to send the user instead of `to`, or `undefined` to let them in:
 *
 * - signed out, to the app → the landing page (`/`), with `next` to come back to; when the session ended for a reason
 *   (a token GitHub rejected), where that reason is explained ({@link getSignInFailurePath}) with `failed`;
 * - signed out, to `/` or the Sign in page → in; but when the session ended for a reason (or the address carries
 *   one) that is explained elsewhere or not in the address yet, where it is explained, with it (`failed`) — so it is
 *   explained after a reload too;
 * - signed in, to `/` with `next` or GitHub's `return_to` → there, see {@link readSignInReturnPath};
 * - signed in, to the Sign in page → home, keeping `next` and `return_to`;
 * - signed in without having chosen what to track, to the app → choosing it (G2), with `next` to go on to after
 *   (none for "My work", where it goes anyway);
 * - signed in having chosen, to choosing (G2) → Settings, where what is tracked changes (G8).
 */
export function resolveRouteAccess(
    to: GuardedRoute,
    session: GuardedSession,
    platform: AppPlatform = __NATIVE__ ? 'native' : 'web',
): RouteLocationRaw | undefined {
    switch (to.meta.auth) {
        case 'home':
            if (!session.signedIn && to.path === HOME_PATH) {
                return resolveSignedOutFailure(to, session, platform);
            }

            if (session.signedIn && to.path === HOME_PATH) {
                const returnPath = readSignInReturnPath(to.query);
                if (returnPath !== undefined) {
                    return returnPath;
                }
            }

            return resolveAppAccess(to, session, platform);
        case 'signedIn':
            return resolveAppAccess(to, session, platform);
        case 'signedOut':
            if (session.signedIn) {
                return { path: HOME_PATH, query: pickSignInReturnQuery(to.query) };
            }
            // Another way in than the one that failed: the token sign-in (IP7) opens with a failure still explained,
            // or its link under the banner would bring the user back to the banner (mobile D6).
            return to.path === TOKEN_SIGN_IN_PATH ? undefined : resolveSignedOutFailure(to, session, platform);
        default:
            return undefined;
    }
}

/** Where a signed-out visitor goes to have the reason the session ended explained, if not where `to` is. */
function resolveSignedOutFailure(
    to: GuardedRoute,
    session: GuardedSession,
    platform: AppPlatform,
): RouteLocationRaw | undefined {
    const inAddress = readSignInFailure(to.query.failed);
    const failure = session.failure ?? inAddress;
    if (failure === null) {
        return undefined;
    }

    const path = getSignInFailurePath(failure, platform);
    return path === to.path && inAddress !== null ? undefined : { path, query: { ...to.query, failed: failure } };
}

function resolveAppAccess(
    to: GuardedRoute,
    session: GuardedSession,
    platform: AppPlatform,
): RouteLocationRaw | undefined {
    if (!session.signedIn) {
        const query = to.fullPath === HOME_PATH ? {} : { next: to.fullPath };
        return session.failure
            ? { path: getSignInFailurePath(session.failure, platform), query: { ...query, failed: session.failure } }
            : { path: HOME_PATH, query };
    }

    if (session.trackingChosen) {
        return to.meta.firstSignIn === 'choose' ? SETTINGS_PATH : undefined;
    }

    if (to.meta.firstSignIn) {
        return undefined;
    }

    return { path: TRACKING_CHOICE_PATH, query: to.fullPath === HOME_PATH ? {} : { next: to.fullPath } };
}

/**
 * Where a sign-in failure is explained: a rejected organization app's session on that app's page (G30); any other on
 * the web's sign-in address, in a native app at `/` — its sign-in.
 * @__NO_SIDE_EFFECTS__
 */
export function getSignInFailurePath(failure: SignInFailure, platform: AppPlatform): string {
    if (failure === 'organizationAppRejected') {
        return ORGANIZATION_APP_PATH;
    }

    return platform === 'native' ? HOME_PATH : SIGN_IN_PATH;
}

/**
 * The `failed` of the landing page's address (`/?failed=…`) when it is a reason its banner explains; anything
 * else — a hand-edited link — shows no banner.
 * @__NO_SIDE_EFFECTS__
 */
export function readSignInFailure(failed: LocationQuery[string] | undefined): SignInFailure | null {
    const value = Array.isArray(failed) ? failed[0] : failed;
    switch (value) {
        case 'cancelled':
        case 'failed':
        case 'missingScopes':
        case 'tokenRejected':
        case 'organizationAppRejected':
            return value;
        default:
            return null;
    }
}

/**
 * Where a sign-in link (`/?next=…`, or GitHub's `/login?return_to=…`) goes once signed in: its `next`, or else GitHub's `return_to` — which
 * GitHub's own sign-in links carry, as a path or a full `https://github.com/…` address, whose path, query and
 * fragment are taken, as the same address opens the same thing here. Never another site; `undefined` when
 * neither says where to go.
 * @__NO_SIDE_EFFECTS__
 */
export function readSignInReturnPath(query: LocationQuery): string | undefined {
    return safeNextPath(query.next) ?? safeReturnToPath(query.return_to);
}

function safeReturnToPath(returnTo: LocationQuery[string] | undefined): string | undefined {
    const value = Array.isArray(returnTo) ? returnTo[0] : returnTo;
    // Up to the slash after the host nothing else can name a host (`https://github.com@evil.example`,
    // `https://github.com.evil.example` do not start so); what follows goes through the same check as `next`.
    if (typeof value === 'string' && value.startsWith(`${GITHUB_ORIGIN}/`)) {
        return safeNextPath(value.slice(GITHUB_ORIGIN.length));
    }

    return safeNextPath(value);
}

/**
 * Where a sign-in is heading (`next`, GitHub's `return_to`) out of an address's query, as it stands, to carry on to
 * another sign-in address.
 * @__NO_SIDE_EFFECTS__
 */
export function pickSignInReturnQuery(query: LocationQuery): LocationQueryRaw {
    const picked: LocationQueryRaw = {};
    for (const key of ['next', 'return_to']) {
        const value = query[key];
        if (value !== undefined) {
            picked[key] = value;
        }
    }

    return picked;
}

/**
 * The `next` of a sign-in link when it is a path of this app — never another site (`//evil.example`,
 * `https://…`), so a crafted link cannot send a freshly signed-in user away.
 * @__NO_SIDE_EFFECTS__
 */
export function safeNextPath(next: LocationQuery[string] | undefined): string | undefined {
    const value = Array.isArray(next) ? next[0] : next;
    if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
        return undefined;
    }

    return value;
}

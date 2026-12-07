import type { RouterConfig } from 'nuxt/schema';
import type { LocationQueryRaw, RouteLocation, RouteLocationRaw, RouteRecordRaw } from 'vue-router';
import { stringifyQuery } from 'vue-router';

import { OAUTH_CALLBACK_PATH } from '@githq/github/oauth.js';

import {
    AUTH_DESKTOP_PATH,
    HOME_PATH,
    ORGANIZATION_APP_PATH,
    SIGN_IN_PATH,
    TOKEN_SIGN_IN_PATH,
    TRACKING_CHOICE_PATH,
} from '@/auth/routeAccess.js';
import { COMMIT_PAGE_PATH } from '@/commits/commitRoutes.js';
import HomePage from '@/home/HomePage.vue';
import { DOWNLOAD_PATH } from '@/landing/desktopBuilds.js';
import { ITEM_PAGE_PATHS, REVIEW_PAGE_ALIAS, REVIEW_PAGE_PATH } from '@/item/itemRoutes.js';
import { DRAFT_REVIEWS_PATH, MY_WORK_GROUP_PATHS } from '@/myWork/myWorkRoutes.js';
import { SETTINGS_PATH } from '@/settings/settingsRoutes.js';
import { scrollToRoute } from '@/shell/routeScroll.js';
import { MY_WORK_GROUPS } from '@/store/ItemStoreTypes.js';
import {
    BROKEN_WORKFLOWS_PATH,
    GITHUB_RESERVED_SEGMENTS,
    PROJECT_PATHS,
    PROJECT_SETTINGS_PATHS,
    REPOSITORY_PATH,
    REPOSITORY_SETTINGS_PATH,
    WORKFLOW_RUN_JOB_PATH,
    WORKFLOW_RUN_PATH,
    getRouteNameWithOwner,
} from '@/tracking/trackingRoutes.js';
import { WORKFLOW_PAGE_PATH } from '@/workflows/workflowRoutes.js';

// The only place routes are declared. Routes Nuxt would scan from files are not used (`nuxt.config.ts` fails
// the build if any exist). Who may open each one is its `meta.auth` (`auth/routeAccess.ts`); the app's screens
// sit in the shell (`meta.layout: 'shell'`, `layouts/shell.vue`).
//
// Every address but `/download`, `/auth/organization-app`, `/auth/desktop` and `/auth/token` is GitHub's: swap the host and the same thing opens on github.com, and the other way round. The
// app's own pages sit under first segments GitHub reserves (`/settings/…`), so none is ever an owner's
// or a repository's address, and an address githq does not show is handed off to github.com
// (`shell/GitHubHandOffPage.vue`). A static first segment outranks a parameter, so `/orgs/acme` is never taken
// for a repository.
// https://router.vuejs.org/api/interfaces/routeroptions.html
export default {
    routes: () => [...getRoutes()],
    stringifyQuery: stringifyGitHubQuery,
    // The screens scroll inside, where the scroll of the window does not reach (`shell/routeScroll.ts`).
    scrollBehavior: scrollToRoute,
} satisfies RouterConfig;

/**
 * A query written as GitHub writes it: vue-router leaves `|` as it is, GitHub encodes it as `%7C` (an item opened
 * over a list, `?pane=issue&issue=owner%7Cname%7C12`). Read back, both are the same.
 */
export function stringifyGitHubQuery(query: LocationQueryRaw | undefined) {
    return stringifyQuery(query ?? {}).replaceAll('|', '%7C');
}

function* getRoutes(): Generator<RouteRecordRaw> {
    // Home: "My work", and narrowed to one of its groups at GitHub's dashboard address of that list —
    // `/pulls/mentioned` too, for the mentioned group holds pull requests as well; one page instance for all (`key`).
    // Signed out, `/` is the landing page (the desktop app's sign-in in its build, `home/HomePage.vue`). The guard sets the layout (`middleware/auth.global.ts`): the shell
    // signed in, none for the landing page — which is also what the server renders. One component for every home
    // route, so moving between them keeps the page (`key: 'my-work'`). Not a chunk of its own: it only picks the
    // page, and each page is one (`home/HomePage.vue`), so the shell goes straight to "my work"'s chunk.
    yield {
        path: HOME_PATH,
        name: 'my-work',
        component: HomePage,
        meta: { auth: 'home', layout: false, key: 'my-work', itemPanel: true, gitHubScreen: true, ownTopBar: true },
    };
    for (const group of MY_WORK_GROUPS) {
        yield {
            path: MY_WORK_GROUP_PATHS[group],
            alias: group === 'mentioned' ? ['/pulls/mentioned'] : [],
            name: `my-work-${group}`,
            component: HomePage,
            meta: {
                auth: 'home',
                layout: false,
                key: 'my-work',
                myWorkGroup: group,
                itemPanel: true,
                gitHubScreen: true,
                ownTopBar: true,
            },
        };
    }
    yield {
        path: DRAFT_REVIEWS_PATH,
        name: 'draft-reviews',
        component: () => import('@/myWork/DraftReviewsPage.vue'),
        meta: { auth: 'signedIn', layout: 'shell', itemPanel: true },
    };
    // A pull request's review, at GitHub's address of its changed files: before the addresses that settle on the item.
    yield {
        path: REVIEW_PAGE_PATH,
        alias: REVIEW_PAGE_ALIAS,
        name: 'review',
        component: () => import('@/review/ReviewPage.vue'),
        meta: { auth: 'signedIn', layout: 'shell', key: 'review', railForced: true, gitHubScreen: true },
    };
    // An item on a page of its own, at GitHub's address of it; one page instance for both (`key`), so stepping
    // from an issue to a pull request keeps it.
    for (const [index, path] of ITEM_PAGE_PATHS.entries()) {
        yield {
            path,
            name: index === 0 ? 'item-issue' : 'item-pull',
            component: () => import('@/item/ItemPage.vue'),
            // On a phone the item view draws its top bar itself, with back (mobile D20).
            meta: {
                auth: 'signedIn',
                layout: 'shell',
                key: 'item',
                itemPage: 'issue',
                gitHubScreen: true,
                ownTopBar: true,
            },
        };
        // GitHub's other addresses under an item (a pull request's `/commits`, `/checks`, …) settle on the
        // item's own, keeping the query and the fragment. `router.resolve()` does not follow the redirect and reads
        // the record's own `meta`, so it says the same as the item's.
        yield {
            path: `${path}/:rest(.*)+`,
            meta: { itemPage: 'issue', gitHubScreen: true },
            redirect: to => getItemPageRedirect(to, index === 0 ? 'item-issue' : 'item-pull'),
        };
    }
    // The first sign-in (D20): choosing what to track (G2) — a full screen of its own, before the shell.
    yield {
        path: TRACKING_CHOICE_PATH,
        name: 'tracking-choice',
        component: () => import('@/tracking/TrackingChoicePage.vue'),
        meta: { auth: 'signedIn', firstSignIn: 'choose' },
    };
    // Settings, one screen (D15), its section in `?tab=`. The address tracking used to have settles on it, so an
    // old link never hands off to github.com. On a phone each of its screens draws its own top bar (`ownTopBar`), with
    // back (mobile D33).
    yield {
        path: SETTINGS_PATH,
        name: 'settings',
        component: () => import('@/settings/SettingsPage.vue'),
        meta: { auth: 'signedIn', layout: 'shell', ownTopBar: true },
    };
    yield {
        path: `${SETTINGS_PATH}/tracking`,
        redirect: to => ({ path: SETTINGS_PATH, query: to.query, hash: to.hash }),
    };
    // The broken workflows of every tracked repository (actions W2). A static path under GitHub's reserved
    // `/dashboard`, which outranks that segment's hand-off to github.com.
    yield {
        path: BROKEN_WORKFLOWS_PATH,
        name: 'workflows',
        component: () => import('@/workflows/BrokenWorkflowsPage.vue'),
        meta: { auth: 'signedIn', layout: 'shell' },
    };
    // A workflow's run, at GitHub's addresses of it and of its jobs; one page instance for both (`key`), so moving
    // between the jobs keeps the page. Static segments outrank the repository's other pages' hand-off to github.com.
    for (const [name, path] of [
        ['workflow-run', WORKFLOW_RUN_PATH],
        ['workflow-run-job', WORKFLOW_RUN_JOB_PATH],
    ] as const) {
        yield {
            path,
            name,
            component: () => import('@/workflows/WorkflowRunPage.vue'),
            meta: { auth: 'signedIn', layout: 'shell', key: getWorkflowRunKey, itemPage: 'run', gitHubScreen: true },
        };
    }
    // A workflow on a page of its own (actions D15), at GitHub's address of it; a static segment outranks the
    // repository's other pages' hand-off to github.com, and a repository not tracked hands it off still.
    yield {
        path: WORKFLOW_PAGE_PATH,
        name: 'workflow-page',
        component: () => import('@/item/ItemPage.vue'),
        meta: { auth: 'signedIn', layout: 'shell', key: 'item', itemPage: 'workflow', gitHubScreen: true },
    };
    // A commit on a page of its own, at GitHub's address of it; a static segment outranks the repository's other pages'
    // hand-off to github.com. In any repository, tracked or not, as its Commits section (git-client D11).
    yield {
        path: COMMIT_PAGE_PATH,
        name: 'commit-page',
        component: () => import('@/item/ItemPage.vue'),
        meta: { auth: 'signedIn', layout: 'shell', key: 'item', itemPage: 'commit', gitHubScreen: true },
    };
    // A repository's and a project's views, at GitHub's addresses of them; on a phone each list draws its own top bar
    // (`ownTopBar`), with its options and New issue. One repository page instance for the repository and its lists of
    // issues and pull requests (`key`), so switching between them keeps the screen.
    yield {
        path: REPOSITORY_PATH,
        name: 'repository',
        component: () => import('@/repository/RepositoryPage.vue'),
        meta: {
            auth: 'signedIn',
            layout: 'shell',
            key: getRouteNameWithOwner,
            itemPanel: true,
            gitHubScreen: true,
            ownTopBar: true,
        },
    };
    for (const [index, path] of PROJECT_PATHS.entries()) {
        yield {
            path,
            name: index === 0 ? 'project-org' : 'project-user',
            component: () => import('@/projects/ProjectPage.vue'),
            meta: { auth: 'signedIn', layout: 'shell', itemPanel: true, gitHubScreen: true, ownTopBar: true },
        };
    }
    // A tracked repository's and project's settings (T16, T17), inside Settings, at GitHub's own addresses of their
    // settings — so the same address opens them on github.com. The static last segment outranks the hand-off of a
    // repository's other pages (`/owner/name/:path`) and of `/orgs/…`, `/users/…`; one not tracked settles on its
    // section of Settings (the page does, once the kept settings are read). On a phone each draws its own top bar.
    yield {
        path: REPOSITORY_SETTINGS_PATH,
        name: 'repository-settings',
        component: () => import('@/settings/RepositorySettingsPage.vue'),
        meta: { auth: 'signedIn', layout: 'shell', ownTopBar: true },
    };
    for (const [index, path] of PROJECT_SETTINGS_PATHS.entries()) {
        yield {
            path,
            name: index === 0 ? 'project-org-settings' : 'project-user-settings',
            component: () => import('@/settings/ProjectSettingsPage.vue'),
            meta: { auth: 'signedIn', layout: 'shell', ownTopBar: true },
        };
    }
    // GitHub's sign-in address. On the web the Sign in page (G32–G35), for signed-out visitors; a native app's
    // sign-in is its signed-out home, so there it leads home keeping where to go after signing in (`next`, GitHub's
    // `return_to`) and why the last sign-in failed.
    if (__NATIVE__) {
        yield {
            path: SIGN_IN_PATH,
            redirect: getDesktopSignInRedirect,
        };
    } else {
        yield {
            path: SIGN_IN_PATH,
            name: 'sign-in',
            component: () => import('@/auth/SignInPage.vue'),
            meta: { auth: 'signedOut' },
        };
    }
    // Where GitHub sends the browser back; open to everyone, it finishes the sign-in itself.
    yield {
        path: OAUTH_CALLBACK_PATH,
        name: 'auth-callback',
        component: () => import('@/auth/AuthCallbackPage.vue'),
    };
    // Signing in through the user's organization's own OAuth App (G20–G31), on the web and the desktop; open to everyone:
    // signed in, it says through which app. A static path, so it is never handed off to github.com.
    yield {
        path: ORGANIZATION_APP_PATH,
        name: 'organization-app',
        component: () => import('@/auth/OrganizationAppPage.vue'),
    };
    // Signing in with a pasted token (IP7, mobile D6), Apple's reviewers' way in: in the phone app's build only
    // (`__MOBILE__`), so the web and the desktop never have it (`scripts/checkMobileBuild.ts` and the other checks).
    if (__MOBILE__) {
        yield {
            path: TOKEN_SIGN_IN_PATH,
            name: 'token-sign-in',
            component: () => import('@/mobile/TokenSignInPage.vue'),
            meta: { auth: 'signedOut' },
        };
    }
    // Where the desktop app's sign-in sends the system browser once GitHub came back to it (G36–G38); open to everyone,
    // signed in or not. A static path, ahead of `/auth`'s hand-off to github.com. The native apps never open it.
    if (!__NATIVE__) {
        yield {
            path: AUTH_DESKTOP_PATH,
            name: 'desktop-sign-in-done',
            component: () => import('@/auth/DesktopSignInDonePage.vue'),
        };
    }
    // GitHub's own pages githq does not show, and any other address it does not know (a profile, a repository's
    // code), hand off to the same address on github.com — signed out too.
    for (const segment of GITHUB_RESERVED_SEGMENTS) {
        yield {
            path: `/${segment}/:rest(.*)*`,
            name: `github-${segment}`,
            component: () => import('@/shell/GitHubHandOffPage.vue'),
        };
    }
    // Every desktop build, for anyone, signed in or not. The native apps have no use for it.
    if (!__NATIVE__) {
        yield {
            path: DOWNLOAD_PATH,
            name: 'download',
            component: () => import('@/landing/DownloadPage.vue'),
        };
    }
    yield {
        path: '/:path(.*)*',
        name: 'github',
        component: () => import('@/shell/GitHubHandOffPage.vue'),
    };
}

function getWorkflowRunKey(to: RouteLocation) {
    return `workflow-run:${getRouteNameWithOwner(to)}:${String(to.params.run)}`;
}

/**
 * The desktop app's `/login`: home, its sign-in, keeping where to go after signing in and why the last sign-in failed.
 */
export function getDesktopSignInRedirect(to: RouteLocation): RouteLocationRaw {
    const query: LocationQueryRaw = {};
    for (const key of ['next', 'return_to', 'failed']) {
        const value = to.query[key];
        if (value !== undefined) {
            query[key] = value;
        }
    }

    return { path: HOME_PATH, query };
}

function getItemPageRedirect(to: RouteLocation, name: string): RouteLocationRaw {
    const { owner, name: repository, number } = to.params;
    return { name, params: { owner, name: repository, number }, query: to.query, hash: to.hash };
}

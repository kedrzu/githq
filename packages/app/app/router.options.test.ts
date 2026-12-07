/// <reference types="bun" />
import { expect, test } from 'bun:test';
import type { RouteLocation } from 'vue-router';
import { createMemoryHistory, createRouter, START_LOCATION } from 'vue-router';

import { TRACKING_CHOICE_PATH } from '@/auth/routeAccess.js';
import { getItemPagePath } from '@/item/itemRoutes.js';
import { DOWNLOAD_PATH } from '@/landing/desktopBuilds.js';
import { getMyWorkGroupPath } from '@/myWork/myWorkRoutes.js';
import { REPOSITORY_SECTIONS } from '@/repository/RepositorySection.js';
import { getSettingsPath, readSettingsSection, SETTINGS_PATH, SETTINGS_SECTIONS } from '@/settings/settingsRoutes.js';
import { MY_WORK_GROUPS } from '@/store/ItemStoreTypes.js';
import {
    BROKEN_WORKFLOWS_PATH,
    getGitHubUrl,
    getProjectPath,
    getProjectSettingsPath,
    getRepositoryPath,
    getRepositorySection,
    getRepositorySettingsPath,
    getWorkflowRunPath,
    GITHUB_RESERVED_SEGMENTS,
} from '@/tracking/trackingRoutes.js';
import { WorkflowRoutes } from '@/workflows/workflowRoutes.js';

import routerOptions, { getDesktopSignInRedirect } from './router.options.js';

// The route table resolved as the app's router resolves it: every GitHub address opens the matching screen, and
// every address githq makes is GitHub's — swap the host and the same thing opens.

const routes = routerOptions.routes();
const router = createRouter({ history: createMemoryHistory(), routes });

/** GitHub addresses and the route each opens. */
const ADDRESSES: readonly (readonly [string, string])[] = [
    ['/', 'my-work'],
    ['/pulls/review-requested', 'my-work-reviewRequested'],
    ['/pulls', 'my-work-authored'],
    ['/issues/assigned', 'my-work-assigned'],
    ['/issues/mentioned', 'my-work-mentioned'],
    ['/pulls/mentioned', 'my-work-mentioned'],
    ['/acme/web', 'repository'],
    ['/acme/web/issues', 'repository'],
    ['/acme/web/pulls', 'repository'],
    ['/acme/web/commits', 'repository'],
    ['/my-org/web.js', 'repository'],
    ['/my_org/web-app.v2/pulls', 'repository'],
    // An old githq address is repository-shaped, as on github.com.
    ['/my/assigned', 'repository'],
    ['/acme/web/issues/12', 'item-issue'],
    ['/acme/web/pull/15', 'item-pull'],
    ['/orgs/acme/projects/3', 'project-org'],
    ['/orgs/acme/projects/3/views/2', 'project-org'],
    ['/users/kedrzu/projects/7', 'project-user'],
    // A tracked repository's and project's settings, at GitHub's addresses of them.
    ['/acme/web/settings', 'repository-settings'],
    ['/acme/web/actions', 'repository'],
    ['/my-org/web.js/settings', 'repository-settings'],
    ['/orgs/acme/projects/3/settings', 'project-org-settings'],
    ['/users/kedrzu/projects/7/settings', 'project-user-settings'],
    ['/settings', 'settings'],
    ['/settings?tab=display', 'settings'],
    ['/settings?tab=sync', 'settings'],
    ['/settings?tab=account', 'settings'],
    // The broken workflows of every tracked repository, under GitHub's reserved `/dashboard`.
    ['/dashboard/workflows', 'workflows'],
    ['/dashboard', 'github-dashboard'],
    ['/dashboard/other', 'github-dashboard'],
    ['/settings/tracking/new', 'tracking-choice'],
    ['/auth/callback', 'auth-callback'],
    // GitHub's own pages githq does not show.
    ['/orgs/acme', 'github-orgs'],
    ['/orgs/acme/people', 'github-orgs'],
    ['/users/kedrzu', 'github-users'],
    ['/settings/profile', 'github-settings'],
    ['/settings/foo', 'github-settings'],
    ['/settings/tracking/foo', 'github-settings'],
    ['/login/oauth/authorize', 'github-login'],
    ['/issues', 'github-issues'],
    ['/issues/created', 'github-issues'],
    ['/pulls/assigned', 'github-pulls'],
    ['/notifications', 'github-notifications'],
    ['/notifications/subscriptions', 'github-notifications'],
    ['/auth/other', 'github-auth'],
    ['/new', 'github-new'],
    // Any other address githq does not show: a profile, code, a repository's other pages; old githq addresses.
    ['/acme', 'github'],
    ['/acme/web/tree/main', 'github'],
    ['/acme/web.js/tree/main/src', 'github'],
    // A run and its job, and a workflow, at GitHub's addresses; everything else under `actions/` is GitHub's page.
    ['/acme/web/actions/runs/123', 'workflow-run'],
    ['/my-org/web.js/actions/runs/123', 'workflow-run'],
    ['/acme/web/actions/runs/123/job/456', 'workflow-run-job'],
    ['/acme/web/actions/runs/abc', 'github'],
    ['/acme/web/actions/runs/123/job', 'github'],
    ['/acme/web/actions/runs/123/job/abc', 'github'],
    ['/acme/web/actions/runs/123/attempts/2', 'github'],
    ['/acme/web/actions/runs/123/usage', 'github'],
    ['/acme/web/actions/runs/123/workflow', 'github'],
    ['/acme/web/actions/runs', 'github'],
    ['/acme/web/actions/workflows/ci.yml', 'workflow-page'],
    ['/acme/web/actions/workflows/pages', 'workflow-page'],
    ['/acme/web/actions/workflows', 'github'],
    ['/orgs/web/actions/runs/123', 'github-orgs'],
    // A branch's own history is GitHub's: only the repository's whole history is a section here. A commit has a page,
    // by its sha.
    ['/acme/web/commits/main', 'github'],
    ['/acme/web/commit/0123abc', 'commit-page'],
    ['/acme/web/issues/new', 'github'],
    ['/acme/web/settings/branches', 'github'],
    ['/orgs/acme/projects/3/views/2/settings', 'github-orgs'],
    ['/orgs/acme/projects/settings', 'github-orgs'],
    ['/orgs/acme/settings', 'github-orgs'],
    ['/account', 'github-account'],
    ['/sign-in', 'github'],
    ['/tracking', 'github'],
    ['/welcome', 'github'],
    ['/welcome/download', 'repository'],
];

test('every GitHub address opens the matching screen, or hands off to github.com', () => {
    for (const [address, name] of ADDRESSES) {
        expect(router.resolve(address).name, address).toBe(name);
    }
});

test("a run's page is one instance for its jobs, another for another run", () => {
    const key = (address: string) => {
        const resolved = router.resolve(address);
        const { key: routeKey } = resolved.meta;
        return typeof routeKey === 'function' ? routeKey({ ...resolved, name: resolved.name ?? 'unnamed' }) : routeKey;
    };

    expect(key('/acme/web/actions/runs/1/job/2')).toBe(key('/acme/web/actions/runs/1'));
    expect(key('/acme/web/actions/runs/2')).not.toBe(key('/acme/web/actions/runs/1'));
    expect(key('/acme/other/actions/runs/1')).not.toBe(key('/acme/web/actions/runs/1'));
    expect(getWorkflowRunPath({ nameWithOwner: 'acme/web', runId: 1 })).toBe('/acme/web/actions/runs/1');
    expect(getWorkflowRunPath({ nameWithOwner: 'acme/web', runId: 1, jobId: 2 })).toBe(
        '/acme/web/actions/runs/1/job/2',
    );
});

test("an item's sub-addresses settle on the item's own, keeping the query and the fragment", () => {
    expect(settle('/acme/web/pull/15/commits?w=1#diff-abc')).toBe('/acme/web/pull/15?w=1#diff-abc');
    expect(settle('/acme/web/pull/15/files/abc123')).toBe('/acme/web/pull/15');
    expect(settle('/acme/web/issues/12/files')).toBe('/acme/web/issues/12');
    expect(settle('/acme/web/pull/15/commits')).toBe('/acme/web/pull/15');
    expect(settle('/acme/web/pull/15/checks?check_run_id=9')).toBe('/acme/web/pull/15?check_run_id=9');
    expect(settle('/acme/web/issues/12/linked_closing_reference?x=1#issuecomment-5')).toBe(
        '/acme/web/issues/12?x=1#issuecomment-5',
    );
    expect(settle('/my-org/web.js/issues/12/a/b/c')).toBe('/my-org/web.js/issues/12');
});

test("a pull request's changed files, at either of GitHub's addresses, are its review, on a page of its own", () => {
    for (const address of ['/acme/web/pull/15/files', '/acme/web/pull/15/changes', '/acme/web/pull/15/files?w=1#a']) {
        const route = router.resolve(address);
        expect(route.name, address).toBe('review');
        expect(route.meta.railForced, address).toBe(true);
        expect(route.fullPath).toBe(address);
    }

    expect(router.resolve('/acme/web/pull/15').name).toBe('item-pull');
});

test("GitHub's sign-in address is the web's Sign in page, keeping where to go after signing in and why it failed", () => {
    const to = router.resolve('/login?next=/pulls&return_to=/acme&failed=failed');
    expect(to.name).toBe('sign-in');
    expect(to.meta.auth).toBe('signedOut');
    expect(to.fullPath).toBe('/login?next=/pulls&return_to=/acme&failed=failed');
});

test("the desktop app's sign-in address leads home, its sign-in, keeping where to go and why it last failed", () => {
    const resolve = (address: string) =>
        router.resolve(getDesktopSignInRedirect(router.resolve(address) satisfies RouteLocation)).fullPath;
    expect(resolve('/login')).toBe('/');
    expect(resolve('/login?next=/pulls')).toBe('/?next=/pulls');
    expect(resolve('/login?return_to=https%3A%2F%2Fgithub.com%2Facme')).toBe('/?return_to=https://github.com/acme');
    expect(resolve('/login?failed=cancelled&other=1')).toBe('/?failed=cancelled');
    expect(resolve('/login?next=/pulls&return_to=/acme&failed=failed')).toBe(
        '/?next=/pulls&return_to=/acme&failed=failed',
    );
});

test("tracking's old address settles on Settings, keeping the section, and never hands off", () => {
    expect(settle('/settings/tracking')).toBe('/settings');
    expect(settle('/settings/tracking?tab=projects')).toBe('/settings?tab=projects');
    expect(settle('/settings/tracking?tab=projects#top')).toBe('/settings?tab=projects#top');
});

test("Settings' section is its `?tab=`; none, an unknown or an old one is the first", () => {
    for (const section of SETTINGS_SECTIONS) {
        expect(readSettingsSection(router.resolve(getSettingsPath(section)).query.tab)).toBe(section);
    }

    expect(getSettingsPath('repositories')).toBe('/settings');
    expect(SETTINGS_SECTIONS).toEqual([
        'repositories',
        'projects',
        'display',
        'review',
        'pullRequests',
        'privacy',
        'sync',
        'account',
    ]);
    expect(getSettingsPath('display')).toBe('/settings?tab=display');
    expect(readSettingsSection(undefined)).toBe('repositories');
    expect(readSettingsSection('unknown')).toBe('repositories');
    expect(readSettingsSection(['account'])).toBe('repositories');
    // The sections an old address names are gone into the first, with no alias.
    for (const old of ['tracking', 'saving']) {
        expect(readSettingsSection(old)).toBe('repositories');
    }
});

test('home and every group of "my work" are one page instance', () => {
    const home = routes.filter(route => route.meta?.key === 'my-work');
    expect(home.map(route => route.path)).toEqual([
        '/',
        '/pulls/review-requested',
        '/pulls',
        '/issues/assigned',
        '/issues/mentioned',
    ]);
    for (const route of home) {
        expect(route.component, route.path).toBe(home[0]?.component);
        expect(route.meta?.auth, route.path).toBe('home');
    }

    expect(router.resolve('/pulls/mentioned').meta.key).toBe('my-work');
});

test('the repository page is one instance for the repository and its lists', () => {
    const keyOf = (address: string) => {
        const resolved = router.resolve(address);
        const key = resolved.meta.key;
        return typeof key === 'function' ? key({ ...resolved, name: resolved.name ?? 'unnamed' }) : key;
    };
    expect(keyOf('/acme/web')).toBe('acme/web');
    expect(keyOf('/acme/web/issues')).toBe('acme/web');
    expect(keyOf('/acme/web/pulls')).toBe('acme/web');
    expect(keyOf('/acme/web/actions')).toBe('acme/web');
    expect(keyOf('/acme/web/commits')).toBe('acme/web');
    expect(keyOf('/acme/api')).toBe('acme/api');
});

test("a repository's sections are GitHub's addresses of its lists and its commits, and the address names the section", () => {
    expect(getRepositoryPath('acme/web')).toBe('/acme/web');
    expect(getRepositoryPath('acme/web', 'issues')).toBe('/acme/web/issues');
    expect(getRepositoryPath('acme/web', 'pullRequests')).toBe('/acme/web/pulls');
    expect(getRepositoryPath('acme/web', 'commits')).toBe('/acme/web/commits');
    expect(getRepositoryPath('acme/web', 'workflows')).toBe('/acme/web/actions');
    for (const section of REPOSITORY_SECTIONS) {
        const resolved = router.resolve(getRepositoryPath('acme/web', section));
        expect(getRepositorySection(resolved.params.section), section).toBe(section);
    }
    expect(getRepositorySection(router.resolve(getRepositoryPath('acme/web')).params.section)).toBeNull();
});

test("every address githq makes is GitHub's: under a parameter or a GitHub-reserved first segment, but for /download", () => {
    const reserved = new Set<string>(GITHUB_RESERVED_SEGMENTS);
    const isGitHubPath = (path: string) => {
        const first = path.split('/')[1] ?? '';
        // `/download` is the one page about githq itself rather than GitHub's data, and the one that isn't GitHub's.
        return path === '/' || path === DOWNLOAD_PATH || first.startsWith(':') || reserved.has(first);
    };

    for (const route of routes) {
        const alias = route.alias ?? [];
        for (const path of [route.path, ...(typeof alias === 'string' ? [alias] : alias)]) {
            expect(isGitHubPath(path), path).toBe(true);
        }
    }

    // What the builders make opens a screen of githq's, under a route as above.
    const built: readonly (readonly [string, string])[] = [
        ...MY_WORK_GROUPS.map(group => [getMyWorkGroupPath(group), `my-work-${group}`] as const),
        [getRepositoryPath('acme/web'), 'repository'],
        [getRepositoryPath('acme/web', 'issues'), 'repository'],
        [getRepositoryPath('acme/web', 'pullRequests'), 'repository'],
        [getRepositoryPath('acme/web', 'workflows'), 'repository'],
        [getRepositoryPath('acme/web', 'commits'), 'repository'],
        [getItemPagePath({ owner: 'acme', name: 'web', number: 12 }), 'item-issue'],
        [getItemPagePath({ owner: 'acme', name: 'web', number: 15 }, 'pullRequest'), 'item-pull'],
        [WorkflowRoutes.getPagePath({ owner: 'acme', name: 'web', file: 'deploy.yml' }), 'workflow-page'],
        [getProjectPath({ owner: 'acme', ownerKind: 'org', number: 3 }), 'project-org'],
        [getProjectPath({ owner: 'kedrzu', ownerKind: 'user', number: 7 }, 2), 'project-user'],
        [getRepositorySettingsPath('acme/web'), 'repository-settings'],
        [getRepositorySettingsPath('acme/web', 'workflowAlerts'), 'repository-settings'],
        [getProjectSettingsPath({ owner: 'acme', ownerKind: 'org', number: 3 }), 'project-org-settings'],
        [getProjectSettingsPath({ owner: 'kedrzu', ownerKind: 'user', number: 7 }), 'project-user-settings'],
        [BROKEN_WORKFLOWS_PATH, 'workflows'],
        [SETTINGS_PATH, 'settings'],
        ...SETTINGS_SECTIONS.map(section => [getSettingsPath(section), 'settings'] as const),
        [TRACKING_CHOICE_PATH, 'tracking-choice'],
    ];
    for (const [path, name] of built) {
        const resolved = router.resolve(path);
        expect(resolved.name, path).toBe(name);
        expect(isGitHubPath(resolved.matched.at(-1)?.path ?? ''), path).toBe(true);
    }
});

test('the hand-off always goes to github.com, with the path, query and fragment', () => {
    expect(getGitHubUrl('/acme?tab=repositories#top')).toBe('https://github.com/acme?tab=repositories#top');
    expect(getGitHubUrl('/acme/web/tree/main')).toBe('https://github.com/acme/web/tree/main');
    for (const path of ['//evil.example/x', '/@evil.example', '@evil.example', '.evil.example/x', '/\\evil.example']) {
        expect(new URL(getGitHubUrl(path)).origin, path).toBe('https://github.com');
    }
});

/** Where `address` ends up after its route's redirect, as a full path. */
function settle(address: string) {
    const to = router.resolve(address);
    const record = to.matched.at(-1);
    const redirect = record?.redirect;
    expect(typeof redirect, address).toBe('function');
    const target = typeof redirect === 'function' ? redirect(to satisfies RouteLocation, START_LOCATION) : address;
    return router.resolve(target).fullPath;
}

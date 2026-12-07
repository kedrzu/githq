import { assertValue } from '@nzyme/utils/assert.js';
import { createPromise } from '@nzyme/utils/createPromise.js';
import { IocPlugin } from '@nzyme/vue-ioc/IocPlugin.js';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createApp, defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import tokens from '@/styles/tokens.scss?raw';
import { createCommitGraphTest } from '@/testing/createCommitGraphTest.js';
import type { CommitGraphTestOptions } from '@/testing/createCommitGraphTest.js';
import {
    SAMPLE_COMMITS_NOW,
    sampleCheckRun,
    sampleCommit,
    sampleCommitRef,
    sampleLongCommitBody,
    sampleWebappHistory,
} from '@/testing/sampleCommits.js';
import { RepositoryStore } from '@/repos/RepositoryStore.js';
import { TrackingStore } from '@/tracking/TrackingStore.js';
import { WorkflowRunStore } from '@/workflows/WorkflowRunStore.js';
import type { WorkflowRerunFailure } from '@/workflows/WorkflowRunStore.js';

import CommitDetails from './CommitDetails.vue';
import type { CommitRowRef } from './CommitRow.vue';
import type { CommitState } from './CommitTypes.js';

const REPOSITORY = 'acme/web';
const CHECKS_ON_GITHUB = 'The checks are listed on GitHub';

/** How {@link mount} shows the panel. */
interface MountOptions {
    readonly refs?: readonly CommitRowRef[];
    /** `acme/web` is tracked. */
    readonly tracked?: boolean;
    /** The width of the column the panel fills. */
    readonly width?: number;
}

test('a hostile message is text, never markup, its line breaks kept', async () => {
    const hostile = '<img src=x onerror="window.hacked = true">\n<script>window.hacked = true</script>';
    const commit = { ...sampleCommit('c1', 10), headline: '<b onmouseover="window.hacked = true">bold</b>' };
    const { panel } = await mount({ commits: [commit], bodies: new Map([['c1', hostile]]) }, 'c1');

    await expect.element(panel.getByText('<img src=x', { exact: false })).toBeVisible();
    const root = panel.element();
    expect(root.querySelector('img[src="x"], script, b')).toBeNull();
    expect(root.querySelector('h2')?.textContent).toBe(commit.headline);
    const body = [...root.querySelectorAll('p')].find(element => element.textContent.includes('<script>'));
    expect(body?.textContent.trim()).toBe(hostile);
    expect(body && getComputedStyle(body).whiteSpace).toBe('pre-wrap');
    expect('hacked' in window).toBe(false);
});

test('CH18, CH55: what it says of a commit: author, when, sha, parent, refs, pull request and CI, with no count of failing checks', async () => {
    const { panel, store } = await mount(sampleWebappHistory(), 'a2', {
        refs: [{ name: 'fix/booking-tz', kind: 'branch' }],
    });

    await expect
        .element(panel.getByRole('heading', { name: "fix: booking time uses the studio's timezone" }))
        .toBeVisible();
    await expect.element(panel).toHaveTextContent('Marta Laine');
    await expect.element(panel).toHaveTextContent('mlaine');
    await expect.element(panel).toHaveTextContent(/ago · \w+ \d+, \d\d:\d\d/);
    await expect.element(panel.getByRole('heading', { name: 'Parent', exact: true })).toBeVisible();
    await expect.element(panel.getByRole('button', { name: /chore: bump vite to 6\.2/ })).toBeVisible();
    await expect.element(panel.getByRole('heading', { name: 'Refs' })).toBeVisible();
    await expect.element(panel.getByText('fix/booking-tz')).toBeVisible();
    const pullRequest = panel.getByRole('button', { name: /Pull request 1228/ });
    await expect.element(pullRequest).toHaveAttribute('aria-keyshortcuts', 'Shift+O');
    await expect.element(pullRequest).toHaveTextContent(/#1228\s*Pull request 1228\s*open/);
    await expect.element(panel.getByRole('img', { name: 'Open pull request' })).toBeVisible();
    await expect.element(panel.getByRole('img', { name: 'Checks failing' })).toBeVisible();
    await expect.element(panel.getByText('Failing')).toBeVisible();
    // GitHub listed none of them: the rollup stays, and nothing was failed to read.
    await expect.poll(() => store.getChecks(REPOSITORY, 'a2')?.kind).toBe('read');
    await expect.element(panel.getByText('Failing')).toBeVisible();
    await expect.element(panel.getByRole('link', { name: CHECKS_ON_GITHUB })).not.toBeInTheDocument();
    await expect
        .element(panel.getByRole('link', { name: 'Open on GitHub' }))
        .toHaveAttribute('href', 'https://github.com/acme/web/commit/a2');
});

test("a pull request's state follows its title 8px after it, not pushed to the panel's edge", async () => {
    const { panel } = await mount(sampleWebappHistory(), 'a2', { width: 600 });

    await expect.element(panel.getByRole('button', { name: /Pull request 1228/ })).toBeVisible();
    const button = panel.getByRole('button', { name: /Pull request 1228/ }).element();
    const state = assertValue(button.lastElementChild);
    const title = assertValue(state.previousElementSibling);
    expect(state.textContent).toBe('open');
    expect(state.getBoundingClientRect().left - title.getBoundingClientRect().right).toBeCloseTo(8, 0);
    expect(state.getBoundingClientRect().right).toBeLessThan(button.getBoundingClientRect().right - 100);
});

test('CH55: with a 40-line message every fact comes before it, a failing check is named without a click, and the message reads in the text colour with its list as a list', async () => {
    const oid = '3f9c2e1a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e';
    const state: CommitState = {
        pullRequest: {
            number: 581,
            state: 'MERGED',
            title: 'Stale state after rename',
            url: 'https://github.com/acme/web/pull/581',
            isDraft: false,
        },
        ci: 'FAILURE',
    };
    const { panel } = await mount(
        {
            commits: [sampleCommit(oid, 20, ['p1']), sampleCommit('p1', 10)],
            states: new Map([[oid, state]]),
            checks: new Map([[oid, [sampleCheckRun('build', 'FAILURE'), sampleCheckRun('lint', 'SUCCESS')]]]),
            bodies: new Map([[oid, sampleLongCommitBody()]]),
        },
        oid,
        { refs: [{ name: 'main', kind: 'branch' }] },
    );

    const message = panel.getByText('The serverRole was renamed in #566', { exact: false });
    await expect.element(message).toBeVisible();
    const failing = panel.getByText('CI / build');
    await expect.element(failing).toBeVisible();
    // Above the fold of the panel's one scroll, with nothing unfolded.
    const scroller = message.element().closest('section > div');
    expect(failing.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(
        scroller?.getBoundingClientRect().bottom ?? 0,
    );

    const facts = [
        panel.getByRole('button', { name: /#581/ }),
        failing,
        panel.getByText('Octo Cat'),
        panel.getByText(/ago · \w+ \d+, \d\d:\d\d/),
        panel.getByRole('button', { name: /^p1/ }),
        panel.getByText('main', { exact: true }),
        panel.getByTitle(oid),
    ];
    for (const fact of facts) {
        expect(
            fact.element().compareDocumentPosition(message.element()) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    }

    const root = message.element().parentElement;
    expect(root && getComputedStyle(root).color).toBe(getTokenColour('color-fg'));
    const items = [...(root?.querySelectorAll('li') ?? [])].map(item => item.textContent.trim());
    expect(items).toHaveLength(30);
    expect(items[0]).toBe('Step 1 of moving the role to its new name');
});

test("the author line's copy button copies the whole sha, which the short one names as its title", async () => {
    const oid = '3f9c2e1a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e';
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    onTestFinished(() => writeText.mockRestore());
    const { panel } = await mount({ commits: [sampleCommit(oid, 10)] }, oid);

    await expect.element(panel.getByTitle(oid)).toHaveTextContent('3f9c2e1');
    await panel.getByRole('button', { name: "Copy the commit's sha" }).click();
    expect(writeText).toHaveBeenCalledWith(oid);
});

test('a long subject GitHub cuts in the headline reads whole once read, nothing of it repeated in the body', async () => {
    const commit = { ...sampleCommit('c1', 10), headline: 'feat: render the list like vdom (#16…' };
    const answered = createPromise();
    const { panel } = await mount(
        {
            commits: [commit],
            subjects: new Map([['c1', 'feat: render the list like vdom (#16077)']]),
            bodies: new Map([['c1', 'Why it renders like that.']]),
            holdIf: operation => (operation === 'CommitDetail' ? answered.promise : null),
        },
        'c1',
    );

    // The loaded commit's, until then.
    await expect.element(panel.getByRole('heading', { name: commit.headline })).toBeVisible();
    answered.resolve();
    await expect
        .element(panel.getByRole('heading', { name: 'feat: render the list like vdom (#16077)' }))
        .toBeVisible();
    await expect.element(panel).toHaveTextContent('Why it renders like that.');
    expect([...panel.element().querySelectorAll('p')].some(element => element.textContent.includes('077)'))).toBe(
        false,
    );
});

test('CH34, CH57, CH58: the pull request and checks not known yet: an empty bar under each title; a commit known to have neither says so in place', async () => {
    const answered = createPromise();
    const { panel } = await mount(
        {
            commits: [sampleCommit('c1', 10)],
            // The details bring the state too.
            holdIf: operation =>
                operation === 'CommitStates' || operation === 'CommitDetail' ? answered.promise : null,
        },
        'c1',
    );
    const pullRequestBar = panel.getByRole('img', { name: 'Pull request not known yet' });
    const checksBar = panel.getByRole('img', { name: 'Checks not known yet' });

    await expect.element(panel.getByRole('heading', { name: 'Pull request' })).toBeVisible();
    await expect.element(panel.getByRole('heading', { name: 'Checks' })).toBeVisible();
    await expect.element(pullRequestBar).toBeVisible();
    await expect.element(checksBar).toBeVisible();
    await expect.element(panel.getByText('No pull request')).not.toBeInTheDocument();

    answered.resolve();
    await expect.element(pullRequestBar).not.toBeInTheDocument();
    await expect.element(checksBar).not.toBeInTheDocument();
    await expect.element(panel.getByRole('heading', { name: 'Pull request' })).toBeVisible();
    await expect.element(panel.getByText('No pull request')).toBeVisible();
    await expect.element(panel.getByRole('heading', { name: 'Checks' })).toBeVisible();
    await expect.element(panel.getByText('No checks')).toBeVisible();
});

test('the rollup shows at once, with no note, while the checks are read; the list then takes its place, in order, only what was skipped folded, its counts as a pull request says them', async () => {
    const answered = createPromise();
    const { panel } = await mount(
        {
            commits: [sampleCommit('c1', 10)],
            states: new Map([['c1', { pullRequest: null, ci: 'FAILURE' }]]),
            checks: new Map([
                [
                    'c1',
                    [
                        sampleCheckRun('lint', 'SUCCESS'),
                        sampleCheckRun('deploy', 'SKIPPED'),
                        sampleCheckRun('e2e', null),
                        sampleCheckRun('build', 'FAILURE'),
                    ],
                ],
            ]),
            holdIf: operation => (operation === 'CommitChecks' ? answered.promise : null),
        },
        'c1',
    );

    await expect.element(panel.getByText('Failing')).toBeVisible();
    await expect.element(panel.getByRole('link', { name: CHECKS_ON_GITHUB })).not.toBeInTheDocument();

    answered.resolve();
    await expect.element(panel.getByText('CI / build')).toBeVisible();
    await expect.element(panel.getByText('Failing', { exact: true })).not.toBeInTheDocument();
    await expect.element(panel.getByText('1 failing · 1 running · 1 passed · 1 skipped')).toBeVisible();
    expect(getRowStarts(panel.element())).toEqual(['CI / build', 'CI / e2e', 'CI / lint', '1 skipped']);

    await panel.getByRole('button', { name: /^1 skipped/ }).click();
    expect(getRowStarts(panel.element())).toEqual(['CI / build', 'CI / e2e', 'CI / lint', '1 skipped', 'CI / deploy']);
});

test('an Actions job opens in the app in a tracked repository, and on GitHub in a new tab in any other', async () => {
    const options: CommitGraphTestOptions = {
        commits: [sampleCommit('c1', 10)],
        states: new Map([['c1', { pullRequest: null, ci: 'FAILURE' }]]),
        checks: new Map([['c1', [sampleCheckRun('build', 'FAILURE')]]]),
    };
    const log = 'CI / build';

    const tracked = await mount(options, 'c1', { tracked: true });
    const inApp = tracked.panel.getByRole('link', { name: log });
    await expect.element(inApp).toHaveAttribute('href', '/acme/web/actions/runs/123/job/456');
    await expect.element(inApp).not.toHaveAttribute('target');
    expect(inApp.element().querySelector('svg')).toBeNull();
    tracked.unmount();

    const untracked = await mount(options, 'c1');
    const onGitHub = untracked.panel.getByRole('link', { name: log });
    await expect.element(onGitHub).toHaveAttribute('href', 'https://github.com/acme/web/actions/runs/123/job/456');
    await expect.element(onGitHub).toHaveAttribute('target', '_blank');
    expect(onGitHub.element().querySelector('svg')).not.toBeNull();
});

test("in a tracked repository another check's address opens in a new tab, and a check with no address has no link", async () => {
    const { panel } = await mount(
        {
            commits: [sampleCommit('c1', 10)],
            states: new Map([['c1', { pullRequest: null, ci: 'FAILURE' }]]),
            checks: new Map([
                [
                    'c1',
                    [
                        {
                            __typename: 'StatusContext',
                            id: 'S_ci',
                            context: 'ci/external',
                            state: 'FAILURE',
                            targetUrl: 'https://ci.example.com/build/1',
                            createdAt: '2026-10-01T00:00:00Z',
                        },
                        { ...sampleCheckRun('build', 'FAILURE'), detailsUrl: null },
                    ],
                ],
            ]),
        },
        'c1',
        { tracked: true },
    );

    const external = panel.getByRole('link', { name: 'ci/external' });
    await expect.element(external).toHaveAttribute('href', 'https://ci.example.com/build/1');
    await expect.element(external).toHaveAttribute('target', '_blank');
    await expect.element(panel.getByText('CI / build')).toBeVisible();
    await expect.element(panel.getByRole('link', { name: 'CI / build' })).not.toBeInTheDocument();
});

test('a failed read keeps the rollup and links to the checks on GitHub, whatever the rollup; a commit with no checks says so, with no link', async () => {
    for (const [ci, word] of [
        ['SUCCESS', 'Passing'],
        ['FAILURE', 'Failing'],
    ] as const) {
        const { panel, unmount } = await mount(
            {
                commits: [sampleCommit('c1', 10)],
                states: new Map([['c1', { pullRequest: null, ci }]]),
                failIf: operation => operation === 'CommitChecks',
            },
            'c1',
        );

        await expect.element(panel.getByText(word)).toBeVisible();
        const link = panel.getByRole('link', { name: CHECKS_ON_GITHUB });
        await expect.element(link).toHaveAttribute('href', 'https://github.com/acme/web/commit/c1/checks');
        await expect.element(link).toHaveAttribute('target', '_blank');
        unmount();
    }

    const none = await mount({ commits: [sampleCommit('c1', 10)], failIf: name => name === 'CommitChecks' }, 'c1');
    await expect.poll(() => none.store.getChecks(REPOSITORY, 'c1')?.kind).toBe('failed');
    await expect.element(none.panel.getByText('No checks')).toBeVisible();
    await expect.element(none.panel.getByRole('link', { name: CHECKS_ON_GITHUB })).not.toBeInTheDocument();
});

test('more checks than a read holds: a link to all of them on GitHub', async () => {
    const { panel } = await mount(
        {
            commits: [sampleCommit('c1', 10)],
            states: new Map([['c1', { pullRequest: null, ci: 'SUCCESS' }]]),
            checks: new Map([['c1', Array.from({ length: 101 }, (_, i) => sampleCheckRun(`job-${i}`, 'SUCCESS'))]]),
        },
        'c1',
    );

    const more = panel.getByRole('link', { name: '1 more on GitHub' });
    await expect.element(more).toHaveAttribute('href', 'https://github.com/acme/web/commit/c1/checks');
    await expect.element(more).toHaveAttribute('target', '_blank');
});

test("in the narrowest panel a check's name gives way and how long it ran stays; the skipped fold's names are cut inside the panel", async () => {
    const long = 'integration-tests-against-the-whole-of-the-staging-environment';
    const { panel } = await mount(
        {
            commits: [sampleCommit('c1', 10)],
            states: new Map([['c1', { pullRequest: null, ci: 'FAILURE' }]]),
            checks: new Map([['c1', [sampleCheckRun(long, 'FAILURE'), sampleCheckRun(`${long}-skipped`, 'SKIPPED')]]]),
        },
        'c1',
        { width: 320 },
    );

    const ran = panel.getByText('failed after 2m 14s');
    await expect.element(ran).toBeVisible();
    expect(ran.element().scrollWidth).toBeLessThanOrEqual(ran.element().clientWidth);
    const name = panel.getByText(`CI / ${long}`, { exact: true }).element();
    expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);

    const names = panel.getByText(`CI / ${long}-skipped`).element();
    expect(names.scrollWidth).toBeGreaterThan(names.clientWidth);
    const fold = panel.getByRole('button', { name: /^1 skipped/ }).element();
    expect(fold.getBoundingClientRect().right).toBeLessThanOrEqual(panel.element().getBoundingClientRect().right);
});

test("CH57: no refs, no pull request, no checks, no parent: each group that stays says so, and a root has no parents' group", async () => {
    const { panel } = await mount({ commits: [sampleCommit('c2', 20, ['c1']), sampleCommit('c1', 10)] }, 'c1');

    await expect.element(panel.getByText('No pull request')).toBeVisible();
    await expect.element(panel.getByText('No checks')).toBeVisible();
    await expect.element(panel).toHaveTextContent('None.');
    await expect
        .poll(() => [...panel.element().querySelectorAll('h3')].map(title => title.textContent))
        .toEqual(['Pull request', 'Checks', 'Refs']);
});

test('CH85: "Re-run job" is on a failing Actions check only for a user known to have write access: none while unknown, none with read access', async () => {
    const unknown = await mount(rerunnable(), 'c1');
    await expect.element(unknown.panel.getByRole('link', { name: 'ci / e2e (chromium)' })).toBeVisible();
    expect(unknown.panel.getByRole('button', { name: 'Re-run job' }).elements()).toHaveLength(0);
    unknown.unmount();

    const reader = await mount(rerunnable({ viewerPermission: 'READ' }), 'c1');
    await reader.container.resolve(RepositoryStore).ensure(REPOSITORY);
    await expect.element(reader.panel.getByRole('link', { name: 'ci / e2e (chromium)' })).toBeVisible();
    expect(reader.panel.getByRole('button', { name: 'Re-run job' }).elements()).toHaveLength(0);
    reader.unmount();

    const writer = await mount(rerunnable({ viewerPermission: 'WRITE' }), 'c1');
    await expect.element(writer.panel.getByRole('button', { name: 'Re-run job' })).toBeInTheDocument();
    // The failing check alone: not the one that passed.
    expect(writer.panel.getByRole('button', { name: 'Re-run job' }).elements()).toHaveLength(1);
});

test("CH85, CH86: Re-run job asks GitHub to re-run the check's job and draws nothing; a refusal is the run store's, naming the check", async () => {
    const rerun = 'POST /repos/acme/web/actions/jobs/456/rerun';
    const { panel, container, github } = await mount(
        rerunnable({
            viewerPermission: 'WRITE',
            answerRest: request =>
                request === rerun
                    ? Response.json({ message: 'Must have admin rights to Repository.' }, { status: 403 })
                    : null,
        }),
        'c1',
    );
    const row = panel.getByRole('listitem').filter({ hasText: 'e2e (chromium)' });
    await expect.element(row.getByRole('button', { name: 'Re-run job' })).toBeInTheDocument();
    const checksRead = github.requests.filter(request => request === 'CommitChecks').length;

    await userEvent.hover(row);
    await userEvent.click(row.getByRole('button', { name: 'Re-run job' }));

    const runs = container.resolve(WorkflowRunStore);
    await expect.poll(() => runs.rerunFailure).not.toBeNull();
    const expected: WorkflowRerunFailure = {
        nameWithOwner: REPOSITORY,
        action: 'rerunJob',
        target: {
            kind: 'check',
            name: 'ci / e2e (chromium)',
            url: 'https://github.com/acme/web/actions/runs/123/job/456',
        },
        reason: { kind: 'noPermission' },
        toast: true,
        at: SAMPLE_COMMITS_NOW,
    };
    expect(runs.rerunFailure).toEqual(expected);
    expect(github.requests.filter(request => request === rerun)).toHaveLength(1);
    // Nothing drawn, nothing read again: the check stands as last read.
    await expect.element(row).toHaveTextContent(/failed after/);
    expect(github.requests.filter(request => request === 'CommitChecks')).toHaveLength(checksRead);
});

test('D12: a commit not loaded is quiet until it is read, and then drawn from the read', async () => {
    const history = [sampleCommit('c1', 10, ['old'])];
    const options: CommitGraphTestOptions = {
        commits: [...history, sampleCommit('old', 1)],
        branches: [sampleCommitRef('main', 'c1')],
        kept: history,
        holdIf: operation => (operation === 'CommitHistories' ? new Promise<void>(() => {}) : null),
    };
    const { panel, store } = await mount(options, 'old');
    await expect.element(panel).toHaveTextContent("Not in the graph's loaded history");
    await expect.element(panel.getByRole('heading', { name: 'Commit old' })).toBeVisible();
    expect(store.get(REPOSITORY)?.commits.map(commit => commit.oid)).toEqual(['c1']);
});

test('CH40: a read that fails says so quietly: a commit not loaded has the rest of its panel, a loaded one all it knows', async () => {
    const history = [sampleCommit('c1', 10, ['old'])];
    const failing: CommitGraphTestOptions = {
        commits: [...history, sampleCommit('old', 1)],
        branches: [sampleCommitRef('main', 'c1')],
        kept: history,
        holdIf: operation => (operation === 'CommitHistories' ? new Promise<void>(() => {}) : null),
        failIf: operation => operation === 'CommitDetail',
    };
    const notLoaded = await mount(failing, 'old');
    await expect.element(notLoaded.panel).toHaveTextContent("GitHub can't be asked for this commit right now.");
    await expect.element(notLoaded.panel.getByRole('link', { name: 'Open on GitHub' })).toBeVisible();
    notLoaded.unmount();

    const loaded = await mount(failing, 'c1');
    await expect
        .element(loaded.panel)
        .toHaveTextContent("GitHub can't be asked for the rest of this message right now.");
    await expect.element(loaded.panel.getByRole('heading', { name: 'Commit c1' })).toBeVisible();
});

/** A commit with a failing Actions check and one that passed, the user's role as `options` give it. */
function rerunnable(options: Partial<CommitGraphTestOptions> = {}): CommitGraphTestOptions {
    return {
        commits: [sampleCommit('c1', 10)],
        states: new Map([['c1', { pullRequest: null, ci: 'FAILURE' }]]),
        checks: new Map([
            ['c1', [sampleCheckRun('e2e (chromium)', 'FAILURE', 'ci'), sampleCheckRun('lint', 'SUCCESS', 'ci')]],
        ]),
        ...options,
    };
}

/** A colour token of `styles/tokens.scss` as `getComputedStyle` writes it. */
function getTokenColour(name: string) {
    const hex = new RegExp(`^\\$${name}: #([0-9a-f]{6});`, 'm').exec(tokens)?.[1] ?? '';
    const [r, g, b] = [0, 2, 4].map(start => Number.parseInt(hex.slice(start, start + 2), 16));
    return `rgb(${r}, ${g}, ${b})`;
}

/** The first text of each row of the list of checks: a check's name, or the folded row's counts. */
function getRowStarts(panel: Element) {
    return [...panel.querySelectorAll('li')].map(row => row.querySelector('span')?.textContent);
}

/** The panel on the commit `oid`, its graph opened and its details, state and checks asked for, as the view does. */
async function mount(options: CommitGraphTestOptions, oid: string, panel: MountOptions = {}) {
    const { container, store, github, ready } = createCommitGraphTest(options);
    await ready;
    if (panel.tracked) {
        const tracking = container.resolve(TrackingStore);
        await tracking.ready();
        tracking.choose({ repositories: [{ nameWithOwner: REPOSITORY, id: 'R_web' }], projects: [] });
    }

    await store.open(REPOSITORY);
    const commit = { oid, id: `C_${oid}` };
    store.ensureDetail(REPOSITORY, oid);
    store.ensureStates(REPOSITORY, [commit]);
    store.ensureChecks(REPOSITORY, oid);

    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/:path(.*)*', component: defineComponent({ render: () => null }) }],
    });
    const host = document.createElement('div');
    host.style.display = 'flex';
    host.style.height = '600px';
    if (panel.width !== undefined) {
        host.style.width = `${panel.width}px`;
    }
    document.body.append(host);
    const app = createApp({
        setup: () => () =>
            h(CommitDetails, {
                nameWithOwner: REPOSITORY,
                oid,
                refs: panel.refs ?? [],
                chosenRef: null,
                url: `https://github.com/${REPOSITORY}/commit/${oid}`,
                now: SAMPLE_COMMITS_NOW,
            }),
    });
    app.use(IocPlugin, { container });
    app.use(router);
    await router.isReady();
    app.mount(host);
    let mounted = true;
    onTestFinished(unmount);

    return { store, container, github, unmount, panel: page.getByRole('region', { name: 'Commit details' }) };

    function unmount() {
        if (mounted) {
            mounted = false;
            app.unmount();
            host.remove();
        }
    }
}

/// <reference types="bun" />
// IndexedDB for bun; every test uses its own login, so their databases never meet.
import 'fake-indexeddb/auto';

import type { CheckRunAnnotationsQuery } from '@githq/github/generated.gen.js';
import type { WorkflowJobAnnotation } from '@githq/github/readCheckRunAnnotations.js';
import { expect, test } from 'bun:test';
import { computed } from 'vue';

import { createPromise } from '@nzyme/utils/createPromise.js';

import { AuthStore } from '@/auth/AuthStore.js';
import { GitHubRateLimitStore } from '@/services/GitHubRateLimitStore.js';
import { createActionsWorld } from '@/testing/createActionsWorld.js';
import type { ActionsWorld } from '@/testing/createActionsWorld.js';
import { createTestSession } from '@/testing/createTestSession.js';
import type { TestGraphQLAnswer, TestGraphQLRequest, TestRestAnswer } from '@/testing/createTestSession.js';
import { setIndexedDbPersistence } from '@/testing/setIndexedDbPersistence.js';
import { ReloadHolds } from '@/sync/ReloadHolds.js';
import { uniqueLogin } from '@/testing/uniqueLogin.js';
import { TrackingStore } from '@/tracking/TrackingStore.js';

import { JobLogRefusal } from './utils/JobLogRefusal.js';
import { WorkflowRunHistory } from './WorkflowRunHistory.js';
import { WorkflowRunStore } from './WorkflowRunStore.js';
import type { WorkflowCheckTarget, WorkflowRerunFailure } from './WorkflowRunStore.js';
import { WorkflowStore } from './WorkflowStore.js';

const REPO = 'acme/web';
const RUN = 7;
const JOB = 70;
const STEPS = [
    {
        name: 'Tests',
        number: 1,
        status: 'completed',
        conclusion: 'failure',
        startedAt: '2026-11-02T19:00:10Z',
        completedAt: '2026-11-02T19:00:20Z',
    },
];
/** Job 70 as a commit's check list shows it. */
const CHECK: WorkflowCheckTarget = {
    nameWithOwner: REPO,
    jobId: JOB,
    name: 'Deploy / Job 70',
    url: `https://github.com/${REPO}/actions/runs/${RUN}/job/${JOB}`,
};
const FINISHED = '2026-11-02T19:01:00Z';
const AGAIN = '2026-11-02T19:09:00Z';
const NOT_ACQUIRED: WorkflowJobAnnotation = {
    level: 'failure',
    title: null,
    message: 'The job was not acquired by Runner of type hosted even after multiple attempts',
};
const DEPRECATED: WorkflowJobAnnotation = { level: 'warning', title: 'Node', message: 'Node 16 is deprecated' };
const LOG =
    '\uFEFF2026-11-02T19:00:10.1234567Z ##[group]Run bun test\n2026-11-02T19:00:11.1234567Z ##[error]exit code 1\n';

test('nothing is read until asked', async () => {
    const { session } = setup(worldWithRun());

    await session.clock.advance(0);

    expect(session.github.requests.filter(({ operation }) => operation.includes('/actions/'))).toEqual([]);
});

test('a run is told as stored at once, then as read', async () => {
    const { session, store } = setup(worldWithRun());
    session.container.resolve(TrackingStore).track({ repository: { nameWithOwner: REPO, id: 'R_web' } });
    session.container.resolve(WorkflowStore).set(storedRun());

    expect(store.getRun(REPO, RUN)).toMatchObject({
        status: 'loading',
        run: { id: RUN, workflowName: 'Stored name', headCommitMessage: null },
    });

    await session.clock.advance(0);

    expect(store.getRun(REPO, RUN)).toMatchObject({
        status: 'ready',
        run: { id: RUN, workflowName: 'Deploy', headCommitMessage: `Commit of run ${RUN}` },
    });
    expect(runRequests(session.github.requests)).toEqual([`GET /repos/${REPO}/actions/runs/${RUN}`]);
});

test('a run GitHub does not have is gone, one it fails on says how, and refreshing asks again', async () => {
    const world = worldWithRun();
    const { session, store } = setup(world);

    store.getRun(REPO, 999);
    await session.clock.advance(0);
    expect(store.getRun(REPO, 999)).toMatchObject({ status: 'gone', run: null });

    world.repository(REPO).refusal = 500;
    store.getRun(REPO, RUN);
    await session.clock.advance(0);
    expect(store.getRun(REPO, RUN)).toMatchObject({ status: 'failed', httpStatus: 500, run: null });

    world.repository(REPO).refusal = null;
    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    expect(store.getRun(REPO, RUN)).toMatchObject({ status: 'ready', run: { id: RUN } });
});

test('asking again says what it said until GitHub answers: the page has nothing to blink', async () => {
    const world = worldWithRun();
    const { session, store } = setup(world);

    store.getRun(REPO, 999);
    store.getJobs(REPO, 999);
    await session.clock.advance(0);
    store.refresh(REPO, 999);
    expect(store.getRun(REPO, 999)).toMatchObject({ status: 'gone', run: null });
    expect(store.getJobs(REPO, 999)).toMatchObject({ status: 'gone', jobs: [] });
    await session.clock.advance(0);

    world.repository(REPO).refusal = 500;
    store.getJobs(REPO, RUN);
    await session.clock.advance(0);
    store.refresh(REPO, RUN);
    expect(store.getJobs(REPO, RUN)).toMatchObject({ status: 'failed', httpStatus: 500 });
    await session.clock.advance(0);
    expect(store.getJobs(REPO, RUN)).toMatchObject({ status: 'failed', httpStatus: 500 });

    world.repository(REPO).refusal = null;
    store.refresh(REPO, RUN);
    expect(store.getJobs(REPO, RUN)).toMatchObject({ status: 'failed', httpStatus: 500 });
    await session.clock.advance(0);
    expect(store.getJobs(REPO, RUN).status).toBe('ready');
});

test('the jobs say when GitHub last answered for them: a 304 counts, a failure does not', async () => {
    const world = worldWithRun();
    const { session, store } = setup(world);

    expect(store.getJobs(REPO, RUN).checkedAt).toBeNull();
    await session.clock.advance(0);
    const first = session.clock.now();
    expect(store.getJobs(REPO, RUN).checkedAt).toBe(first);

    await session.clock.advance(30_000);
    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    const second = session.clock.now();
    expect(second).toBeGreaterThan(first);
    expect(store.getJobs(REPO, RUN).checkedAt).toBe(second);

    world.repository(REPO).refusal = 500;
    await session.clock.advance(30_000);
    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    expect(store.getJobs(REPO, RUN).checkedAt).toBe(second);
});

test('jobs are read once, refreshed conditionally: a 304 keeps them, a change is told, a failure says nothing', async () => {
    const world = worldWithRun();
    const { session, store } = setup(world);

    store.getJobs(REPO, RUN);
    store.getJobs(REPO, RUN);
    expect(store.getJobs(REPO, RUN)).toEqual({ jobs: [], status: 'loading', httpStatus: null, checkedAt: null });
    await session.clock.advance(0);
    expect(store.getJobs(REPO, RUN).status).toBe('ready');
    expect(store.getJobs(REPO, RUN).jobs.map(entry => entry.id)).toEqual([JOB]);
    expect(jobRequests(session.github.requests)).toHaveLength(1);

    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    const [, conditional] = jobRequests(session.github.requests);
    expect(typeof conditional?.variables.ifNoneMatch).toBe('string');
    expect(store.getJobs(REPO, RUN).jobs.map(entry => entry.id)).toEqual([JOB]);

    world.repository(REPO).jobs.set(RUN, [job(JOB), job(71)]);
    store.refresh(REPO, RUN);
    expect(store.getJobs(REPO, RUN).status).toBe('ready');
    await session.clock.advance(0);
    expect(store.getJobs(REPO, RUN).jobs.map(entry => entry.id)).toEqual([JOB, 71]);

    world.repository(REPO).refusal = 500;
    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    expect(store.getJobs(REPO, RUN)).toMatchObject({ status: 'ready', httpStatus: null });
    expect(store.getJobs(REPO, RUN).jobs).toHaveLength(2);
});

test('a log loads, is read once however often asked, and comes parsed', async () => {
    const { session, store } = setup(worldWithRun());

    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS })).toEqual({ status: 'loading' });
    store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    await session.clock.advance(0);

    const state = store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    if (state.status !== 'ready') {
        throw new Error(`Expected a read log, got ${state.status}`);
    }

    expect(state.log.errors.length).toBeGreaterThan(0);
    expect(state.log.lines.map(({ text, stepNumber }) => ({ text, stepNumber }))).toEqual([
        { text: 'Run bun test', stepNumber: 1 },
        { text: 'exit code 1', stepNumber: 1 },
    ]);
    expect(logRequests(session.github.requests)).toEqual([`GET /repos/${REPO}/actions/jobs/${JOB}/logs`]);
});

test.each([404, 410])('a log answering %d is gone, and no failure', async status => {
    const world = worldWithRun();
    world.repository(REPO).logs.set(JOB, status);
    const { session, store } = setup(world);

    store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    await session.clock.advance(0);

    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS })).toEqual({ status: 'gone' });
});

test('a log failing says with what, and retrying reads it, one read at a time', async () => {
    const world = worldWithRun();
    world.repository(REPO).logs.set(JOB, 502);
    const { session, store } = setup(world);

    store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    await session.clock.advance(0);
    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS })).toEqual({
        status: 'failed',
        httpStatus: 502,
    });

    world.repository(REPO).logs.set(JOB, LOG);
    store.retry({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    store.retry({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS })).toEqual({ status: 'loading' });
    await session.clock.advance(0);

    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS }).status).toBe('ready');
    expect(logRequests(session.github.requests)).toHaveLength(2);
});

test.each(['tooLarge', 'refused'] as const)(
    'a log the app itself turned down (%s) says so, not that GitHub did not answer',
    async reason => {
        const world = worldWithRun();
        const session = createTestSession({
            login: uniqueLogin(),
            answer: () => undefined,
            answerRest: request => {
                if (request.operation.endsWith('/logs')) {
                    throw new JobLogRefusal(reason);
                }

                return world.answerRest(request);
            },
        });
        setIndexedDbPersistence(session.container);
        const store = session.container.resolve(WorkflowRunStore);

        store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
        await session.clock.advance(0);

        expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS })).toEqual({ status: reason });
    },
);

test('of the logs read the 5 last asked stay; one dropped is read anew', async () => {
    const world = worldWithRun();
    for (const id of [1, 2, 3, 4, 5, 6]) {
        world.repository(REPO).logs.set(id, LOG);
    }

    const { session, store } = setup(world);
    for (const id of [1, 2, 3, 4, 5]) {
        store.getLog({ nameWithOwner: REPO, jobId: id, steps: STEPS });
    }

    await session.clock.advance(0);
    store.getLog({ nameWithOwner: REPO, jobId: 1, steps: STEPS });
    store.getLog({ nameWithOwner: REPO, jobId: 6, steps: STEPS });
    await session.clock.advance(0);
    expect(logRequests(session.github.requests)).toHaveLength(6);

    expect(store.getLog({ nameWithOwner: REPO, jobId: 1, steps: STEPS }).status).toBe('ready');
    expect(logRequests(session.github.requests)).toHaveLength(6);

    expect(store.getLog({ nameWithOwner: REPO, jobId: 2, steps: STEPS }).status).toBe('loading');
    await session.clock.advance(0);
    expect(logRequests(session.github.requests)).toHaveLength(7);
});

test('with the core allowance used up nothing is asked, and each read says it was not', async () => {
    const world = worldWithRun();
    const { session, store } = setup(world);
    session.github.coreRemaining = 0;
    store.getJobs(REPO, 999);
    await session.clock.advance(0);
    session.github.requests.length = 0;

    expect(store.getRun(REPO, RUN)).toMatchObject({ status: 'failed', httpStatus: null });
    expect(store.getJobs(REPO, RUN)).toMatchObject({ status: 'failed', httpStatus: null });
    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS })).toEqual({
        status: 'failed',
        httpStatus: null,
    });
    store.retry({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    store.refresh(REPO, RUN);
    await session.clock.advance(0);

    expect(session.github.requests.filter(({ operation }) => operation.includes('/actions/'))).toEqual([]);
});

test('an answer for an ended session is dropped, and what was read goes with the user', async () => {
    const { session, store } = setup(worldWithRun());
    store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    await session.clock.advance(0);
    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS }).status).toBe('ready');

    // The first user's reads are held past their session's end, the next user's until the end of the test.
    const first = createPromise();
    const second = createPromise();
    let held = first;
    session.github.holdIf = () => held.promise;
    store.getLog({ nameWithOwner: REPO, jobId: 71, steps: STEPS });
    store.getJobs(REPO, RUN);
    store.getRun(REPO, RUN);

    session.signInFromAnotherTab('someone-else');
    held = second;
    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS })).toEqual({ status: 'loading' });
    expect(store.getLog({ nameWithOwner: REPO, jobId: 71, steps: STEPS })).toEqual({ status: 'loading' });
    expect(store.getRun(REPO, RUN)).toMatchObject({ status: 'loading', run: null });

    first.resolve();
    await session.clock.advance(0);
    expect(store.getLog({ nameWithOwner: REPO, jobId: 71, steps: STEPS })).toEqual({ status: 'loading' });
    expect(store.getJobs(REPO, RUN).jobs).toEqual([]);
    expect(store.getRun(REPO, RUN)).toMatchObject({ status: 'loading', run: null });

    second.resolve();
    await session.clock.advance(0);
    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS }).status).toBe('ready');
});

test('signing out drops the logs, and nothing is read while signed out', async () => {
    const { session, store } = setup(worldWithRun());
    store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    await session.clock.advance(0);
    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS }).status).toBe('ready');

    session.github.requests.length = 0;
    session.signOutFromAnotherTab();

    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS })).toEqual({ status: 'loading' });
    expect(store.getJobs(REPO, RUN)).toMatchObject({ status: 'loading', jobs: [] });
    store.retry({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    expect(session.github.requests.filter(({ operation }) => operation.includes('/actions/'))).toEqual([]);
});

test('`get…` may be called from a `computed`, which follows the read and the sign-out', async () => {
    const { session, store } = setup(worldWithRun());
    const log = computed(() => store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS }).status);
    const jobs = computed(() => store.getJobs(REPO, RUN).status);

    expect(log.value).toBe('loading');
    expect(jobs.value).toBe('loading');

    await session.clock.advance(0);
    expect(log.value).toBe('ready');
    expect(jobs.value).toBe('ready');

    session.signInFromAnotherTab('someone-else');
    expect(log.value).toBe('loading');
});

test('W4j: a re-run shows at once: the run and its failed jobs running, the attempt moved on, one request whatever is pressed', async () => {
    const world = worldWithRun();
    const context = setup(world);
    const { session, store } = context;
    await read(context);
    const passed = { ...job(71), conclusion: 'success' };
    world.repository(REPO).jobs.set(RUN, [job(JOB), passed]);
    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    const answer = createPromise();
    session.github.hold = answer.promise;

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    store.rerun({ nameWithOwner: REPO, run: readRun(store) });

    expect(store.getRun(REPO, RUN).run).toMatchObject({ status: 'in_progress', conclusion: null });
    expect(store.getJobs(REPO, RUN).jobs).toMatchObject([
        { id: JOB, status: 'in_progress', conclusion: null, completedAt: null },
        { id: 71, status: 'completed', conclusion: 'success' },
    ]);

    answer.resolve();
    await session.clock.advance(0);
    expect(rerunRequests(session.github.requests)).toHaveLength(1);
});

test('W4j: with GitHub’s reads still saying it failed the run stays running, then their word stands', async () => {
    const context = setup(worldWithRun());
    const { session, store } = context;
    await read(context);

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    await session.clock.advance(0);
    expect(store.getRun(REPO, RUN).run?.status).toBe('in_progress');

    await session.clock.advance(2 * 60_000);
    expect(store.getRun(REPO, RUN).run).toMatchObject({ status: 'completed', conclusion: 'failure' });
});

test('W4j: the failed job’s log is read again once it finishes under the same id', async () => {
    const world = worldWithRun();
    const context = setup(world);
    const { session, store } = context;
    await read(context);
    store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: [] });
    await session.clock.advance(0);
    expect(logRequests(session.github.requests)).toHaveLength(1);

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    await session.clock.advance(0);
    store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: [] });
    await session.clock.advance(0);

    expect(logRequests(session.github.requests)).toHaveLength(2);
});

test('W4l: a refusal takes it all back, shows once until dismissed, and offers the re-run again', async () => {
    const context = setup(worldWithRun(), {
        actionAnswer: () => ({
            status: 403,
            body: { message: 'Unable to retry this workflow run because it was created over a month ago' },
        }),
    });
    const { session, store } = context;
    await read(context);

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    await session.clock.advance(0);

    expect(store.getRun(REPO, RUN).run).toMatchObject({ status: 'completed', conclusion: 'failure' });
    expect(store.getJobs(REPO, RUN).jobs).toMatchObject([{ id: JOB, status: 'completed', conclusion: 'failure' }]);
    expect(store.rerunFailure).toMatchObject({
        action: 'rerunFailed',
        target: { kind: 'run', runId: RUN },
        reason: { kind: 'tooOld' },
        toast: true,
    });

    store.setRerunToast(false);
    expect(store.rerunFailure).toMatchObject({ toast: false });
    store.dismissRerunFailure();
    expect(store.rerunFailure).toBeNull();

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    await session.clock.advance(0);
    expect(rerunRequests(session.github.requests)).toHaveLength(2);
});

test('W4l: “already running” follows the run GitHub says is going', async () => {
    const world = worldWithRun();
    const context = setup(world, {
        actionAnswer: () => {
            const repository = world.repository(REPO);
            repository.runs = repository.runs.map(run => ({ ...run, status: 'in_progress', conclusion: null }));
            return { status: 403, body: { message: 'This workflow is already running' } };
        },
    });
    const { session, store } = context;
    await read(context);

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    await session.clock.advance(0);

    expect(store.rerunFailure?.reason.kind).toBe('alreadyRunning');
    expect(store.getRun(REPO, RUN).run?.status).toBe('in_progress');
});

test('with the allowance used up nothing is sent and nothing shows as running, and it says so', async () => {
    const context = setup(worldWithRun());
    const { session, store } = context;
    await read(context);
    const until = session.clock.now() + 60_000;
    session.container.resolve(GitHubRateLimitStore).update({
        resource: 'core',
        limit: 5000,
        remaining: 0,
        resetAt: new Date(until),
    });

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    await session.clock.advance(0);

    expect(rerunRequests(session.github.requests)).toEqual([]);
    expect(store.getRun(REPO, RUN).run?.status).toBe('completed');
    expect(store.rerunFailure?.reason).toEqual({ kind: 'allowance', until });
});

test('with the jobs known and none of them failed nothing is sent', async () => {
    const world = worldWithRun();
    world.repository(REPO).jobs.set(RUN, [{ ...job(JOB), conclusion: 'success' }]);
    const context = setup(world);
    const { session, store } = context;
    await read(context);

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    await session.clock.advance(0);

    expect(rerunRequests(session.github.requests)).toEqual([]);
});

test('re-running the failed jobs of a run whose jobs were never read, a row of its workflow’s runs, sends it and shows the run running at once', async () => {
    const { session, store } = setup(worldWithRun());
    session.container.resolve(TrackingStore).track({ repository: { nameWithOwner: REPO, id: 'R_web' } });
    const stored = storedRun();
    session.container.resolve(WorkflowStore).set(stored);
    const row = stored.workflows[0]?.runs[0];
    expect(row).toBeDefined();
    const answer = createPromise();
    session.github.hold = answer.promise;

    store.rerun({ nameWithOwner: REPO, run: row! });

    expect(store.getRun(REPO, RUN).run).toMatchObject({ status: 'in_progress', conclusion: null, runAttempt: 2 });
    answer.resolve();
    await session.clock.advance(0);
    expect(actionRequests(session.github.requests)).toEqual([
        `POST /repos/${REPO}/actions/runs/${RUN}/rerun-failed-jobs`,
    ]);
    expect(store.rerunFailure).toBeNull();
});

test('the tab does not reload while a re-run’s answer is due or its failure not dismissed', async () => {
    const context = setup(worldWithRun(), { actionAnswer: () => ({ status: 502, body: { message: 'Bad gateway' } }) });
    const { session, store } = context;
    await read(context);
    const holds = session.container.resolve(ReloadHolds);
    expect(holds.held).toBe(false);

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    expect(holds.held).toBe(true);
    await session.clock.advance(0);
    expect(store.rerunFailure?.reason).toEqual({ kind: 'serverError', status: 502 });
    expect(holds.held).toBe(true);

    store.dismissRerunFailure();
    expect(holds.held).toBe(false);
});

test('an answer for a session that ended changes nothing and throws nothing', async () => {
    const context = setup(worldWithRun(), {
        actionAnswer: () => ({
            status: 403,
            body: { message: 'This workflow is already running' },
        }),
    });
    const { session, store } = context;
    await read(context);
    const answer = createPromise();
    session.github.hold = answer.promise;

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    session.container.resolve(AuthStore).signOut();
    answer.resolve();
    await session.clock.advance(0);

    expect(store.rerunFailure).toBeNull();
});

test('re-running all jobs shows each running at once, the passed ones too, goes once, and its workflow’s runs list follows', async () => {
    const world = worldWithRun();
    const repository = world.repository(REPO);
    repository.jobs.set(RUN, [job(JOB), { ...job(71), conclusion: 'success' }]);
    const context = setup(world, {
        actionAnswer: () => {
            repository.runs = repository.runs.map(run => ({ ...run, status: 'in_progress', conclusion: null }));
            return { status: 201, body: {} };
        },
    });
    const { session, store } = context;
    const history = session.container.resolve(WorkflowRunHistory);
    history.open({ nameWithOwner: REPO, workflowId: 1 });
    await read(context);
    const target = { nameWithOwner: REPO, run: readRun(store) };

    store.rerunAll(target);
    store.rerunAll(target);

    expect(store.getRun(REPO, RUN).run).toMatchObject({ status: 'in_progress', runAttempt: 2 });
    expect(store.getJobs(REPO, RUN).jobs).toMatchObject([
        { id: JOB, status: 'in_progress' },
        { id: 71, status: 'in_progress' },
    ]);
    await session.clock.advance(0);
    expect(actionRequests(session.github.requests)).toEqual([`POST /repos/${REPO}/actions/runs/${RUN}/rerun`]);
    expect(history.getRuns({ nameWithOwner: REPO, workflowId: 1 }).runs).toMatchObject([
        { id: RUN, status: 'in_progress' },
    ]);
});

test('re-running a job shows only that one running and asks for it by its id', async () => {
    const world = worldWithRun();
    world.repository(REPO).jobs.set(RUN, [job(JOB), { ...job(71), conclusion: 'success' }]);
    const context = setup(world);
    const { session, store } = context;
    await read(context);

    store.rerunJob({ nameWithOwner: REPO, run: readRun(store), jobId: 71 });

    expect(store.getJobs(REPO, RUN).jobs).toMatchObject([
        { id: JOB, status: 'completed' },
        { id: 71, status: 'in_progress' },
    ]);
    await session.clock.advance(0);
    expect(actionRequests(session.github.requests)).toEqual([`POST /repos/${REPO}/actions/jobs/71/rerun`]);
});

test('CH85: a commit’s check re-runs its job by its id and draws nothing: its run and job stay as read, nothing is read again', async () => {
    const context = setup(worldWithRun());
    const { session, store } = context;
    await read(context);
    const before = session.github.requests.length;

    store.rerunCheck(CHECK);

    expect(store.getJobs(REPO, RUN).jobs).toMatchObject([{ id: JOB, status: 'completed', conclusion: 'failure' }]);
    await session.clock.advance(0);
    expect(session.github.requests.slice(before).map(({ operation }) => operation)).toEqual([
        `POST /repos/${REPO}/actions/jobs/${JOB}/rerun`,
    ]);
    expect(store.getRun(REPO, RUN).run).toMatchObject({ status: 'completed', conclusion: 'failure' });
    expect(store.rerunFailure).toBeNull();
});

test('CH86: a commit’s check GitHub refused to re-run is said naming the check; with the allowance used up nothing is sent', async () => {
    const context = setup(worldWithRun(), {
        actionAnswer: () => ({ status: 403, body: { message: 'Must have admin rights to Repository.' } }),
    });
    const { session, store } = context;

    store.rerunCheck(CHECK);
    await session.clock.advance(0);

    const refused: WorkflowRerunFailure = {
        nameWithOwner: REPO,
        action: 'rerunJob',
        target: { kind: 'check', name: CHECK.name, url: CHECK.url },
        reason: { kind: 'noPermission' },
        toast: true,
        at: session.clock.now(),
    };
    expect(store.rerunFailure).toEqual(refused);

    const until = session.clock.now() + 60_000;
    session.container.resolve(GitHubRateLimitStore).update({
        resource: 'core',
        limit: 5000,
        remaining: 0,
        resetAt: new Date(until),
    });
    store.rerunCheck(CHECK);
    await session.clock.advance(0);
    expect(actionRequests(session.github.requests)).toHaveLength(1);
    expect(store.rerunFailure).toMatchObject({ target: { kind: 'check' }, reason: { kind: 'allowance', until } });
});

test('a run that finished is not cancelled; one that ended before the cancel got there says so', async () => {
    const world = worldWithRun();
    const context = setup(world, {
        actionAnswer: () => ({
            status: 409,
            body: { message: 'Cannot cancel a workflow run that is completed.' },
        }),
    });
    const { session, store } = context;
    await read(context);

    store.cancel({ nameWithOwner: REPO, run: readRun(store) });
    await session.clock.advance(0);
    expect(actionRequests(session.github.requests)).toEqual([]);

    store.cancel({ nameWithOwner: REPO, run: { ...readRun(store), status: 'in_progress', conclusion: null } });
    await session.clock.advance(0);
    expect(actionRequests(session.github.requests)).toEqual([`POST /repos/${REPO}/actions/runs/${RUN}/cancel`]);
    expect(store.rerunFailure).toMatchObject({
        action: 'cancel',
        target: { kind: 'run', runId: RUN },
        reason: { kind: 'alreadyFinished' },
    });
});

test('a run cancelled shows cancelled in its workflow’s runs list once GitHub took it, without waiting for the sync', async () => {
    const world = worldWithRun();
    const repository = world.repository(REPO);
    repository.runs = repository.runs.map(run => ({ ...run, status: 'in_progress', conclusion: null }));
    const context = setup(world, {
        actionAnswer: () => {
            repository.runs = repository.runs.map(run => ({ ...run, status: 'completed', conclusion: 'cancelled' }));
            return { status: 202, body: {} };
        },
    });
    const { session, store } = context;
    const history = session.container.resolve(WorkflowRunHistory);
    const target = { nameWithOwner: REPO, workflowId: 1 };
    history.open(target);
    await read(context);
    expect(history.getRuns(target).runs).toMatchObject([{ id: RUN, status: 'in_progress' }]);

    store.cancel({ nameWithOwner: REPO, run: readRun(store) });
    await session.clock.advance(0);

    expect(history.getRuns(target).runs).toMatchObject([{ id: RUN, status: 'completed', conclusion: 'cancelled' }]);
});

test('a workflow disabled shows disabled at once; GitHub refusing it brings it back and says so', async () => {
    const { session, store } = setup(worldWithRun(), {
        actionAnswer: () => ({
            status: 403,
            body: { message: 'Resource not accessible by integration' },
        }),
    });
    session.container.resolve(TrackingStore).track({ repository: { nameWithOwner: REPO, id: 'R_web' } });
    const workflows = session.container.resolve(WorkflowStore);
    workflows.set(storedRun());
    const state = () => workflows.get(REPO)?.workflows[0]?.workflow.state;
    const answer = createPromise();
    session.github.hold = answer.promise;

    store.setEnabled({ nameWithOwner: REPO, workflowId: 1, enabled: false });

    expect(state()).toBe('disabled_manually');
    answer.resolve();
    await session.clock.advance(0);
    expect(state()).toBe('active');
    expect(store.rerunFailure).toMatchObject({
        action: 'disable',
        target: { kind: 'workflow', workflowName: 'Stored name' },
        reason: { kind: 'noPermission' },
    });
});

test('the annotations of the finished jobs are read in one go as the jobs land, and again for a job finished anew', async () => {
    const world = worldWithRun();
    const repository = world.repository(REPO);
    repository.jobs.set(RUN, [
        annotated(JOB, FINISHED),
        annotated(71, FINISHED),
        { ...annotated(72, FINISHED), status: 'in_progress', conclusion: null },
        { ...job(73), completed_at: FINISHED },
    ]);
    const annotations = new Map([['CR_70', [NOT_ACQUIRED, DEPRECATED]]]);
    const { session, store } = setup(world, { answer: request => answerAnnotations(request, annotations) });

    await read({ session, store });

    expect(annotationRequests(session.github.requests)).toEqual([['CR_70', 'CR_71']]);
    const expected: readonly WorkflowJobAnnotation[] = [NOT_ACQUIRED, DEPRECATED];
    expect(store.getAnnotations(REPO, JOB)).toEqual(expected);
    expect(store.getAnnotations(REPO, 71)).toEqual([]);

    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    expect(annotationRequests(session.github.requests)).toHaveLength(1);

    annotations.set('CR_71', [DEPRECATED]);
    repository.jobs.set(RUN, [
        annotated(JOB, FINISHED),
        annotated(71, AGAIN),
        annotated(72, AGAIN),
        { ...job(73), completed_at: FINISHED },
    ]);
    store.refresh(REPO, RUN);
    await session.clock.advance(0);

    expect(annotationRequests(session.github.requests)).toEqual([
        ['CR_70', 'CR_71'],
        ['CR_71', 'CR_72'],
    ]);
    expect(store.getAnnotations(REPO, JOB)).toEqual(expected);
    expect(store.getAnnotations(REPO, 71)).toEqual([DEPRECATED]);
});

test.each<[string, (request: TestGraphQLRequest) => TestGraphQLAnswer | undefined]>([
    ['failing', () => undefined],
    ['refused', () => ({ data: null, errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible' }] })],
])('annotations %s change nothing but themselves, and are asked again only when the jobs change', async (_, refuse) => {
    const world = worldWithRun();
    const repository = world.repository(REPO);
    repository.jobs.set(RUN, [annotated(JOB, FINISHED)]);
    let answer: (request: TestGraphQLRequest) => TestGraphQLAnswer | undefined = refuse;
    const { session, store } = setup(world, { answer: request => answer(request) });
    const holds = session.container.resolve(ReloadHolds);

    await read({ session, store });
    store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS });
    await session.clock.advance(0);

    expect(annotationRequests(session.github.requests)).toHaveLength(1);
    expect(store.getAnnotations(REPO, JOB)).toEqual([]);
    expect(store.getJobs(REPO, RUN)).toMatchObject({ status: 'ready', httpStatus: null, jobs: [{ id: JOB }] });
    expect(store.getRun(REPO, RUN)).toMatchObject({ status: 'ready', httpStatus: null });
    expect(store.getLog({ nameWithOwner: REPO, jobId: JOB, steps: STEPS }).status).toBe('ready');
    expect(store.rerunFailure).toBeNull();
    expect(store.pageFreshness).toBeNull();
    expect(holds.held).toBe(false);

    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    expect(annotationRequests(session.github.requests)).toHaveLength(1);

    answer = request => answerAnnotations(request, new Map([['CR_70', [NOT_ACQUIRED]]]));
    repository.jobs.set(RUN, [annotated(JOB, FINISHED), annotated(71, FINISHED)]);
    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    expect(annotationRequests(session.github.requests)).toEqual([['CR_70'], ['CR_70', 'CR_71']]);
    expect(store.getAnnotations(REPO, JOB)).toEqual([NOT_ACQUIRED]);
});

test('a job re-run drops its annotations, read anew once it finishes again', async () => {
    const world = worldWithRun();
    const repository = world.repository(REPO);
    repository.jobs.set(RUN, [annotated(JOB, FINISHED)]);
    const annotations = new Map([['CR_70', [NOT_ACQUIRED]]]);
    const { session, store } = setup(world, { answer: request => answerAnnotations(request, annotations) });
    await read({ session, store });
    expect(store.getAnnotations(REPO, JOB)).toEqual([NOT_ACQUIRED]);

    store.rerun({ nameWithOwner: REPO, run: readRun(store) });
    expect(store.getAnnotations(REPO, JOB)).toEqual([NOT_ACQUIRED]);
    await session.clock.advance(0);
    expect(store.getAnnotations(REPO, JOB)).toEqual([]);
    // GitHub's reads still show the job as it finished before: nothing is asked for it.
    expect(annotationRequests(session.github.requests)).toHaveLength(1);

    annotations.set('CR_70', [DEPRECATED]);
    repository.jobs.set(RUN, [{ ...annotated(JOB, AGAIN), conclusion: 'success' }]);
    store.refresh(REPO, RUN);
    await session.clock.advance(0);
    expect(store.getAnnotations(REPO, JOB)).toEqual([DEPRECATED]);
});

/** Reads run 7 and its jobs, so a re-run has something to re-run. */
async function read({ session, store }: ReturnType<typeof setup>) {
    store.getRun(REPO, RUN);
    store.getJobs(REPO, RUN);
    await session.clock.advance(0);
}

function readRun(store: WorkflowRunStore) {
    const { run } = store.getRun(REPO, RUN);
    expect(run).not.toBeNull();
    return run!;
}

/** The node ids each read of annotations asked for. */
function annotationRequests(requests: readonly TestGraphQLRequest[]) {
    return requests
        .filter(({ operation }) => operation === 'CheckRunAnnotations')
        .map(({ variables }) => variables.ids);
}

/** GitHub's answer to a read of annotations, from each check run's annotations by node id; none for one missing. */
function answerAnnotations(
    request: TestGraphQLRequest,
    annotations: ReadonlyMap<string, readonly WorkflowJobAnnotation[]>,
): TestGraphQLAnswer | undefined {
    if (request.operation !== 'CheckRunAnnotations' || !Array.isArray(request.variables.ids)) {
        return undefined;
    }

    const data: CheckRunAnnotationsQuery = {
        nodes: request.variables.ids.map((id: unknown) => ({
            id: String(id),
            annotations: {
                nodes: (annotations.get(String(id)) ?? []).map(({ level, title, message }) => ({
                    annotationLevel: level === 'failure' ? 'FAILURE' : 'WARNING',
                    title,
                    message,
                })),
            },
        })),
    };
    return { data };
}

function rerunRequests(requests: readonly TestGraphQLRequest[]) {
    return requests.filter(({ operation }) => operation.endsWith('/rerun-failed-jobs'));
}

/** How the fake GitHub answers besides the world's Actions. */
interface SetupOptions {
    /** Answers every re-run, cancel and workflow turned off or on; 201 without. */
    readonly actionAnswer?: () => TestRestAnswer;
    /** Answers GraphQL; every operation fails without. */
    readonly answer?: (request: TestGraphQLRequest) => TestGraphQLAnswer | undefined;
}

function setup(world: ActionsWorld, options: SetupOptions = {}) {
    const { actionAnswer = () => ({ status: 201, body: {} }), answer = () => undefined } = options;
    const session = createTestSession({
        login: uniqueLogin(),
        answer,
        answerRest: request => (isAction(request.operation) ? actionAnswer() : world.answerRest(request)),
    });
    setIndexedDbPersistence(session.container);
    return { session, store: session.container.resolve(WorkflowRunStore) };
}

/** A world where `acme/web` has run 7 with job 70, whose log is {@link LOG}. */
function worldWithRun() {
    const world = createActionsWorld();
    const repository = world.repository(REPO);
    repository.workflows.push({ id: 1, name: 'Deploy', state: 'active' });
    repository.runs.push({
        id: RUN,
        workflowId: 1,
        headBranch: 'main',
        event: 'push',
        status: 'completed',
        conclusion: 'failure',
        createdAt: '2026-11-02T19:00:00Z',
    });
    repository.jobs.set(RUN, [job(JOB)]);
    repository.logs.set(JOB, LOG);
    return world;
}

function job(id: number) {
    return { id, name: `Job ${id}`, status: 'completed', conclusion: 'failure', steps: [] };
}

/** A failed job with its check run, `CR_<id>`, finished at `completedAt`. */
function annotated(id: number, completedAt: string) {
    return { ...job(id), node_id: `CR_${id}`, completed_at: completedAt };
}

/** What the sync keeps of `acme/web`, with run 7 under a workflow of another name than its own answer's. */
function storedRun() {
    return {
        nameWithOwner: REPO,
        defaultBranch: 'main',
        repositoryEtag: null,
        runsEtag: null,
        workflowsEtag: null,
        tagsEtag: null,
        tags: [],
        unavailable: null,
        workflows: [
            {
                workflow: {
                    id: 1,
                    name: 'Stored name',
                    path: '.github/workflows/deploy.yml',
                    state: 'active',
                    htmlUrl: 'https://github.com/acme/web/actions/workflows/1',
                },
                etags: {},
                runs: [
                    {
                        id: RUN,
                        workflowId: 1,
                        runNumber: 1,
                        headBranch: 'main',
                        event: 'push',
                        status: 'completed',
                        conclusion: 'failure',
                        createdAt: '2026-11-02T19:00:00Z',
                        htmlUrl: 'https://github.com/acme/web/actions/runs/7',
                        headSha: 'abc',
                        displayTitle: 'Run 7',
                        updatedAt: '2026-11-02T19:00:00Z',
                        actor: null,
                        runAttempt: 1,
                    },
                ],
            },
        ],
    };
}

function isAction(operation: string) {
    return /\/(rerun-failed-jobs|rerun|cancel|enable|disable)$/u.test(operation);
}

function actionRequests(requests: readonly TestGraphQLRequest[]) {
    return requests.map(({ operation }) => operation).filter(isAction);
}

function runRequests(requests: readonly TestGraphQLRequest[]) {
    return requests.map(({ operation }) => operation).filter(operation => /\/actions\/runs\/\d+$/.test(operation));
}

function jobRequests(requests: readonly TestGraphQLRequest[]) {
    return requests.filter(({ operation }) => operation.endsWith('/jobs'));
}

function logRequests(requests: readonly TestGraphQLRequest[]) {
    return requests.map(({ operation }) => operation).filter(operation => operation.endsWith('/logs'));
}

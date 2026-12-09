import type { PullRequestCheckFieldsFragment } from '@githq/github/generated.gen.js';

type CheckRun = Extract<PullRequestCheckFieldsFragment, { __typename: 'CheckRun' }>;

/**
 * A commit's checks as GitHub shows them: each check run only from the latest suite of its workflow and event (or of its
 * app, outside Actions). The rollup also holds the older ones — a workflow run again on the same commit, as on
 * `ready_for_review` after `synchronize`, leaves its first run there — so each check would show twice. Commit statuses
 * are already one per context. Order is kept; nodes GitHub gave as `null` are left out.
 *
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function latestChecks<T extends PullRequestCheckFieldsFragment>(nodes: readonly (T | null)[]): T[] {
    const latest = new Map<string, CheckRun>();
    for (const node of nodes) {
        if (node?.__typename !== 'CheckRun') {
            continue;
        }

        const key = getCheckRunKey(node);
        const shown = latest.get(key);
        if (!shown || node.checkSuite.createdAt > shown.checkSuite.createdAt) {
            latest.set(key, node);
        }
    }

    const checks: T[] = [];
    for (const node of nodes) {
        if (!node) {
            continue;
        }

        if (node.__typename !== 'CheckRun' || latest.get(getCheckRunKey(node)) === node) {
            checks.push(node);
        }
    }

    return checks;
}

/** What makes two check runs runs of one check: the same job of the same workflow on the same event, or the same app's. */
function getCheckRunKey(run: CheckRun): string {
    const suite = run.checkSuite;
    const source = suite.workflowRun
        ? `workflow:${suite.workflowRun.workflow.id}:${suite.workflowRun.event}`
        : `app:${suite.app?.slug ?? ''}`;
    return `${source}:${run.name}`;
}

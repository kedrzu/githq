import type { CheckRunIdentityFieldsFragment } from '@githq/github/generated.gen.js';

/** A check run as the rollup gives it, with what tells its runs apart. */
export interface CheckRunContext extends CheckRunIdentityFieldsFragment {
    readonly __typename: 'CheckRun';
}

/** A rollup's context: a check run, or a commit status, which is already one per context. */
export type CheckContext = CheckRunContext | { readonly __typename: 'StatusContext' };

/**
 * A commit's checks as GitHub shows them: each check run only from the latest suite of its workflow and event (or of its
 * app, outside Actions). The rollup also holds the older ones — a workflow run again on the same commit, as on
 * `ready_for_review` after `synchronize`, leaves its first run there — so each check would show twice. Commit statuses
 * are already one per context. Order is kept; nodes GitHub gave as `null` are left out.
 *
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function latestChecks<T extends CheckContext>(nodes: readonly (T | null)[]): T[] {
    const latest = new Map<string, CheckRunContext>();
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
function getCheckRunKey(run: CheckRunContext): string {
    const suite = run.checkSuite;
    const source = suite.workflowRun
        ? `workflow:${suite.workflowRun.workflow.id}:${suite.workflowRun.event}`
        : `app:${suite.app?.slug ?? ''}`;
    return `${source}:${run.name}`;
}

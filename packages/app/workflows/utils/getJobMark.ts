import type { GitHubWorkflowJob } from '@githq/github/rest/listRunJobs.js';

import { getRunVerdict } from './getRunVerdict.js';

/** How a job or a step stands: by its status while it has not finished, by its conclusion after. */
export type WorkflowJobMark = 'failed' | 'running' | 'waiting' | 'skipped' | 'passed' | 'none';

/** What a job's or a step's mark is read from; a step has no steps of its own. */
export type WorkflowJobMarkSource = Pick<GitHubWorkflowJob, 'status' | 'conclusion'> &
    Partial<Pick<GitHubWorkflowJob, 'steps'>>;

/**
 * How a job or a step stands. With its run's conclusion, a job cancelled with no steps in a run that failed failed too:
 * GitHub never started it (no runner acquired, say), and the run's failure is its doing, so "Re-run failed jobs" takes it
 * (GitHub's re-runs cancelled jobs as well). Cancelled in a run that was cancelled itself, it stays `none`.
 *
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function getJobMark(job: WorkflowJobMarkSource, runConclusion?: string | null): WorkflowJobMark {
    if (job.status !== 'completed') {
        return job.status === 'in_progress' ? 'running' : 'waiting';
    }

    switch (job.conclusion) {
        case 'skipped':
            return 'skipped';
        case 'cancelled':
            return runConclusion === 'failure' && job.steps?.length === 0 ? 'failed' : 'none';
        default:
            return getRunVerdict(job) ?? 'none';
    }
}

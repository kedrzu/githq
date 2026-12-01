import { expect, test } from '../fixtures.js';
import { ItemViewHarness } from '../harnesses/ItemView.harness.js';
import { openTrackedWork } from '../tracking/openTrackedWork.js';
import { createSampleTrackedWork, SAMPLE_REPOSITORY } from '../tracking/sampleTrackedWork.js';

test('W64: a pull request’s failing Actions check re-runs its job from its row', async ({ page, github }) => {
    const { world, fixPullRequest } = createSampleTrackedWork();
    world.workflow({ repository: SAMPLE_REPOSITORY, name: 'Deploy', runs: [] });
    const runId = world.workflowRun(SAMPLE_REPOSITORY, 'Deploy', { conclusion: 'failure', minutesAgo: 30 });
    const [jobId] = world.runJobs(SAMPLE_REPOSITORY, runId, [{ name: 'build', conclusion: 'failure', steps: [] }]);
    world.failActionsChecks(fixPullRequest, [runId]);
    await openTrackedWork(page, github, world);
    await page.goto(`/${SAMPLE_REPOSITORY}/pull/4`);
    const item = new ItemViewHarness(page);
    const check = item.check(`ci / run ${runId}`);

    await check.hover();
    await check.getByRole('button', { name: 'Re-run job' }).click();

    const rerun = `/repos/${SAMPLE_REPOSITORY}/actions/jobs/${jobId}/rerun`;
    await expect
        .poll(() => github.restCalls.filter(call => call.method === 'POST' && call.url.pathname === rerun).length)
        .toBe(1);
    expect(
        github.restCalls.filter(call => call.method === 'POST' && call.url.pathname.includes('/actions/')),
    ).toHaveLength(1);
});

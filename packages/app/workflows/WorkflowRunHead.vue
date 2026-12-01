<!-- What a run is, at the top of its left column (actions `Workflow / Run head`, W66): its title — the pull request's, when the run is from a pull request githq holds, else what GitHub titles it with (the commit's or the pull request's) —, its workflow and number, then its state as a pill in its mark's colour (Failed, Succeeded, Running, Queued, Cancelled …) with how long it took and when ("took 4m 40s · 6m ago"), or how long it has been going ("for 1m 04s"). All from the local copy at once; placeholders only while nothing at all is known of the run. -->
<script lang="ts" setup>
import type { GitHubWorkflowRunDetail } from '@githq/github/rest/getWorkflowRun.js';
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { CircleCheck, CircleSlash, CircleX, Loader } from 'lucide-vue-next';
import { computed } from 'vue';

import Skeleton from '@/components/Skeleton.vue';
import SkeletonBar from '@/components/SkeletonBar.vue';
import StatePill from '@/components/StatePill.vue';
import type { StatePillToneOrRunning } from '@/components/StatePill.vue';
import { formatDuration } from '@/utils/formatDuration.js';

import { useDescribeRunWhen } from './useDescribeRunWhen.js';
import { describeWorkflowRun } from './utils/describeWorkflowRun.js';
import type { WorkflowRunMark } from './utils/describeWorkflowRun.js';
import * as l from './WorkflowRunHead.loc.js';

const props = defineProps<{
  /** `null` while nothing is known of it. */
  run: GitHubWorkflowRunDetail | null;
  /** The title of the pull request the run is from, when githq holds it; `null` otherwise. */
  pullRequestTitle: string | null;
  /** Epoch ms the ages are counted to. */
  now: number;
}>();

const MARKS = {
  failed: { icon: CircleX, tone: 'closed' },
  passed: { icon: CircleCheck, tone: 'open' },
  running: { icon: Loader, tone: 'running' },
  none: { icon: CircleSlash, tone: 'draft' },
} as const satisfies Record<WorkflowRunMark, { icon: unknown; tone: StatePillToneOrRunning }>;

const t = useTranslate();
const describeRunWhen = useDescribeRunWhen();

const description = computed(() => (props.run ? describeWorkflowRun(props.run, props.now) : null));
const state = computed(() => {
  const value = description.value;
  if (!value) {
    return '';
  }

  switch (value.mark) {
    case 'failed':
      return t(l.failed);
    case 'passed':
      return t(l.passed);
    case 'running':
      // Queued or waiting says so; once it runs, Running, whether GitHub says since when or not.
      return props.run?.status === 'in_progress' || value.tail?.kind !== 'status' ? t(l.running) : value.tail.status;
    case 'none':
      return value.tail?.kind === 'conclusion' ? value.tail.conclusion : '';
    default:
      return assertNever(value.mark);
  }
});
const when = computed(() => {
  const { run, now } = props;
  const tail = description.value?.tail;
  if (!run) {
    return '';
  }

  // A re-run keeps the run's creation time: how long it goes counts from when this attempt started (`runStartedAt`).
  if (tail?.kind === 'running') {
    return t(l.going, { duration: formatDuration(tail.ms) });
  }

  const created = describeRunWhen(run.createdAt, now);
  return tail?.kind === 'duration' ? t(l.took, { duration: formatDuration(tail.ms), when: created }) : created;
});
</script>

<template>
  <header
    :class="css.workflowRunHead"
    tid="workflow-run-head"
  >
    <template v-if="run && description">
      <h1 :class="css.workflowRunHead_title">{{ pullRequestTitle ?? run.displayTitle }}</h1>
      <p :class="css.workflowRunHead_workflow">
        <span v-if="run.workflowName !== null">{{ run.workflowName }}</span>
        <span :class="css.workflowRunHead_number">{{ t(l.number, { number: run.runNumber }) }}</span>
      </p>
      <p :class="css.workflowRunHead_state">
        <StatePill
          :class="css.workflowRunHead_pill"
          :icon="MARKS[description.mark].icon"
          :tone="MARKS[description.mark].tone"
          :data-mark="description.mark"
          >{{ state }}</StatePill
        >
        <span :class="css.workflowRunHead_when">{{ when }}</span>
      </p>
    </template>
    <Skeleton
      v-else
      :class="css.workflowRunHead_placeholder"
    >
      <SkeletonBar
        :width="280"
        tone="weak"
      />
      <SkeletonBar
        :width="80"
        tone="weak"
      />
    </Skeleton>
  </header>
</template>

<style lang="scss" module="css">
.workflowRunHead {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: $spacing-8;
  padding: $spacing-16 $spacing-16 $spacing-14;
}

.workflowRunHead_title {
  margin: 0;
  font-size: $font-size-head-title;
  font-weight: $font-weight-semibold;
  line-height: 1.35;
  color: $color-fg;
  overflow-wrap: anywhere;
}

.workflowRunHead_workflow {
  display: flex;
  gap: $spacing-6;
  align-items: baseline;
  margin: 0;
  font-size: $font-size-sm;
  color: $color-fg-2;
}

.workflowRunHead_number {
  font-family: $font-family-mono;
  font-size: $font-size-xs;
  color: $color-fg-dim;
}

.workflowRunHead_state {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-8;
  align-items: center;
  padding-top: $spacing-2;
  margin: 0;
}

// A conclusion or a status as GitHub writes it ("cancelled", "queued"), capitalised as the other states are.
.workflowRunHead_pill {
  text-transform: capitalize;
}

// `fg-dim`, not the design's `fg-3`: text in `fg-3` misses AA contrast (`tokens.scss`).
.workflowRunHead_when {
  font-size: $font-size-xs;
  color: $color-fg-dim;
}

.workflowRunHead_placeholder {
  display: flex;
  flex-direction: column;
  gap: $spacing-10;
}
</style>

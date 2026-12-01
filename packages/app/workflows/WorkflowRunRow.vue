<!-- One run of an opened workflow (actions W53, W54, W63): on its first line its mark — failed, passed, still going, one that says nothing —, its title and its number, muted, then, for a user who may change the repository's runs, its action as a small icon button whose tooltip and name are the command's title — "Re-run failed jobs" for a run that failed, "Re-run all jobs" for one that finished otherwise, "Cancel run" while it goes —, shown while the row is hovered, selected or holds the focus, without making the row taller; on the second, its result in words, in the mark's colour — "Failed after 3m 12s · 14m ago", "Running for 1m 04s · 1m ago", "Passed in 4m 02s · 4h ago", "Cancelled · Yesterday", "Queued" —, then the ref it ran on as a chip (a branch's or a tag's icon, mono; on the selected row on a violet tint that keeps its text readable), what started it as an icon and a short word (push, PR, manual, schedule…) and who, their picture and login — the login left out when the list is narrow. Everything follows what it belongs to: nothing is pinned to the row's end. The title and number are the row's button, named by them and described by the second line: it reaches the row by Tab, its hit area stretches over the row, and the action, the next Tab stop, sits above it, so pressing the action never opens the run. -->
<script lang="ts" setup>
import type { GitHubWorkflowRun } from '@githq/github/rest/readWorkflowRuns.js';
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import type { LucideIcon } from 'lucide-vue-next';
import {
  CalendarClock,
  CircleCheck,
  CircleDashed,
  CircleSlash,
  CircleX,
  GitCommitHorizontal,
  GitPullRequest,
  LoaderCircle,
  Play,
  Zap,
} from 'lucide-vue-next';
import { computed, useId } from 'vue';

import * as definitions from '@/commands/definitions/index.js';
import Avatar from '@/components/Avatar.vue';
import IconButton from '@/components/IconButton.vue';
import { formatDuration } from '@/utils/formatDuration.js';

import { useDescribeRunWhen } from './useDescribeRunWhen.js';
import { describeWorkflowRun } from './utils/describeWorkflowRun.js';
import { isPullRequestRun } from './utils/isPullRequestRun.js';
import WorkflowRefLabel from './WorkflowRefLabel.vue';
import * as l from './WorkflowRunRow.loc.js';
import type { WorkflowRowRef } from './WorkflowTypes.js';

const props = withDefaults(
  defineProps<{
    run: GitHubWorkflowRun;
    /** The ref it ran on; `null` when GitHub names none. */
    gitRef: WorkflowRowRef | null;
    /** Epoch ms the ages are counted to. */
    now: number;
    selected?: boolean;
    /** The user may re-run and cancel the repository's runs (`getRepositoryDispatchBlock`): the row offers its action. */
    canChangeRuns?: boolean;
  }>(),
  { selected: false, canChangeRuns: false },
);

const emit = defineEmits<{
  /** The row was clicked: the caller opens the run. */
  open: [];
  /** "Re-run failed jobs", on a run that failed. */
  rerun: [];
  /** "Re-run all jobs", on a run that finished otherwise. */
  rerunAll: [];
  /** "Cancel run", on a run that goes. */
  cancel: [];
}>();

/** How the row's mark and result are coloured. */
type RowTone = 'failed' | 'passed' | 'running' | 'waiting' | 'none';

const ICONS: Readonly<Record<RowTone, LucideIcon>> = {
  failed: CircleX,
  passed: CircleCheck,
  running: LoaderCircle,
  waiting: CircleDashed,
  none: CircleSlash,
};

const t = useTranslate();
const describeRunWhen = useDescribeRunWhen();
const id = useId();

const description = computed(() => describeWorkflowRun(props.run, props.now));
/** A run not finished is running once it is in progress, waiting before. */
const tone = computed((): RowTone => {
  const { mark } = description.value;
  return mark === 'running' && props.run.status !== 'in_progress' ? 'waiting' : mark;
});
/** What the row's button does, as the command it stands for; `null` for a user who may not change the runs. */
const action = computed(() => {
  if (!props.canChangeRuns) {
    return null;
  }

  if (props.run.status !== 'completed') {
    return { command: definitions.cancelRun, kind: 'cancel' } as const;
  }

  return description.value.mark === 'failed'
    ? ({ command: definitions.rerunFailedJobs, kind: 'rerun' } as const)
    : ({ command: definitions.rerunAllJobs, kind: 'rerunAll' } as const);
});
/** The result in words, and what follows it in dim: "Failed" "after 3m 12s". */
const result = computed((): { word: string; detail: string | null } => {
  const { mark, tail } = description.value;
  const duration = tail?.kind === 'duration' || tail?.kind === 'running' ? formatDuration(tail.ms) : null;
  switch (mark) {
    case 'failed':
      return { word: t(l.failed), detail: duration && t(l.after, { duration }) };
    case 'passed':
      return { word: t(l.passed), detail: duration && t(l.in, { duration }) };
    case 'running':
      return props.run.status === 'in_progress'
        ? { word: t(l.running), detail: duration && t(l.for, { duration }) }
        : { word: describeWaiting(), detail: null };
    case 'none':
      return { word: describeNone(), detail: null };
    default:
      return assertNever(mark);
  }
});
/** A run waiting to start says nothing of when: it is "Queued". */
const when = computed(() => (tone.value === 'waiting' ? null : describeRunWhen(props.run.createdAt, props.now)));
const event = computed((): { icon: LucideIcon; word: string } => {
  const { event: name } = props.run;
  if (isPullRequestRun(props.run)) {
    return { icon: GitPullRequest, word: t(l.eventPullRequest) };
  }

  switch (name) {
    case 'push':
      return { icon: GitCommitHorizontal, word: t(l.eventPush) };
    case 'workflow_dispatch':
      return { icon: Play, word: t(l.eventManual) };
    case 'schedule':
      return { icon: CalendarClock, word: t(l.eventSchedule) };
    default:
      return { icon: Zap, word: name.replaceAll('_', ' ') };
  }
});

function act() {
  const kind = action.value?.kind;
  switch (kind) {
    case 'rerun':
      emit('rerun');
      break;
    case 'rerunAll':
      emit('rerunAll');
      break;
    case 'cancel':
      emit('cancel');
      break;
    case undefined:
      break;
    default:
      assertNever(kind);
  }
}

function describeWaiting() {
  switch (props.run.status) {
    case 'queued':
    case 'pending':
    case 'requested':
      return t(l.queued);
    case 'waiting':
      return t(l.waiting);
    default:
      return capitalize(props.run.status.replaceAll('_', ' '));
  }
}

function describeNone() {
  switch (props.run.conclusion) {
    case 'cancelled':
      return t(l.cancelled);
    case 'skipped':
      return t(l.skipped);
    default:
      return capitalize((props.run.conclusion ?? '').replaceAll('_', ' '));
  }
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
</script>

<template>
  <div
    :class="[css.workflowRunRow, selected && css.workflowRunRow_selected]"
    :data-tone="tone"
  >
    <span :class="css.workflowRunRow_line">
      <component
        :is="ICONS[tone]"
        :class="[css.workflowRunRow_mark, css[`workflowRunRow_tone_${tone}`]]"
        aria-hidden="true"
      />
      <button
        type="button"
        :class="css.workflowRunRow_open"
        :aria-current="selected ? 'true' : undefined"
        :aria-describedby="`${id}-meta`"
        @click="emit('open')"
      >
        <span :class="css.workflowRunRow_title">{{ run.displayTitle }}</span>
        <span :class="css.workflowRunRow_number">#{{ run.runNumber }}</span>
      </button>
      <IconButton
        v-if="action"
        :class="css.workflowRunRow_action"
        :icon="action.command.icon"
        :label="t(action.command.title)"
        size="sm"
        @click="act"
      />
    </span>
    <span
      :id="`${id}-meta`"
      :class="[css.workflowRunRow_line, css.workflowRunRow_meta]"
    >
      <span :class="css.workflowRunRow_result">
        <span :class="[css.workflowRunRow_word, css[`workflowRunRow_word_${tone}`]]">{{ result.word }}</span>
        <span
          v-if="result.detail"
          :class="css.workflowRunRow_dim"
          >{{ result.detail }}</span
        >
        <template v-if="when">
          <span
            :class="css.workflowRunRow_dot"
            aria-hidden="true"
            >·</span
          >
          <span :class="css.workflowRunRow_dim">{{ when }}</span>
        </template>
      </span>
      <span
        v-if="gitRef"
        :class="css.workflowRunRow_ref"
      >
        <WorkflowRefLabel
          :name="gitRef.name"
          :kind="gitRef.kind"
          compact
        />
      </span>
      <span :class="css.workflowRunRow_event">
        <component
          :is="event.icon"
          :class="css.workflowRunRow_eventIcon"
          aria-hidden="true"
        />
        {{ event.word }}
      </span>
      <span
        v-if="run.actor"
        :class="css.workflowRunRow_actor"
      >
        <Avatar
          :name="run.actor.login"
          :src="run.actor.avatarUrl"
          size="xs"
        />
        <span :class="css.workflowRunRow_login">{{ run.actor.login }}</span>
      </span>
    </span>
  </div>
</template>

<style lang="scss" module="css">
.workflowRunRow {
  display: flex;
  flex-direction: column;
  gap: $spacing-4;
  width: 100%;
  padding: $spacing-8 $spacing-16 $spacing-8 $spacing-16;
  cursor: default;

  @include row-surface($color-bg-3);

  // The keyboard's ring goes round the row's surface, as on a line that is its own button.
  &:has(.workflowRunRow_open:focus-visible)::after {
    outline: 2px solid $color-focus;
  }
}

.workflowRunRow_selected {
  @include row-selected;
}

// The row's button: its hit area stretches over the whole row, under the action.
.workflowRunRow_open {
  display: flex;
  gap: $spacing-8;
  align-items: center;
  min-width: 0;
  padding: 0;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: default;
  background: none;
  border: none;

  &::after {
    position: absolute;
    inset: 0;
    content: '';
  }

  &:focus-visible {
    outline: none;
  }
}

// Seen while the row is hovered, selected or holds the focus; its 24 px never make the line taller (W63).
.workflowRunRow_action {
  position: relative;
  z-index: 1;
  flex: none;
  margin-block: -$spacing-4;
  opacity: 0;

  .workflowRunRow:hover &,
  .workflowRunRow:focus-within &,
  .workflowRunRow_selected & {
    opacity: 1;
  }
}

.workflowRunRow_line {
  display: flex;
  gap: $spacing-8;
  align-items: center;
  min-width: 0;
}

.workflowRunRow_meta {
  gap: $spacing-12;
  padding-left: calc(#{$workflow-icon-size} + #{$spacing-8});
  font-size: $font-size-xs;
}

.workflowRunRow_mark {
  flex: none;
  width: $workflow-icon-size;
  height: $workflow-icon-size;
}

.workflowRunRow_tone_failed {
  color: $color-red;
}

.workflowRunRow_tone_passed {
  color: $color-green;
}

.workflowRunRow_tone_running {
  color: $color-amber;
}

.workflowRunRow_tone_waiting,
.workflowRunRow_tone_none {
  color: $color-fg-3;
}

.workflowRunRow_title {
  min-width: 0;
  overflow: hidden;
  font-size: $font-size-sm;
  color: $color-fg;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.workflowRunRow_number {
  flex: none;
  font-family: $font-family-mono;
  font-size: $font-size-2xs;
  color: $color-fg-dim;
}

.workflowRunRow_result {
  display: inline-flex;
  flex: none;
  gap: $spacing-5;
  align-items: baseline;
  white-space: nowrap;
}

.workflowRunRow_word {
  font-weight: $font-weight-medium;
  color: $color-fg-2;
}

.workflowRunRow_word_failed {
  color: $color-red;
}

.workflowRunRow_word_running {
  color: $color-amber;
}

.workflowRunRow_dim,
.workflowRunRow_dot {
  color: $color-fg-dim;
}

.workflowRunRow_ref {
  display: inline-flex;
  flex: 0 1 auto;
  min-width: 0;
  max-width: 260px;
  padding: $spacing-2 $spacing-6;
  background: $color-bg-3;
  border-radius: $radius-sm;

  // On the selected row's tinted surface: a violet tint, its text kept at least 4.5:1 (W53).
  .workflowRunRow_selected & {
    background: rgba($color-accent, 0.15);
  }
}

.workflowRunRow_event,
.workflowRunRow_actor {
  display: inline-flex;
  flex: none;
  gap: $spacing-5;
  align-items: center;
  color: $color-fg-2;
  white-space: nowrap;
}

.workflowRunRow_eventIcon {
  width: 12px;
  height: 12px;
  color: $color-fg-3;
}

// A narrow list (W54) shows who started the run by their picture alone.
@container (width < 560px) {
  .workflowRunRow_login {
    display: none;
  }
}
</style>

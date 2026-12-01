<!-- What a run ran and why, one fact per line under its head (actions `Workflow / Run facts`, W66, W67): each a muted label with its value right after it, no aligned column — Workflow (its name, a link to its page when known, then its file muted), Event, Branch (the ref's chip; a pull request's head → base), Pull request (only when GitHub links one: `#N` and, when githq holds it, its title wrapping under itself; a link to it in githq), Commit (its short sha, a link to its page in githq), Started by, and Attempt past the first. All from the run as known, no request of its own. -->
<script lang="ts" setup>
import type { GitHubWorkflowRunDetail } from '@githq/github/rest/getWorkflowRun.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import {
  ArrowRight,
  Clock,
  GitCommitHorizontal,
  GitCommitVertical,
  GitPullRequest,
  Play,
  RotateCcw,
  Workflow,
} from 'lucide-vue-next';
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import { CommitRoutes } from '@/commits/commitRoutes.js';
import Avatar from '@/components/Avatar.vue';
import { getItemPagePath } from '@/item/itemRoutes.js';
import { parseRepositoryName } from '@/utils/parseRepositoryName.js';

import * as l from './WorkflowRunFacts.loc.js';
import WorkflowRefChip from './WorkflowRefChip.vue';
import type { WorkflowRowRef } from './WorkflowTypes.js';

const props = defineProps<{
  /** `owner/name`. */
  nameWithOwner: string;
  run: GitHubWorkflowRunDetail;
  /** The ref it ran on; `null` when GitHub names none. */
  gitRef: WorkflowRowRef | null;
  /** Where the run's workflow file is; `null` when not known. */
  workflowPath: string | null;
  /** The route path of the run's workflow's page; `null` while the workflow isn't known. */
  workflowPage: string | null;
  /** The title of the pull request the run is from, when githq holds it; `null` otherwise. */
  pullRequestTitle: string | null;
}>();

const SHORT_SHA = 7;

const t = useTranslate();

const repository = computed(() => parseRepositoryName(props.nameWithOwner));
const workflowFile = computed(() => props.workflowPath?.split('/').at(-1) ?? null);
const eventIcon = computed(() => {
  switch (props.run.event) {
    case 'pull_request':
    case 'pull_request_target':
    case 'pull_request_review':
      return GitPullRequest;
    case 'schedule':
      return Clock;
    case 'workflow_dispatch':
      return Play;
    default:
      return GitCommitHorizontal;
  }
});
const pullRequest = computed(() => {
  const [first] = props.run.pullRequests;
  return first
    ? { ...first, path: getItemPagePath({ ...repository.value, number: first.number }, 'pullRequest') }
    : null;
});
const commitPage = computed(() => CommitRoutes.getPagePath({ ...repository.value, oid: props.run.headSha }));
</script>

<template>
  <dl
    :class="css.workflowRunFacts"
    tid="workflow-run-facts"
  >
    <div
      v-if="run.workflowName !== null || workflowFile !== null"
      :class="css.workflowRunFacts_fact"
    >
      <dt :class="css.workflowRunFacts_label">{{ t(l.workflow) }}</dt>
      <dd :class="css.workflowRunFacts_value">
        <span :class="css.workflowRunFacts_main">
          <Workflow
            :class="css.workflowRunFacts_icon"
            aria-hidden="true"
          />
          <template v-if="run.workflowName !== null">
            <RouterLink
              v-if="workflowPage"
              :to="workflowPage"
              :class="[css.workflowRunFacts_text, css.workflowRunFacts_link]"
              >{{ run.workflowName }}</RouterLink
            >
            <span
              v-else
              :class="css.workflowRunFacts_text"
              >{{ run.workflowName }}</span
            >
          </template>
        </span>
        <span
          v-if="workflowFile !== null"
          :class="css.workflowRunFacts_detail"
          >{{ workflowFile }}</span
        >
      </dd>
    </div>
    <div :class="css.workflowRunFacts_fact">
      <dt :class="css.workflowRunFacts_label">{{ t(l.event) }}</dt>
      <dd :class="css.workflowRunFacts_value">
        <span :class="css.workflowRunFacts_main">
          <component
            :is="eventIcon"
            :class="css.workflowRunFacts_icon"
            aria-hidden="true"
          />
          <span :class="[css.workflowRunFacts_text, css.workflowRunFacts_mono]">{{ run.event }}</span>
        </span>
      </dd>
    </div>
    <div
      v-if="pullRequest || gitRef"
      :class="css.workflowRunFacts_fact"
    >
      <dt :class="css.workflowRunFacts_label">
        {{ !pullRequest && gitRef?.kind === 'tag' ? t(l.tag) : t(l.branch) }}
      </dt>
      <dd :class="css.workflowRunFacts_value">
        <span
          v-if="pullRequest"
          :class="css.workflowRunFacts_refs"
        >
          <WorkflowRefChip
            :name="pullRequest.headRef"
            kind="branch"
          />
          <ArrowRight
            :class="css.workflowRunFacts_icon"
            aria-hidden="true"
          />
          <span :class="css.workflowRunFacts_hidden">{{ t(l.into) }}</span>
          <WorkflowRefChip
            :name="pullRequest.baseRef"
            kind="branch"
          />
        </span>
        <WorkflowRefChip
          v-else-if="gitRef"
          :name="gitRef.name"
          :kind="gitRef.kind"
        />
      </dd>
    </div>
    <div
      v-if="pullRequest"
      :class="css.workflowRunFacts_fact"
    >
      <dt :class="css.workflowRunFacts_label">{{ t(l.pullRequest) }}</dt>
      <dd :class="css.workflowRunFacts_value">
        <RouterLink
          :to="pullRequest.path"
          :class="[css.workflowRunFacts_pullRequest, css.workflowRunFacts_link]"
          tid="workflow-run-pull-request"
        >
          <span :class="css.workflowRunFacts_main">
            <GitPullRequest
              :class="[css.workflowRunFacts_icon, css.workflowRunFacts_icon_pullRequest]"
              aria-hidden="true"
            />
            <span :class="[css.workflowRunFacts_text, css.workflowRunFacts_mono]">{{
              t(l.number, { number: pullRequest.number })
            }}</span>
          </span>
          <span
            v-if="pullRequestTitle !== null"
            :class="css.workflowRunFacts_title"
            >{{ pullRequestTitle }}</span
          >
        </RouterLink>
      </dd>
    </div>
    <div :class="css.workflowRunFacts_fact">
      <dt :class="css.workflowRunFacts_label">{{ t(l.commit) }}</dt>
      <dd :class="css.workflowRunFacts_value">
        <span :class="css.workflowRunFacts_main">
          <GitCommitVertical
            :class="css.workflowRunFacts_icon"
            aria-hidden="true"
          />
          <RouterLink
            :to="commitPage"
            :class="[css.workflowRunFacts_text, css.workflowRunFacts_mono, css.workflowRunFacts_link]"
            >{{ run.headSha.slice(0, SHORT_SHA) }}</RouterLink
          >
        </span>
      </dd>
    </div>
    <div
      v-if="run.actor"
      :class="css.workflowRunFacts_fact"
    >
      <dt :class="css.workflowRunFacts_label">{{ t(l.startedBy) }}</dt>
      <dd :class="css.workflowRunFacts_value">
        <span :class="css.workflowRunFacts_main">
          <Avatar
            :name="run.actor.login"
            :src="run.actor.avatarUrl"
            size="xs"
            decorative
          />
          <span :class="css.workflowRunFacts_text">{{ run.actor.login }}</span>
        </span>
      </dd>
    </div>
    <div
      v-if="run.runAttempt > 1"
      :class="css.workflowRunFacts_fact"
    >
      <dt :class="css.workflowRunFacts_label">{{ t(l.attempt) }}</dt>
      <dd :class="css.workflowRunFacts_value">
        <span :class="css.workflowRunFacts_main">
          <RotateCcw
            :class="css.workflowRunFacts_icon"
            aria-hidden="true"
          />
          <span :class="css.workflowRunFacts_text">{{ run.runAttempt }}</span>
        </span>
      </dd>
    </div>
  </dl>
</template>

<style lang="scss" module="css">
.workflowRunFacts {
  display: flex;
  flex: none;
  flex-direction: column;
  padding: 0 $spacing-16 $spacing-14;
  margin: 0;
  font-size: $font-size-sm;
  line-height: 1.4;
}

// The label, then its value right after it: no column the values line up in.
.workflowRunFacts_fact {
  display: flex;
  gap: $spacing-6;
  align-items: flex-start;
  padding: $spacing-4 0;
}

// `fg-dim`, not the design's `fg-3`: text in `fg-3` misses AA contrast (`tokens.scss`).
.workflowRunFacts_label {
  flex: none;
  color: $color-fg-dim;
}

.workflowRunFacts_value {
  display: flex;
  flex: 1;
  gap: $spacing-6;
  align-items: flex-start;
  min-width: 0;
  margin: 0;
}

.workflowRunFacts_main {
  display: inline-flex;
  flex: none;
  gap: $spacing-5;
  align-items: center;
  height: 18px;
}

.workflowRunFacts_icon {
  flex: none;
  width: 12px;
  height: 12px;
  color: $color-fg-3;
}

.workflowRunFacts_icon_pullRequest {
  color: $color-green;
}

.workflowRunFacts_text {
  color: $color-fg;
}

.workflowRunFacts_mono {
  font-family: $font-family-mono;
  font-size: $font-size-xs;
}

.workflowRunFacts_link {
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    @include focus-outline(2px);
    border-radius: $radius-sm;
  }
}

.workflowRunFacts_detail {
  min-width: 0;
  color: $color-fg-dim;
  overflow-wrap: anywhere;
}

.workflowRunFacts_refs {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-5;
  align-items: center;
  min-width: 0;
}

// The number, then the title wrapping under itself.
.workflowRunFacts_pullRequest {
  display: flex;
  flex: 1;
  gap: $spacing-6;
  align-items: flex-start;
  min-width: 0;
  color: $color-fg;
}

.workflowRunFacts_title {
  min-width: 0;
  overflow-wrap: anywhere;
}

.workflowRunFacts_hidden {
  @include visually-hidden;
}
</style>

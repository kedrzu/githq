<!-- The one list of checks, of a pull request's head commit or of a commit (W64, CH85, CH87; `Checks / List`): failing ones first — a required one tagged "Required" — then those still running, then each that passed, every one its own row (`CheckRow`): a link to its run in the app, or out of it marked ↗, and on a failing Actions job, for a user who may change the repository's runs, "Re-run job" at its far right end. Skipped ones fold under one row that is wholly a button — a chevron, "3 skipped", their names muted and clipped — which opens and closes them, listed under it, indented. Those GitHub did not give are a link to it. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { ArrowUpRight, ChevronDown, ChevronRight } from 'lucide-vue-next';
import { computed, ref, useId } from 'vue';

import Button from '@/components/Button.vue';
import MotionList from '@/components/MotionList.vue';
import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import type { ItemCheck } from '@/store/ItemDetailTypes.js';

import * as l from './CheckList.loc.js';
import CheckRow from './CheckRow.vue';
import { compareChecks } from './compareChecks.js';
import { useCheckTexts } from './useCheckTexts.js';

const props = defineProps<{
  checks: readonly ItemCheck[];
  /** How many there are in all; more than {@link checks} holds when GitHub cut the list. */
  checkCount: number;
  /** Where all of them are listed on GitHub. */
  moreUrl: string;
  /** Epoch ms a running check's time is counted to. */
  now: number;
  /**
   * The checks the base branch requires to pass, by id: a failing one is tagged. Only the merge options say it
   * (`PullRequestMergeOptions`); none until they are read.
   */
  requiredIds?: readonly string[] | null;
  /** The app has a page for the repository's runs: a check that is an Actions run or job links there, not to GitHub. */
  runsInApp?: boolean;
  /**
   * The user may re-run the repository's runs (`getRepositoryDispatchBlock`): a failing check that is an Actions job
   * offers "Re-run job".
   */
  canRerun?: boolean;
}>();

const emit = defineEmits<{
  /** "Re-run job" on a failing check's row: the caller re-runs its job (`ItemCheck.jobId`). */
  rerun: [check: ItemCheck];
}>();

const t = useTranslate();
const checkTexts = useCheckTexts();
const id = useId();
const nameList = new Intl.ListFormat(APP_LANGUAGE, { style: 'short', type: 'unit' });
const skippedOpen = ref(false);

const sorted = computed(() => props.checks.toSorted(compareChecks));
const listed = computed(() => sorted.value.filter(check => check.state !== 'skipped'));
const skipped = computed(() => sorted.value.filter(check => check.state === 'skipped'));
const more = computed(() => props.checkCount - props.checks.length);
</script>

<template>
  <div :class="css.checkList">
    <MotionList :class="css.checkList_list">
      <CheckRow
        v-for="check in listed"
        :key="check.id"
        :check="check"
        :now="now"
        :required="requiredIds?.includes(check.id)"
        :runs-in-app="runsInApp"
        :can-rerun="canRerun"
        @rerun="emit('rerun', check)"
      />
      <li
        v-if="skipped.length > 0"
        key="skipped"
      >
        <button
          type="button"
          :class="css.checkList_fold"
          :aria-expanded="skippedOpen"
          :aria-controls="skippedOpen ? `${id}-skipped` : undefined"
          @click="skippedOpen = !skippedOpen"
        >
          <component
            :is="skippedOpen ? ChevronDown : ChevronRight"
            :class="css.checkList_chevron"
            aria-hidden="true"
          />
          <span :class="css.checkList_count">{{ t(l.skippedCount, { count: skipped.length }) }}</span>
          <span
            v-if="!skippedOpen"
            :class="css.checkList_names"
            >{{ nameList.format(skipped.map(check => checkTexts.name(check))) }}</span
          >
        </button>
        <ul
          v-if="skippedOpen"
          :id="`${id}-skipped`"
          :class="[css.checkList_list, css.checkList_skipped]"
        >
          <CheckRow
            v-for="check in skipped"
            :key="check.id"
            :check="check"
            :now="now"
            :runs-in-app="runsInApp"
          />
        </ul>
      </li>
    </MotionList>
    <Button
      v-if="more > 0"
      :class="css.checkList_more"
      variant="link"
      size="sm"
      :icon="ArrowUpRight"
      :link="moreUrl"
      target="_blank"
      rel="noopener noreferrer"
    >
      {{ t(l.more, { count: more }) }}
    </Button>
  </div>
</template>

<style lang="scss" module="css">
.checkList {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.checkList_list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0;
  margin: 0;
  list-style: none;
}

// The skipped checks, under their fold, indented 20 px.
.checkList_skipped {
  padding: 2px 0 0 $spacing-20;
}

// One 26 px row, wholly the button.
.checkList_fold {
  @include focus-ring(-2px);

  display: flex;
  gap: $spacing-8;
  align-items: center;
  width: 100%;
  height: 26px;
  padding: 0 $spacing-8;
  font: inherit;
  font-size: $font-size-xs;
  color: inherit;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: $radius-md;

  &:hover {
    background: $color-bg-2;
  }
}

.checkList_chevron {
  flex: none;
  width: 13px;
  height: 13px;
  color: $color-fg-2;
}

.checkList_count {
  flex: none;
  font-size: $font-size-sm;
  color: $color-fg-2;
}

// Clear of the rows above by enough for its 24 px target.
.checkList_more {
  align-self: flex-start;
  margin-top: $spacing-4;
}

// The names give way.
.checkList_names {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: $color-fg-dim;
}
</style>

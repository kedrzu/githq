<!-- A run's actions in its left column, under its facts (actions `Workflow / Run actions`, W66, W59–W62), `md` `secondary` as `buttons.md` puts a place for actions: with failed jobs to re-run, "Re-run failed jobs" as a split button whose menu has "Re-run all jobs" too (W59); a finished run with none, "Re-run all jobs" alone (W61); a run that goes, "Cancel run" (W60); none for a user who can't change the repository's runs (W62). The same as the run's ⌘K commands, with their titles and icons and, as there, no key (D10); each goes with no question asked (W4k). -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { computed } from 'vue';

import * as definitions from '@/commands/definitions/index.js';
import Button from '@/components/Button.vue';
import MenuItem from '@/components/MenuItem.vue';
import SplitButton from '@/components/SplitButton.vue';

import * as l from './WorkflowRunActions.loc.js';

const props = defineProps<{
  /** "Re-run failed jobs" is offered (`canRerunFailedJobs`): the run has finished, and the user may change its runs. */
  canRerun: boolean;
  /** The user may re-run and cancel the repository's runs (`canChangeRuns`). */
  canChangeRuns: boolean;
  /** The run has finished: it can be re-run, not cancelled. */
  finished: boolean;
}>();

const emit = defineEmits<{
  /** "Re-run failed jobs". */
  rerun: [];
  /** "Re-run all jobs". */
  rerunAll: [];
  /** "Cancel run". */
  cancel: [];
}>();

const t = useTranslate();

const action = computed(() => {
  if (props.canRerun) {
    return 'rerun';
  }

  if (!props.canChangeRuns) {
    return null;
  }

  return props.finished ? 'rerunAll' : 'cancel';
});
</script>

<template>
  <div
    v-if="action"
    :class="css.workflowRunActions"
    role="group"
    :aria-label="t(l.actions)"
  >
    <SplitButton
      v-if="action === 'rerun'"
      variant="secondary"
      :icon="definitions.rerunFailedJobs.icon"
      :menu-label="t(l.moreWaysToRerun)"
      @click="emit('rerun')"
    >
      {{ t(definitions.rerunFailedJobs.title) }}
      <template #menu>
        <MenuItem
          :icon="definitions.rerunFailedJobs.icon"
          @select="emit('rerun')"
          >{{ t(definitions.rerunFailedJobs.title) }}</MenuItem
        >
        <MenuItem
          :icon="definitions.rerunAllJobs.icon"
          @select="emit('rerunAll')"
          >{{ t(definitions.rerunAllJobs.title) }}</MenuItem
        >
      </template>
    </SplitButton>
    <Button
      v-else-if="action === 'rerunAll'"
      variant="secondary"
      :icon="definitions.rerunAllJobs.icon"
      @click="emit('rerunAll')"
    >
      {{ t(definitions.rerunAllJobs.title) }}
    </Button>
    <Button
      v-else
      variant="secondary"
      :icon="definitions.cancelRun.icon"
      @click="emit('cancel')"
    >
      {{ t(definitions.cancelRun.title) }}
    </Button>
  </div>
</template>

<style lang="scss" module="css">
.workflowRunActions {
  display: flex;
  flex: none;
  gap: $spacing-8;
  align-items: center;
  padding: $spacing-10 $spacing-16;
  border-bottom: 1px solid $color-border;
}
</style>

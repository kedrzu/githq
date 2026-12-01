<!-- One check in a check list (`CheckList`, W64, CH85; `Checks / Row`): its status icon, its name in mono — a link opening the check: an Actions run or job in the app when the repository's runs are (`runsInApp`), anything else in a new tab, marked ↗ after the name — a "Required" tag on a failing one the base branch requires, how it stands and how long it ran, and, for a user who may change the repository's runs, "Re-run job" at the row's far right end on a failing Actions job, a small icon button seen while the row is hovered or holds the focus, never making the row taller. The link's hit area stretches over the whole row, the button above it; hovered, the row lights up and the name is underlined. A check GitHub gives no address for is no link. In a narrow panel the name gives way before the rest. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { ArrowUpRight } from 'lucide-vue-next';
import { computed, useId } from 'vue';
import { RouterLink } from 'vue-router';

import { rerunJob } from '@/commands/definitions/index.js';
import IconButton from '@/components/IconButton.vue';
import type { ItemCheck } from '@/store/ItemDetailTypes.js';
import { getWorkflowRunPathOfUrl } from '@/tracking/trackingRoutes.js';

import { getCheckIcon } from './getCheckIcon.js';
import RequiredTag from './RequiredTag.vue';
import { useCheckTexts } from './useCheckTexts.js';

const props = defineProps<{
  check: ItemCheck;
  /** Epoch ms a running check's time is counted to. */
  now: number;
  /** The base branch requires it to pass: tagged while it fails. */
  required?: boolean;
  /** The app has a page for the repository's runs: an Actions run or job opens there, not on GitHub. */
  runsInApp?: boolean;
  /** The user may re-run the repository's runs: a failing Actions job offers "Re-run job". */
  canRerun?: boolean;
}>();

const emit = defineEmits<{
  /** "Re-run job": the caller re-runs the check's job (`ItemCheck.jobId`). */
  rerun: [];
}>();

const t = useTranslate();
const checkTexts = useCheckTexts();
const id = useId();

/** Where the row leads: a path in the app, an address in a new tab, or nowhere. */
const target = computed(() => {
  const { url } = props.check;
  if (url === null) {
    return null;
  }

  const path = props.runsInApp ? getWorkflowRunPathOfUrl(url) : null;
  return path === null
    ? { is: 'a', leaves: true, attrs: { href: url, target: '_blank', rel: 'noopener noreferrer' } }
    : { is: RouterLink, leaves: false, attrs: { to: path } };
});
const offersRerun = computed(() => props.canRerun && props.check.state === 'failing' && props.check.jobId !== null);
</script>

<template>
  <li :class="[css.checkRow, target && css.checkRow_linked]">
    <component
      :is="getCheckIcon(check.state)"
      :class="[css.checkRow_icon, css[`checkRow_icon_${check.state}`]]"
      aria-hidden="true"
    />
    <component
      :is="target.is"
      v-if="target"
      v-bind="target.attrs"
      :class="css.checkRow_link"
      :aria-describedby="`${id}-detail`"
    >
      <span :class="[css.checkRow_name, css[`checkRow_name_${check.state}`]]">{{ checkTexts.name(check) }}</span>
      <ArrowUpRight
        v-if="target.leaves"
        :class="css.checkRow_leaves"
        aria-hidden="true"
      />
    </component>
    <span
      v-else
      :class="[css.checkRow_name, css[`checkRow_name_${check.state}`]]"
      >{{ checkTexts.name(check) }}</span
    >
    <RequiredTag v-if="required && check.state === 'failing'" />
    <span
      :id="`${id}-detail`"
      :class="css.checkRow_detail"
      >{{ checkTexts.describe(check, now) }}</span
    >
    <IconButton
      v-if="offersRerun"
      :class="css.checkRow_rerun"
      :icon="rerunJob.icon"
      :label="t(rerunJob.title)"
      size="sm"
      @click="emit('rerun')"
    />
  </li>
</template>

<style lang="scss" module="css">
// 26 px whatever it holds; the button's 24 px fit inside it.
.checkRow {
  position: relative;
  display: flex;
  gap: $spacing-8;
  align-items: center;
  height: 26px;
  padding: 0 1px 0 $spacing-8;
  font-size: $font-size-xs;
  white-space: nowrap;
  border-radius: $radius-md;

  // The keyboard's ring goes round the row, as the link covers it.
  &:has(.checkRow_link:focus-visible) {
    @include focus-outline(-2px);
  }
}

.checkRow_linked:hover {
  background: $color-bg-2;

  .checkRow_name {
    text-decoration: underline;
  }
}

.checkRow_icon {
  flex: none;
  width: 13px;
  height: 13px;
}

.checkRow_icon_failing {
  color: $color-red;
}

.checkRow_icon_pending {
  color: $color-amber;
}

.checkRow_icon_passing {
  color: $color-green;
}

.checkRow_icon_skipped {
  color: $color-fg-3;
}

// The row's link: its hit area stretches over the whole row, under the button. The one thing that gives way.
.checkRow_link {
  display: flex;
  flex: 0 1 auto;
  gap: $spacing-6;
  align-items: center;
  min-width: 0;
  max-width: 60%;
  color: inherit;
  text-decoration: none;

  &::after {
    position: absolute;
    inset: 0;
    content: '';
  }

  &:focus-visible {
    outline: none;
  }
}

.checkRow_name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-family: $font-family-mono;
  color: $color-fg;

  // Outside a link (no address) it gives way itself.
  .checkRow > & {
    flex: 0 1 auto;
    max-width: 60%;
  }
}

.checkRow_name_skipped {
  color: $color-fg-2;
}

.checkRow_leaves {
  flex: none;
  width: 11px;
  height: 11px;
  color: $color-fg-2;
}

// How long it ran never shrinks.
.checkRow_detail {
  flex: none;
  color: $color-fg-dim;
}

// At the row's far right end, above the link; seen while the row is hovered or holds the focus (W64).
.checkRow_rerun {
  position: relative;
  z-index: 1;
  flex: none;
  margin-left: auto;
  opacity: 0;

  .checkRow:hover &,
  .checkRow:focus-within & {
    opacity: 1;
  }
}
</style>

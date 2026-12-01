<!-- One of the three steps of signing in through an organization's own OAuth App (githq.pen "Own app / Step head"): its number — a check once done, dim while it waits for the steps before it — its title, a summary and an action beside them (Change, Show the steps), and its content below while it is open. -->
<script lang="ts">
/** `open`: its content shown; `done`: folded to one line with a check; `later`: dim, waiting for the steps before it. */
export type OrganizationAppStepStatus = 'done' | 'later' | 'open';
</script>

<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { Check } from 'lucide-vue-next';
import { useId } from 'vue';

import * as l from './OrganizationAppStep.loc.js';

defineProps<{
  number: number;
  title: string;
  status: OrganizationAppStepStatus;
  /** Beside the title: what the step holds when folded ("Created once, by an owner"), or what it is for. */
  summary?: string;
  /** The summary is a value, set in the code font (a client ID). */
  summaryMono?: boolean;
}>();

defineSlots<{
  /** The link beside the summary (Change, Show the steps). */
  action?(): unknown;
  /** The step's content, shown while it is open. */
  default?(): unknown;
}>();

const t = useTranslate();
const titleId = useId();
</script>

<template>
  <section
    :class="[css.organizationAppStep, css[`organizationAppStep_${status}`]]"
    :aria-labelledby="titleId"
  >
    <div :class="css.organizationAppStep_head">
      <span
        :class="css.organizationAppStep_badge"
        aria-hidden="true"
      >
        <Check
          v-if="status === 'done'"
          :class="css.organizationAppStep_check"
        />
        <template v-else>{{ number }}</template>
      </span>
      <h2
        :id="titleId"
        :class="css.organizationAppStep_title"
      >
        {{ title }}
        <span
          v-if="status === 'done'"
          :class="css.organizationAppStep_hidden"
          >{{ t(l.done) }}</span
        >
      </h2>
      <span
        v-if="summary"
        :class="[css.organizationAppStep_summary, summaryMono && css.organizationAppStep_summary_mono]"
        >{{ summary }}</span
      >
      <slot name="action" />
    </div>

    <div
      v-if="status === 'open'"
      :class="css.organizationAppStep_body"
    >
      <slot />
    </div>
  </section>
</template>

<style lang="scss" module="css">
.organizationAppStep {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-block: 22px;
  border-top: 1px solid $color-border;
}

.organizationAppStep_head {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-6 $spacing-12;
  align-items: center;
}

.organizationAppStep_badge {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-right: $spacing-2;
  font-size: $font-size-xs;
  font-weight: $font-weight-semibold;
  color: $color-on-light;
  background: $color-fg;
  border: 1px solid $color-fg;
  border-radius: 50%;
}

.organizationAppStep_done .organizationAppStep_badge,
.organizationAppStep_later .organizationAppStep_badge {
  color: $color-fg-2;
  background: none;
  border-color: $color-border-2;
}

.organizationAppStep_check {
  width: 12px;
  height: 12px;
}

.organizationAppStep_title {
  font-size: $font-size-lg;
  font-weight: $font-weight-medium;
  color: $color-fg;
}

.organizationAppStep_done .organizationAppStep_title,
.organizationAppStep_later .organizationAppStep_title {
  font-weight: $font-weight-normal;
  color: $color-fg-2;
}

.organizationAppStep_hidden {
  @include visually-hidden;
}

.organizationAppStep_summary {
  font-size: $font-size-md;
  color: $color-fg-dim;
}

.organizationAppStep_summary_mono {
  font-family: $font-family-mono;
  color: $color-fg-2;
}

.organizationAppStep_body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-left: 36px;
}
</style>

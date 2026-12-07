<!-- One of the three steps of signing in through an organization's own OAuth App (githq.pen "Own app / Step head"): its number — a check once done, dim while it waits for the steps before it — its title, a summary and an action beside them (Change, Show the steps), and its content below while it is open. On the phone ("Phone app / Org app / Step head") the summary goes under the title, the action is a finger's height at the right and the content is not indented. -->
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
  /** In the phone app (IP13–IP15). */
  phone?: boolean;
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
    :class="[css.organizationAppStep, css[`organizationAppStep_${status}`], phone && css.organizationAppStep_phone]"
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
      <div :class="css.organizationAppStep_heading">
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
      </div>
      <div :class="css.organizationAppStep_action">
        <slot name="action" />
      </div>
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

// The title and the summary beside it; under it on the phone.
.organizationAppStep_heading,
.organizationAppStep_action {
  display: contents;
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

// The phone (IP13–IP15): a 24px number, the summary under the title, the action a finger's height at the right.
.organizationAppStep_phone {
  gap: $spacing-20;
  padding-block: $spacing-20;

  .organizationAppStep_head {
    flex-wrap: nowrap;
    gap: $spacing-14;
  }

  .organizationAppStep_badge {
    width: 24px;
    height: 24px;
    margin-right: 0;
    font-size: $font-size-md;
  }

  .organizationAppStep_heading {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: $spacing-2;
    min-width: 0;
  }

  .organizationAppStep_title {
    font-size: $font-size-phone-input;
  }

  .organizationAppStep_summary {
    font-size: $font-size-lg;
    overflow-wrap: anywhere;
  }

  .organizationAppStep_action {
    display: flex;
    flex: none;

    > * {
      min-height: $touch-target-size;
      font-size: $font-size-xl;
    }
  }

  .organizationAppStep_body {
    padding-left: 0;
  }
}
</style>

<!-- A notice on the organization-app sign-in page (githq.pen "Own app / Notice"), beside the step it concerns, and on the phone's token sign-in when GitHub can't be reached (IP12): what happened, in one line, what to do about it, and an optional action link (Show the steps, Try again). Announced as it appears. -->
<script lang="ts" setup>
import { CircleAlert } from 'lucide-vue-next';
import type { LucideIcon } from 'lucide-vue-next';

defineProps<{
  title: string;
  detail: string;
  /** What happened, at a glance: GitHub out of reach (`WifiOff`); an alert without it. */
  icon?: LucideIcon;
}>();

defineSlots<{
  /** A link that does what the detail says (Show the steps, Try again). */
  action?(): unknown;
}>();
</script>

<template>
  <div
    :class="css.organizationAppNotice"
    role="status"
    tid="organization-app-notice"
  >
    <component
      :is="icon ?? CircleAlert"
      :class="css.organizationAppNotice_icon"
      aria-hidden="true"
    />
    <div :class="css.organizationAppNotice_text">
      <p :class="css.organizationAppNotice_title">{{ title }}</p>
      <p :class="css.organizationAppNotice_detail">{{ detail }}</p>
      <div
        v-if="$slots.action"
        :class="css.organizationAppNotice_action"
      >
        <slot name="action" />
      </div>
    </div>
  </div>
</template>

<style lang="scss" module="css">
.organizationAppNotice {
  display: flex;
  gap: $spacing-12;
  padding: $spacing-14 $spacing-16;
  background: $color-bg-2;
  border: 1px solid $color-border-2;
  border-radius: $radius-lg;
}

.organizationAppNotice_icon {
  flex: none;
  width: 15px;
  height: 15px;
  margin-top: 2px;
  color: $color-amber;
}

.organizationAppNotice_text {
  display: flex;
  flex-direction: column;
  gap: $spacing-4;
}

.organizationAppNotice_title {
  font-size: $font-size-md;
  font-weight: $font-weight-medium;
  color: $color-fg;
}

.organizationAppNotice_detail {
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-2;
}

.organizationAppNotice_action {
  display: flex;
  padding-top: $spacing-2;
}
</style>

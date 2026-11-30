<!-- The code of a device sign-in, shown while githq waits for the user to enter it on GitHub (desktop S2, own-app G22/S7): the code large, "Copy code and open GitHub" with Enter's hint, "Cancel" with Esc's, and a line announcing the wait and how long the code works. The keys themselves are bound by the screen it sits on. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { Copy, LoaderCircle } from 'lucide-vue-next';
import { computed } from 'vue';

import { cancelSignIn, signIn } from '@/commands/definitions/index.js';
import { keyOf } from '@/commands/keyOf.js';
import Button from '@/components/Button.vue';

import * as l from './DeviceCodePanel.loc.js';
import type { DeviceCode } from './DeviceFlow.js';

const props = defineProps<{
  code: DeviceCode;
}>();

const emit = defineEmits<{
  /** "Copy code and open GitHub". */
  open: [];
  /** "Cancel": abandon the code. */
  cancel: [];
}>();

const t = useTranslate();

const minutes = computed(() => Math.max(1, Math.round(props.code.expiresIn / 60)));
</script>

<template>
  <div :class="css.deviceCodePanel">
    <div :class="css.deviceCodePanel_code">
      <p :class="css.deviceCodePanel_codeLabel">{{ t(l.codeLabel) }}</p>
      <p
        :class="css.deviceCodePanel_codeValue"
        tid="device-code"
      >
        {{ code.userCode }}
      </p>
    </div>

    <div :class="css.deviceCodePanel_actions">
      <div :class="css.deviceCodePanel_buttons">
        <Button
          variant="light"
          size="lg"
          :icon="Copy"
          :kbd="keyOf(signIn)"
          :keyshortcuts="keyOf(signIn)"
          @click="emit('open')"
        >
          {{ t(l.copyAndOpen) }}
        </Button>
        <Button
          size="lg"
          :kbd="keyOf(cancelSignIn)"
          :keyshortcuts="keyOf(cancelSignIn)"
          @click="emit('cancel')"
        >
          {{ t(l.cancel) }}
        </Button>
      </div>

      <p
        :class="css.deviceCodePanel_waiting"
        role="status"
      >
        <LoaderCircle
          :class="css.deviceCodePanel_waitingIcon"
          aria-hidden="true"
        />
        <span :class="css.deviceCodePanel_waitingText">{{ t(l.waiting) }}</span>
        <span aria-hidden="true">·</span>
        <span>{{ t(l.codeWorksFor, { minutes }) }}</span>
      </p>
    </div>
  </div>
</template>

<style lang="scss" module="css">
.deviceCodePanel {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.deviceCodePanel_code {
  display: flex;
  flex-direction: column;
  gap: $spacing-8;
  padding: 18px 20px;
  background: $color-bg-2;
  border: 1px solid $color-border;
  border-radius: $radius-xl;
}

.deviceCodePanel_codeLabel {
  font-size: $font-size-sm;
  color: $color-fg-dim;
}

.deviceCodePanel_codeValue {
  font-family: $font-family-mono;
  font-size: 40px;
  font-weight: $font-weight-medium;
  line-height: $line-height-tight;
  letter-spacing: 6px;
  color: $color-fg;
  user-select: all;
}

.deviceCodePanel_actions {
  display: flex;
  flex-direction: column;
  gap: $spacing-12;
  align-items: flex-start;
  padding-top: $spacing-6;
}

.deviceCodePanel_buttons {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-8;
  align-items: center;
}

.deviceCodePanel_waiting {
  display: flex;
  gap: 7px;
  align-items: center;
  padding-top: $spacing-4;
  font-size: $font-size-sm;
  color: $color-fg-dim;
}

.deviceCodePanel_waitingIcon {
  flex: none;
  width: 13px;
  height: 13px;
  color: $color-fg-3;
  animation: device-code-panel-spin 1.6s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}

.deviceCodePanel_waitingText {
  color: $color-fg-2;
}

@keyframes device-code-panel-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>

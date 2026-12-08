<!-- The way through the list an item was opened from, in a toolbar: its step keys (`K`, `J`; `⇧K`, `⇧J` for a workflow) and "2 / 4" (left out with `positionHidden`, where the header shows the place another way: a review's stack), then the toolbar's divider. Shown once the place is known. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { computed } from 'vue';

import { next, previous } from '@/commands/definitions/index.js';
import { formatAriaKeyShortcuts } from '@/commands/formatAriaKeyShortcuts.js';
import { formatCommandKey } from '@/commands/formatCommandKey.js';
import { keyOf } from '@/commands/keyOf.js';
import IconButton from '@/components/IconButton.vue';
import Kbd from '@/components/Kbd.vue';

import * as l from './ItemWalkStepper.loc.js';
import type { ItemStepKeys } from './useItemArrangement.js';
import type { ItemWalkPosition } from './useItemWalk.js';

const props = withDefaults(
  defineProps<{
    position: ItemWalkPosition;
    previousLabel: string;
    nextLabel: string;
    /** In the app's key notation; left out, those of `previous` and `next`. */
    stepKeys?: ItemStepKeys;
    /** No "2 / 4": the header says where it is already (a review's stack squares, code review CR170). */
    positionHidden?: boolean;
  }>(),
  { stepKeys: () => ({ previous: keyOf(previous), next: keyOf(next) }) },
);

const emit = defineEmits<{
  previous: [];
  next: [];
}>();

const t = useTranslate();

/** A chord (`Shift+K`) draws two keycaps, wider than the square button. */
/**
 * A button's name, with its key's text when the chip shows more than one character ("Shift+K" off Apple's platforms):
 * a control's visible text must be part of its name (axe `label-content-name-mismatch`). Glyphs are icons, not text; not in brackets, which axe leaves out of the name.
 */
const previousName = computed(() => withVisibleKey(props.previousLabel, props.stepKeys.previous));
const nextName = computed(() => withVisibleKey(props.nextLabel, props.stepKeys.next));
const wideKeys = computed(() => props.stepKeys.previous.length > 1 || props.stepKeys.next.length > 1);

function withVisibleKey(label: string, key: string) {
  const text = formatCommandKey(key).replace(/[⌘⇧⌥⌃↵⌫⇥←→↑↓]/gu, '');
  return text.length > 1 ? `${label}, ${formatCommandKey(key)}` : label;
}
</script>

<template>
  <div :class="[css.itemWalkStepper, wideKeys && css.itemWalkStepper_wideKeys]">
    <IconButton
      :label="previousName"
      :kbd="stepKeys.previous"
      :keyshortcuts="formatAriaKeyShortcuts(stepKeys.previous)"
      :disabled="position.index <= 1"
      @click="emit('previous')"
    >
      <Kbd :keys="stepKeys.previous" />
    </IconButton>
    <IconButton
      :label="nextName"
      :kbd="stepKeys.next"
      :keyshortcuts="formatAriaKeyShortcuts(stepKeys.next)"
      :disabled="position.index >= position.count"
      @click="emit('next')"
    >
      <Kbd :keys="stepKeys.next" />
    </IconButton>
    <span
      v-if="!positionHidden"
      :class="css.itemWalkStepper_position"
      >{{ t(l.position, { index: position.index, count: position.count }) }}</span
    >
  </div>
  <span
    :class="css.itemWalkStepper_divider"
    aria-hidden="true"
  />
</template>

<style lang="scss" module="css">
.itemWalkStepper {
  display: flex;
  flex: none;
  gap: $spacing-4;
  align-items: center;
}

.itemWalkStepper_wideKeys {
  --icon-button-width: auto;
  --icon-button-padding: 0 #{$spacing-2};
}

.itemWalkStepper_position {
  font-family: $font-family-mono;
  font-size: $font-size-2xs;
  color: $color-fg-dim;
  white-space: nowrap;
}

.itemWalkStepper_divider {
  flex: none;
  width: 1px;
  height: 16px;
  background: $color-border-2;
}
</style>

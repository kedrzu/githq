<!-- The field that adds a stack title separator (`Stack titles / Add field`, T36): its spaces drawn as `·` (the text itself stays spaces; a mirror under the input marks them), ↵ Add and Esc Cancel at its end, and under it the hint "A · stands for a space, and spaces count." Enter asks to add what is typed when `validateStackSeparator` lets it; otherwise the field turns red, says why in place of the hint and stays open, re-checking as it is edited. Escape cancels. Focused as it shows. -->
<script lang="ts" setup>
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { CircleAlert } from 'lucide-vue-next';
import { computed, onMounted, ref, useId, useTemplateRef } from 'vue';

import Kbd from '@/components/Kbd.vue';

import * as l from './StackSeparatorField.loc.js';
import { STACK_SEPARATOR_MAX_LENGTH, STACK_SEPARATORS_MAX, validateStackSeparator } from './validateStackSeparator.js';
import type { StackSeparatorError } from './validateStackSeparator.js';

const props = defineProps<{
  /** The separators already in the list. */
  existing: readonly string[];
}>();

const emit = defineEmits<{
  /** Enter on a separator the list takes. */
  add: [separator: string];
  /** Escape. */
  cancel: [];
}>();

const t = useTranslate();
const id = useId();
const input = useTemplateRef('input');
const value = ref('');
/** Enter was pressed on something refused: from then on the field says why as it is edited. */
const refused = ref(false);

const error = computed(() => (refused.value ? validateStackSeparator(value.value, props.existing) : null));
/** What is typed, a run of characters and each space apart, so the mirror marks the spaces. */
const parts = computed(() => value.value.match(/ |[^ ]+/gu) ?? []);

onMounted(() => input.value?.focus());

function onKeydown(event: KeyboardEvent) {
  switch (event.key) {
    case 'Enter':
      event.preventDefault();
      submit();
      return;
    case 'Escape':
      event.preventDefault();
      event.stopPropagation();
      emit('cancel');
  }
}

function submit() {
  // Nothing typed: nothing to add, nothing to refuse.
  if (value.value === '') {
    return;
  }

  if (validateStackSeparator(value.value, props.existing) !== null) {
    refused.value = true;
    return;
  }

  emit('add', value.value);
}

function getErrorText(kind: StackSeparatorError) {
  switch (kind) {
    case 'empty':
      return t(l.empty);
    case 'tooLong':
      return t(l.tooLong, { max: STACK_SEPARATOR_MAX_LENGTH });
    case 'lineBreak':
      return t(l.lineBreak);
    case 'duplicate':
      return t(l.duplicate);
    case 'tooMany':
      return t(l.tooMany, { max: STACK_SEPARATORS_MAX });
    default:
      return assertNever(kind);
  }
}
</script>

<template>
  <div :class="css.stackSeparatorField">
    <div :class="[css.stackSeparatorField_box, error && css.stackSeparatorField_box_invalid]">
      <span :class="css.stackSeparatorField_text">
        <input
          ref="input"
          v-model="value"
          :class="css.stackSeparatorField_input"
          :aria-label="t(l.label)"
          :aria-invalid="error ? true : undefined"
          :aria-describedby="`${id}-note`"
          autocomplete="off"
          spellcheck="false"
          @keydown="onKeydown"
        />
        <span
          :class="css.stackSeparatorField_mirror"
          aria-hidden="true"
        >
          <template
            v-for="(part, index) in parts"
            :key="index"
          >
            <span
              v-if="part === ' '"
              :class="css.stackSeparatorField_space"
              >{{ part }}</span
            >
            <template v-else>{{ part }}</template>
          </template>
        </span>
      </span>
      <span
        :class="css.stackSeparatorField_hints"
        aria-hidden="true"
      >
        <span :class="css.stackSeparatorField_hint"><Kbd keys="Enter" />{{ t(l.add) }}</span>
        <span :class="css.stackSeparatorField_hint"><Kbd keys="Escape" />{{ t(l.cancel) }}</span>
      </span>
    </div>
    <p
      v-if="error"
      :id="`${id}-note`"
      :class="[css.stackSeparatorField_note, css.stackSeparatorField_note_error]"
      role="alert"
    >
      <CircleAlert
        :class="css.stackSeparatorField_noteIcon"
        aria-hidden="true"
      />
      {{ getErrorText(error) }}
    </p>
    <p
      v-else
      :id="`${id}-note`"
      :class="css.stackSeparatorField_note"
    >
      {{ t(l.hint) }}
    </p>
  </div>
</template>

<style lang="scss" module="css">
.stackSeparatorField {
  display: flex;
  flex-direction: column;
  gap: $spacing-6;
}

.stackSeparatorField_box {
  display: flex;
  gap: $spacing-8;
  align-items: center;
  padding: $spacing-6 $spacing-6 $spacing-6 $spacing-10;
  background: $color-bg;
  border: 1px solid $color-control-border;
  border-radius: $radius-md;

  &:has(:focus-visible) {
    border-color: $color-focus;
  }
}

.stackSeparatorField_box.stackSeparatorField_box_invalid {
  border-color: $color-red;
}

// The input over its mirror: the same font and box, the input's own text clear so the mirror's marked spaces show
// through, its caret and selection still the input's.
.stackSeparatorField_text {
  position: relative;
  flex: 1;
  min-width: 0;
  font-family: $font-family-mono;
  font-size: $font-size-md;
  line-height: 20px;
}

.stackSeparatorField_input {
  position: relative;
  z-index: 1;
  width: 100%;
  padding: 0;
  font: inherit;
  color: transparent;
  caret-color: $color-fg;
  background: none;
  border: none;
  outline: none;
}

.stackSeparatorField_mirror {
  position: absolute;
  inset: 0;
  overflow: hidden;
  color: $color-fg;
  white-space: pre;
  pointer-events: none;
}

// A space keeps its width; a dot in its middle shows it.
.stackSeparatorField_space {
  position: relative;

  &::after {
    position: absolute;
    inset: 0;
    color: $color-fg-dim;
    text-align: center;
    content: '·';
  }
}

.stackSeparatorField_hints {
  display: inline-flex;
  flex: none;
  gap: $spacing-12;
  align-items: center;
}

.stackSeparatorField_hint {
  display: inline-flex;
  gap: $spacing-6;
  align-items: center;
  font-size: $font-size-sm;
  color: $color-fg-dim;
}

.stackSeparatorField_note {
  display: flex;
  gap: $spacing-6;
  align-items: center;
  font-size: $font-size-sm;
  color: $color-fg-dim;
}

.stackSeparatorField_note_error {
  color: $color-red;
}

.stackSeparatorField_noteIcon {
  flex: none;
  width: 14px;
  height: 14px;
}
</style>

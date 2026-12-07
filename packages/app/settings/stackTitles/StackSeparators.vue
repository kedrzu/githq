<!-- The separators of a stack title convention (`Stack titles / Separators`, T32, T33, T36): "Separators" and what a separator is, then one chip per separator — its characters, each space as `·`, a quieter name where it has one ("em dash"), and × removing it — then "Add separator", which turns into the add field (`StackSeparatorField`), and "Restore — and –" while the list differs from the defaults. The last separator stays: its × is dimmed, its tooltip saying the switch is how to stop splitting titles. On a phone (`phone`, MB278) the separators are rows, each removed by its red minus, and "Add a separator" and Restore are rows too. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { CircleMinus, Plus, X } from 'lucide-vue-next';
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue';

import Button from '@/components/Button.vue';
import IconButton from '@/components/IconButton.vue';
import { DEFAULT_STACK_TITLE_CONVENTION } from '@/store/stacks/StackTitleConvention.js';
import { formatList } from '@/utils/formatList.js';

import { formatStackSeparator } from './formatStackSeparator.js';
import StackSeparatorField from './StackSeparatorField.vue';
import * as l from './StackSeparators.loc.js';

defineProps<{
  /** In a phone's Settings: rows in one column. */
  phone?: boolean;
}>();

const separators = defineModel<readonly string[]>({ required: true });

const DEFAULTS = DEFAULT_STACK_TITLE_CONVENTION.separators;

const t = useTranslate();
const id = useId();
const root = useTemplateRef('root');
const adding = ref(false);

const entries = computed(() =>
  separators.value.map(separator => {
    const shown = formatStackSeparator(separator);
    const name = getName(separator);
    return { separator, shown, name, label: t(l.remove, { separator: name ?? shown }) };
  }),
);
const differs = computed(
  () =>
    separators.value.length !== DEFAULTS.length || DEFAULTS.some(separator => !separators.value.includes(separator)),
);
const restoreLabel = computed(() => t(l.restore, { defaults: formatList(DEFAULTS.map(formatStackSeparator)) }));

function remove(index: number) {
  if (separators.value.length <= 1) {
    return;
  }

  separators.value = separators.value.filter((_, at) => at !== index);
  // Focus stays in the list: on the separator that took its place, else the one before it.
  void nextTick(() => {
    const buttons = root.value?.querySelectorAll<HTMLElement>('[data-separator-remove]') ?? [];
    buttons[Math.min(index, buttons.length - 1)]?.focus();
  });
}

function add(separator: string) {
  separators.value = [...separators.value, separator];
  closeField();
}

function restore() {
  separators.value = [...DEFAULTS];
}

function closeField() {
  adding.value = false;
  void nextTick(() => root.value?.querySelector<HTMLElement>('[data-separator-add]')?.focus());
}

/** The name a separator is known by, `null` for one that has none: its characters then speak for it. */
function getName(separator: string) {
  switch (separator) {
    case '—':
      return t(l.emDash);
    case '–':
      return t(l.enDash);
    case '-':
      return t(l.hyphen);
    case ':':
      return t(l.colon);
    case '/':
      return t(l.slash);
    case '|':
      return t(l.verticalBar);
    case ' — ':
      return t(l.emDashWithSpaces);
    case ' – ':
      return t(l.enDashWithSpaces);
    case ' - ':
      return t(l.hyphenWithSpaces);
    case ' / ':
      return t(l.slashWithSpaces);
    case ' | ':
      return t(l.verticalBarWithSpaces);
    default:
      return null;
  }
}
</script>

<template>
  <section
    ref="root"
    :class="[css.stackSeparators, phone && css.stackSeparators_phone]"
    :aria-labelledby="`${id}-title`"
  >
    <h3
      :id="`${id}-title`"
      :class="css.stackSeparators_title"
    >
      {{ t(l.title) }}
    </h3>
    <p :class="css.stackSeparators_note">{{ t(phone ? l.notePhone : l.note) }}</p>

    <ul
      :class="css.stackSeparators_list"
      :aria-labelledby="`${id}-title`"
    >
      <li
        v-for="(entry, index) in entries"
        :key="entry.separator"
        :class="css.stackSeparators_separator"
      >
        <IconButton
          v-if="phone"
          :class="css.stackSeparators_minus"
          :icon="CircleMinus"
          :label="entries.length > 1 ? entry.label : t(l.keepOne)"
          :note="entries.length > 1 ? undefined : t(l.keepOneNote)"
          :unavailable="entries.length <= 1"
          data-separator-remove
          @click="remove(index)"
        />
        <span :class="css.stackSeparators_characters">{{ entry.shown }}</span>
        <span
          v-if="entry.name"
          :class="css.stackSeparators_name"
          >{{ entry.name }}</span
        >
        <IconButton
          v-if="!phone"
          :class="css.stackSeparators_remove"
          :icon="X"
          :label="entries.length > 1 ? entry.label : t(l.keepOne)"
          :note="entries.length > 1 ? undefined : t(l.keepOneNote)"
          :unavailable="entries.length <= 1"
          data-separator-remove
          @click="remove(index)"
        />
      </li>
    </ul>

    <StackSeparatorField
      v-if="adding"
      :class="css.stackSeparators_field"
      :existing="separators"
      @add="add"
      @cancel="closeField"
    />
    <div
      v-if="phone"
      :class="css.stackSeparators_rows"
    >
      <button
        v-if="!adding"
        type="button"
        :class="[css.stackSeparators_row, css.stackSeparators_row_accent]"
        data-separator-add
        @click="adding = true"
      >
        <Plus
          :class="css.stackSeparators_rowIcon"
          aria-hidden="true"
        />
        {{ t(l.addPhone) }}
      </button>
      <button
        v-if="differs"
        type="button"
        :class="css.stackSeparators_row"
        @click="restore"
      >
        {{ restoreLabel }}
      </button>
    </div>
    <div
      v-else-if="!adding || differs"
      :class="css.stackSeparators_actions"
    >
      <Button
        v-if="!adding"
        :icon="Plus"
        data-separator-add
        @click="adding = true"
      >
        {{ t(l.add) }}
      </Button>
      <Button
        v-if="differs"
        @click="restore"
      >
        {{ restoreLabel }}
      </Button>
    </div>
  </section>
</template>

<style lang="scss" module="css">
.stackSeparators {
  display: flex;
  flex-direction: column;
}

.stackSeparators_title {
  font-size: $font-size-md;
  font-weight: $font-weight-medium;
}

.stackSeparators_note {
  margin-top: $spacing-6;
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-2;
}

.stackSeparators_list {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-8;
  padding: 0;
  margin: $spacing-12 0 0;
  list-style: none;
}

.stackSeparators_separator {
  display: inline-flex;
  gap: $spacing-10;
  align-items: center;
  padding: $spacing-2 $spacing-2 $spacing-2 $spacing-12;
  background: $color-bg-2;
  border: 1px solid $color-border-2;
  border-radius: $radius-md;
}

.stackSeparators_characters {
  font-size: $font-size-lg;
  color: $color-fg;
  white-space: pre;
}

.stackSeparators_name {
  font-size: $font-size-sm;
  color: $color-fg-dim;
}

.stackSeparators_remove[aria-disabled='true'],
.stackSeparators_minus[aria-disabled='true'] {
  --icon-button-color: #{$color-fg-3};
}

.stackSeparators_field {
  margin-top: $spacing-12;
}

.stackSeparators_actions {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-8;
  margin-top: $spacing-12;
}

// MB278: at a phone's margins, a row per separator, the minus at its start and the name at its end.
.stackSeparators.stackSeparators_phone {
  .stackSeparators_title {
    display: flex;
    align-items: center;
    min-height: 28px;
    padding: 0 $spacing-16;
    font-size: $font-size-sm;
    color: $color-fg-dim;
  }

  .stackSeparators_note {
    padding: 0 $spacing-16 $spacing-6;
    margin-top: 0;
    font-size: $font-size-md;
    color: $color-fg-dim;
  }

  .stackSeparators_list {
    flex-direction: column;
    flex-wrap: nowrap;
    gap: 0;
    margin-top: 0;
  }

  .stackSeparators_separator {
    @include touch-icon-buttons(20px);

    display: flex;
    gap: $spacing-8;
    min-height: $touch-target-size;
    padding: 0 $spacing-16 0 $spacing-4;
    background: none;
    border: none;
    border-radius: 0;
  }

  .stackSeparators_characters {
    flex: 1;
    font-size: $font-size-xl;
  }

  .stackSeparators_name {
    font-size: $font-size-md;
  }

  .stackSeparators_field {
    padding: 0 $spacing-16;
  }
}

.stackSeparators_minus:not([aria-disabled='true']) {
  --icon-button-color: #{$color-red};
}

.stackSeparators_rows {
  display: flex;
  flex-direction: column;
}

.stackSeparators_row {
  @include focus-ring(-2px);

  display: flex;
  gap: $spacing-12;
  align-items: center;
  width: 100%;
  min-height: $touch-target-size;
  padding: $spacing-6 $spacing-16;
  font-size: $font-size-xl;
  color: $color-fg;
  text-align: start;
  cursor: pointer;
  background: none;
  border: none;

  &:active {
    background: $color-bg-3;
  }
}

.stackSeparators_row_accent {
  color: $color-accent;
}

.stackSeparators_rowIcon {
  flex: none;
  width: $phone-row-icon-size;
  height: $phone-row-icon-size;
}
</style>

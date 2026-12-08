<!-- The command menu's tabs, under its field (or on a phone right over it): "All", then the screen's actions whose pickers are tabs (a review's Files and Stack), each an icon, a title and its key's chip (none on a phone), and at the row's end the hint "Tab Switch tab" (not on a phone). The selected one in full colour over an accent bar lying on the line under the row. The field keeps the focus: a click switches, Tab and ⇧Tab are the menu's (`CommandMenu`). -->
<script lang="ts">
import type { LucideIcon } from 'lucide-vue-next';

/** A tab of {@link CommandTabs}. */
export interface CommandMenuTab {
  /** The tab's action; `null` for "All", the menu's top. */
  readonly id: string | null;
  readonly title: string;
  readonly icon: LucideIcon;
  /** Its key, in the app's notation (`Mod+P`). */
  readonly keys?: string;
}
</script>

<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';

import Kbd from '@/components/Kbd.vue';

import * as l from './CommandTabs.loc.js';
import { formatAriaKeyShortcuts } from './formatAriaKeyShortcuts.js';

const props = withDefaults(
  defineProps<{
    tabs: readonly CommandMenuTab[];
    /** The id of the tab shown, `null` for "All". */
    selected: string | null;
    /** On a phone: a finger's height, no key chips. */
    phone?: boolean;
  }>(),
  { phone: false },
);

const emit = defineEmits<{
  /** A tab was clicked. */
  select: [id: string | null];
}>();

const t = useTranslate();
</script>

<template>
  <div
    role="tablist"
    :aria-label="t(l.label)"
    :class="[css.commandTabs, phone && css.commandTabs_phone]"
  >
    <!-- Pressed, a tab leaves the focus in the field, whose keys move through the menu. -->
    <button
      v-for="tab in tabs"
      :key="tab.id ?? ''"
      type="button"
      role="tab"
      tabindex="-1"
      :aria-selected="tab.id === selected"
      :aria-keyshortcuts="tab.keys ? formatAriaKeyShortcuts(tab.keys) : undefined"
      :class="[css.commandTabs_tab, tab.id === selected && css.commandTabs_tab_selected]"
      @mousedown.prevent
      @click="emit('select', tab.id)"
    >
      <component
        :is="tab.icon"
        :class="css.commandTabs_icon"
        aria-hidden="true"
      />
      {{ tab.title }}
      <Kbd
        v-if="tab.keys && !phone"
        :keys="tab.keys"
      />
    </button>
    <span
      v-if="!phone"
      :class="css.commandTabs_hint"
      aria-hidden="true"
      ><Kbd keys="Tab" />{{ t(l.switchTab) }}</span
    >
  </div>
</template>

<style lang="scss" module="css">
.commandTabs {
  display: flex;
  gap: $spacing-4;
  padding: 0 $spacing-10;
}

.commandTabs_hint {
  display: inline-flex;
  gap: $spacing-6;
  align-items: center;
  margin-inline-start: auto;
  font-size: $font-size-xs;
  color: $color-fg-dim;
  white-space: nowrap;
}

.commandTabs_tab {
  position: relative;
  display: inline-flex;
  gap: $spacing-6;
  align-items: center;
  padding: $spacing-8 $spacing-6;
  font: inherit;
  font-size: $font-size-md;
  color: $color-fg-2;
  cursor: pointer;
  background: none;
  border: none;

  &:hover {
    color: $color-fg;
  }
}

// The bar lies on the line under the row, covering it under the tab.
.commandTabs_tab_selected {
  color: $color-fg;

  &::after {
    position: absolute;
    right: 0;
    bottom: -1px;
    left: 0;
    height: 2px;
    content: '';
    background: $color-accent;
  }
}

.commandTabs_icon {
  flex: none;
  width: 14px;
  height: 14px;
}

.commandTabs_phone {
  gap: $spacing-8;
  padding: 0 $spacing-8;

  .commandTabs_tab {
    min-height: $touch-target-size;
    padding: 0 $spacing-8;
    font-size: $font-size-xl;
  }
}
</style>

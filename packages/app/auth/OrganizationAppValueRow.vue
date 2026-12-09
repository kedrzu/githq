<!-- A value to paste into GitHub's form for a new OAuth App (githq.pen "Own app / Value row"): its field's name, the value in the code font with an optional note under it, and a button copying it. A row of the list of values (`dl`) it sits in. On the phone ("Phone app / Org app / Value row") the name goes above the value and the button is a finger's size, as the form is often filled on another device. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { Copy } from 'lucide-vue-next';

import IconButton from '@/components/IconButton.vue';

import * as l from './OrganizationAppValueRow.loc.js';

defineProps<{
  /** The name of GitHub's field ("Homepage URL"). */
  label: string;
  value: string;
  /** Under the value: why it is what it is. */
  note?: string;
  /** In the phone app (IP13). */
  phone?: boolean;
}>();

const emit = defineEmits<{
  /** The copy button: copy `value`. */
  copy: [value: string];
}>();

const t = useTranslate();
</script>

<template>
  <div :class="[css.organizationAppValueRow, phone && css.organizationAppValueRow_phone]">
    <dt :class="css.organizationAppValueRow_label">{{ label }}</dt>
    <dd :class="css.organizationAppValueRow_value">
      <span :class="css.organizationAppValueRow_text">{{ value }}</span>
      <span
        v-if="note"
        :class="css.organizationAppValueRow_note"
        >{{ note }}</span
      >
    </dd>
    <dd :class="css.organizationAppValueRow_copy">
      <IconButton
        :icon="Copy"
        :label="t(l.copy, { label })"
        @click="emit('copy', value)"
      />
    </dd>
  </div>
</template>

<style lang="scss" module="css">
.organizationAppValueRow {
  display: grid;
  grid-template-columns: minmax(120px, 1fr) 2fr auto;
  gap: $spacing-12;
  align-items: center;
  padding: $spacing-8 $spacing-16;
}

.organizationAppValueRow_label {
  font-size: $font-size-md;
  color: $color-fg-2;
}

.organizationAppValueRow_value {
  display: flex;
  flex-direction: column;
  gap: $spacing-4;
  min-width: 0;
  margin: 0;
}

.organizationAppValueRow_text {
  font-family: $font-family-mono;
  font-size: $font-size-md;
  color: $color-fg;
  overflow-wrap: anywhere;
}

.organizationAppValueRow_note {
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-dim;
}

.organizationAppValueRow_copy {
  margin: 0;
}

// The phone (IP13): the name above the value, the copy button a finger's size beside both.
.organizationAppValueRow_phone {
  @include touch-icon-buttons(18px);

  grid-template-columns: 1fr auto;
  gap: $spacing-2 $spacing-8;
  padding: $spacing-8 $spacing-8 $spacing-8 $spacing-16;

  .organizationAppValueRow_label {
    grid-row: 1;
    font-size: $font-size-lg;
  }

  .organizationAppValueRow_value {
    grid-row: 2;
  }

  .organizationAppValueRow_text {
    font-size: $font-size-xl;
  }

  .organizationAppValueRow_note {
    font-size: $font-size-lg;
  }

  .organizationAppValueRow_copy {
    grid-row: 1 / span 2;
    grid-column: 2;
  }
}
</style>

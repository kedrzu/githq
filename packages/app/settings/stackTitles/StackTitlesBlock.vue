<!-- How pull request titles name their stack (`Stack titles / Settings`, T32–T36; stacked PRs D4), bound to a `StackTitleConvention`: "Stacked pull requests" and what a stack's name is, the switch "Use title prefixes as stack names" (`SettingsToggleCard`), the separators (`StackSeparators`) and the preview (`StackTitlePreview`), which runs the convention being edited. Off, only the separators are dimmed and inert, kept in place for when it is turned back on; the preview stays live. Presentational: Settings' Pull requests section and a tracked repository's settings bind it, the latter `untitled` (its section already names it). On a phone (`phone`, MB278) one column: the switch as a switch row, the preview right under it, the separators below. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { computed, useId } from 'vue';

import type { StackTitleConvention } from '@/store/stacks/StackTitleConvention.js';

import PhoneSettingsGroup from '../PhoneSettingsGroup.vue';
import PhoneSettingsSwitchRow from '../PhoneSettingsSwitchRow.vue';
import SettingsToggleCard from '../SettingsToggleCard.vue';
import StackSeparators from './StackSeparators.vue';
import * as l from './StackTitlesBlock.loc.js';
import StackTitlePreview from './StackTitlePreview.vue';

defineProps<{
  /** In a phone's Settings: one column of rows. */
  phone?: boolean;
  /** Without its name and intro: inside a section that already names it (a repository's own, T38). */
  untitled?: boolean;
}>();

const convention = defineModel<StackTitleConvention>({ required: true });

const t = useTranslate();
const id = useId();

const enabled = computed({
  get: () => convention.value.enabled,
  set: value => (convention.value = { ...convention.value, enabled: value }),
});
const separators = computed({
  get: () => convention.value.separators,
  set: value => (convention.value = { ...convention.value, separators: value }),
});
</script>

<template>
  <div
    v-if="phone"
    :class="css.stackTitlesBlock_phone"
  >
    <PhoneSettingsGroup
      :title="untitled ? undefined : t(l.title)"
      :description="untitled ? undefined : t(l.intro)"
    >
      <PhoneSettingsSwitchRow
        v-model="enabled"
        :label="t(l.switchLabel)"
        :description="t(l.switchDescription)"
      />
    </PhoneSettingsGroup>
    <StackTitlePreview
      :convention="convention"
      phone
    />
    <StackSeparators
      v-model="separators"
      :class="!enabled && css.stackTitlesBlock_off"
      :inert="!enabled"
      phone
    />
  </div>
  <section
    v-else
    :class="css.stackTitlesBlock"
    :aria-labelledby="untitled ? undefined : `${id}-title`"
  >
    <div
      v-if="!untitled"
      :class="css.stackTitlesBlock_about"
    >
      <h3
        :id="`${id}-title`"
        :class="css.stackTitlesBlock_title"
      >
        {{ t(l.title) }}
      </h3>
      <p :class="css.stackTitlesBlock_intro">{{ t(l.intro) }}</p>
    </div>
    <SettingsToggleCard
      v-model="enabled"
      :title="t(l.switchLabel)"
      :description="t(l.switchDescription)"
    />
    <StackSeparators
      v-model="separators"
      :class="!enabled && css.stackTitlesBlock_off"
      :inert="!enabled"
    />
    <StackTitlePreview :convention="convention" />
  </section>
</template>

<style lang="scss" module="css">
.stackTitlesBlock {
  display: flex;
  flex-direction: column;
  gap: $spacing-24;
}

.stackTitlesBlock_about {
  display: flex;
  flex-direction: column;
  gap: $spacing-8;
}

.stackTitlesBlock_title {
  font-size: $font-size-md;
  font-weight: $font-weight-medium;
}

.stackTitlesBlock_intro {
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-2;
}

.stackTitlesBlock_phone {
  display: flex;
  flex-direction: column;
}

// T35: kept in place, readable, out of reach.
.stackTitlesBlock_off {
  @include dimmed-content;
}
</style>

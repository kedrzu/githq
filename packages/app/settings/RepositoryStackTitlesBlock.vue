<!-- The Stacked pull requests section of a repository's settings (T37, T38; stacked PRs D4), a `SettingsBlock`: "For this repository" is a select — "Same as in Settings", with what that names stacks by right now, or "This repository's own", for it only — and, while its own, the same switch, separators and preview as Settings › Pull requests (`StackTitlesBlock`) below. Choosing its own starts from a copy of the global convention; going back to Settings drops it (`change` with `undefined`). On a phone (`phone`, MB279) the two choices as rows under the section's name, its own block below them. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { ChevronDown } from 'lucide-vue-next';
import { computed, useId } from 'vue';

import Button from '@/components/Button.vue';
import ChoiceCards from '@/components/ChoiceCards.vue';
import type { ChoiceCardsOption } from '@/components/ChoiceCards.vue';
import Menu from '@/components/Menu.vue';
import MenuRadioGroup from '@/components/MenuRadioGroup.vue';
import MenuRadioItem from '@/components/MenuRadioItem.vue';
import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import type { StackTitleConvention } from '@/store/stacks/StackTitleConvention.js';

import PhoneSettingsGroup from './PhoneSettingsGroup.vue';
import * as l from './RepositoryStackTitlesBlock.loc.js';
import SettingsBlock from './SettingsBlock.vue';
import { formatStackSeparator } from './stackTitles/formatStackSeparator.js';
import StackTitlesBlock from './stackTitles/StackTitlesBlock.vue';

const props = defineProps<{
  /** `owner/name`. */
  nameWithOwner: string;
  /** The repository's own convention; `undefined` while it follows Settings. */
  own: StackTitleConvention | undefined;
  /** Settings › Pull requests' convention, followed by default and copied as its own's start. */
  global: StackTitleConvention;
  /** On a phone: the choices as rows, its own block below them. */
  phone?: boolean;
}>();

const emit = defineEmits<{
  /** Its own convention as just changed, or `undefined` to follow Settings again. */
  change: [convention: StackTitleConvention | undefined];
}>();

type Choice = 'settings' | 'own';

/** "— or –": the separators as a sentence offers them. */
const EITHER = new Intl.ListFormat(APP_LANGUAGE, { type: 'disjunction' });

const t = useTranslate();
const id = useId();

const choice = computed((): Choice => (props.own ? 'own' : 'settings'));
const separators = computed(() => EITHER.format(props.global.separators.map(formatStackSeparator)));
const options = computed((): ChoiceCardsOption<Choice>[] => [
  {
    value: 'settings',
    label: t(l.sameAsSettings),
    detail: props.global.enabled ? t(l.sameDetail, { separators: separators.value }) : t(l.sameOffDetail),
  },
  { value: 'own', label: t(l.own), detail: t(l.ownDetail, { repository: props.nameWithOwner }) },
]);
const note = computed(() => {
  if (props.own) {
    return t(l.ownNote, { repository: props.nameWithOwner });
  }

  return props.global.enabled ? t(l.sameNote, { separators: separators.value }) : t(l.sameOffNote);
});

function choose(value: Choice) {
  if (value === choice.value) {
    return;
  }

  emit('change', value === 'own' ? { ...props.global, separators: [...props.global.separators] } : undefined);
}
</script>

<template>
  <div v-if="phone">
    <PhoneSettingsGroup
      v-slot="{ titleId }"
      :title="t(l.title)"
    >
      <ChoiceCards
        :model-value="choice"
        touch
        :labelledby="titleId"
        :options="options"
        @update:model-value="choose"
      />
    </PhoneSettingsGroup>
    <StackTitlesBlock
      v-if="own"
      :model-value="own"
      phone
      untitled
      @update:model-value="emit('change', $event)"
    />
  </div>
  <SettingsBlock
    v-else
    :title="t(l.title)"
    :description="t(l.description, { repository: nameWithOwner })"
  >
    <div :class="css.repositoryStackTitlesBlock">
      <div :class="css.repositoryStackTitlesBlock_row">
        <span
          :id="`${id}-label`"
          :class="css.repositoryStackTitlesBlock_label"
          >{{ t(l.forRepository) }}</span
        >
        <Menu :label="t(l.forRepository)">
          <template #trigger>
            <Button
              variant="outline"
              :aria-labelledby="`${id}-label ${id}-value`"
            >
              <span :id="`${id}-value`">{{ own ? t(l.own) : t(l.sameAsSettings) }}</span>
              <ChevronDown
                :class="css.repositoryStackTitlesBlock_chevron"
                aria-hidden="true"
              />
            </Button>
          </template>
          <MenuRadioGroup
            :model-value="choice"
            @update:model-value="choose($event === 'own' ? 'own' : 'settings')"
          >
            <MenuRadioItem value="settings">{{ t(l.sameAsSettings) }}</MenuRadioItem>
            <MenuRadioItem value="own">{{ t(l.own) }}</MenuRadioItem>
          </MenuRadioGroup>
        </Menu>
        <span :class="css.repositoryStackTitlesBlock_note">{{ note }}</span>
      </div>
      <StackTitlesBlock
        v-if="own"
        :model-value="own"
        untitled
        @update:model-value="emit('change', $event)"
      />
    </div>
  </SettingsBlock>
</template>

<style lang="scss" module="css">
.repositoryStackTitlesBlock {
  display: flex;
  flex-direction: column;
  gap: $spacing-24;
}

.repositoryStackTitlesBlock_row {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-10 $spacing-16;
  align-items: center;
}

.repositoryStackTitlesBlock_label {
  font-size: $font-size-md;
  color: $color-fg-2;
}

.repositoryStackTitlesBlock_chevron {
  margin-left: $spacing-4;
  color: $color-fg-dim;
}

.repositoryStackTitlesBlock_note {
  min-width: 0;
  font-size: $font-size-sm;
  color: $color-fg-dim;
}
</style>

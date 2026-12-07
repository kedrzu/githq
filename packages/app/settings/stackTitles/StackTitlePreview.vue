<!-- The preview of stack titles (`Stack titles / Preview`, T32–T35): "Preview" and what it is for, two title fields ("Pull request 1", "Pull request 2", filled with the Offline queue example) and, under a rule, their stack exactly as a list shows it — the list's own stack entry (`StackRow`, expanded) and rows (`ItemRow`, inside it) — named by the real `describeStack` under `convention` as it is typed: with the switch off, full titles and the stack named by the first. A sample: its rows open nothing and offer no Merge or Open on GitHub (`ItemRow`'s `sample`); its chevron folds it, as in a list. On a phone (`phone`, MB278) a group at a phone's margins, the rows the phone's own. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { computed, ref, useId } from 'vue';

import TextField from '@/components/TextField.vue';
import ItemRow from '@/lists/ItemRow.vue';
import type { ItemProperty } from '@/lists/ItemProperty.js';
import StackRow from '@/lists/StackRow.vue';
import type { StackTitleConvention } from '@/store/stacks/StackTitleConvention.js';

import { buildPreviewStack, PREVIEW_LOGIN } from './buildPreviewStack.js';
import * as l from './StackTitlePreview.loc.js';

/** What the preview's rows show, as a list showing its default columns would: the state, the size and the age. */
const PROPERTIES: readonly ItemProperty[] = ['status', 'size', 'updated'];

const props = defineProps<{
  convention: StackTitleConvention;
  /** In a phone's Settings: a group at a phone's margins. */
  phone?: boolean;
}>();

const t = useTranslate();
const id = useId();
const now = Date.now();
const first = ref(t(l.firstSample));
const second = ref(t(l.secondSample));
const expanded = ref(true);

const stack = computed(() =>
  buildPreviewStack({ titles: [first.value, second.value], convention: props.convention, now }),
);
const opened = computed(() => stack.value.pullRequests.find(pr => pr.id === stack.value.open) ?? null);
</script>

<template>
  <section
    :class="[css.stackTitlePreview, phone && css.stackTitlePreview_phone]"
    :aria-labelledby="`${id}-title`"
  >
    <div :class="css.stackTitlePreview_head">
      <h3
        :id="`${id}-title`"
        :class="css.stackTitlePreview_title"
      >
        {{ t(l.title) }}
      </h3>
      <p :class="css.stackTitlePreview_description">{{ t(l.description) }}</p>
      <TextField
        v-model="first"
        :label="t(l.first)"
      />
      <TextField
        v-model="second"
        :label="t(l.second)"
      />
    </div>
    <!-- A sample of a list: nothing in it opens or takes focus; its chevron folds it, as a list's does. -->
    <div :class="css.stackTitlePreview_list">
      <StackRow
        :stack="stack"
        :properties="PROPERTIES"
        :now="now"
        :expanded="expanded"
        @toggle="expanded = !expanded"
      />
      <ItemRow
        v-for="pullRequest in expanded ? stack.pullRequests : []"
        :key="pullRequest.id"
        :item="pullRequest"
        :parent="opened"
        :properties="PROPERTIES"
        :viewer-login="PREVIEW_LOGIN"
        :now="now"
        :in-stack="stack.description.name"
        sample
      />
    </div>
  </section>
</template>

<style lang="scss" module="css">
.stackTitlePreview {
  display: flex;
  flex-direction: column;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
}

.stackTitlePreview_head {
  display: flex;
  flex-direction: column;
  gap: $spacing-12;
  padding: $spacing-12 $spacing-14 $spacing-14;
}

.stackTitlePreview_title {
  font-size: $font-size-row-title;
  font-weight: $font-weight-medium;
}

.stackTitlePreview_description {
  margin-top: -$spacing-6;
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-2;
}

.stackTitlePreview_list {
  padding: $spacing-6 0 $spacing-8;
  margin: 0 $spacing-14;
  border-top: 1px solid $color-border;
}

// MB278: a group at a phone's margins, its rule edge to edge.
.stackTitlePreview.stackTitlePreview_phone {
  border: none;
  border-radius: 0;

  .stackTitlePreview_head {
    padding: $spacing-12 $spacing-16 $spacing-16;
  }

  .stackTitlePreview_title {
    font-size: $font-size-sm;
    color: $color-fg-dim;
  }

  .stackTitlePreview_description {
    font-size: $font-size-md;
    color: $color-fg-dim;
  }

  .stackTitlePreview_list {
    margin: 0;
  }
}
</style>

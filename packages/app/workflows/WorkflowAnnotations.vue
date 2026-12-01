<!-- A job's annotations above its log or what stands in for it (actions W57, W58, W65; `Workflow / Annotations` in the design): each failure (a red circle-x) and warning (an amber triangle), its title in bold before its message when GitHub gives one, at a readable width, in the order given (failures first). Notices never reach it. More than three show the first three and "Show N more", which lists the rest in place: none is hidden for good. -->
<script lang="ts" setup>
import type { WorkflowJobAnnotation } from '@githq/github/readCheckRunAnnotations.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { ChevronDown, CircleX, TriangleAlert } from 'lucide-vue-next';
import { computed, ref } from 'vue';

import Button from '@/components/Button.vue';

import * as l from './WorkflowAnnotations.loc.js';

const props = defineProps<{
  /** Failures before warnings, as the log pane's model orders them. */
  annotations: readonly WorkflowJobAnnotation[];
}>();

/** How many show before "Show N more", so the log's first lines stay in view. */
const CAP = 3;

const t = useTranslate();

const expanded = ref(false);

const shown = computed(() =>
  expanded.value || props.annotations.length <= CAP ? props.annotations : props.annotations.slice(0, CAP),
);
const hiddenCount = computed(() => props.annotations.length - shown.value.length);
</script>

<template>
  <section
    v-if="annotations.length > 0"
    :class="css.workflowAnnotations"
    :aria-label="t(l.annotations)"
    tid="workflow-annotations"
  >
    <ul :class="css.workflowAnnotations_list">
      <li
        v-for="(annotation, index) in shown"
        :key="index"
        :class="css.workflowAnnotations_annotation"
        :data-level="annotation.level"
        tid="workflow-annotation"
      >
        <span :class="css.workflowAnnotations_iconCell">
          <component
            :is="annotation.level === 'failure' ? CircleX : TriangleAlert"
            :class="[css.workflowAnnotations_icon, css[`workflowAnnotations_icon_${annotation.level}`]]"
            aria-hidden="true"
          />
        </span>
        <span :class="css.workflowAnnotations_copy">
          <span :class="css.workflowAnnotations_level">{{ t(l[annotation.level]) }}</span>
          <strong
            v-if="annotation.title"
            :class="css.workflowAnnotations_title"
            >{{ annotation.title }}</strong
          >
          <span :class="css.workflowAnnotations_message">{{ annotation.message }}</span>
        </span>
      </li>
    </ul>
    <span
      v-if="hiddenCount > 0"
      :class="css.workflowAnnotations_more"
    >
      <Button
        variant="link"
        tone="accent"
        size="sm"
        tid="workflow-annotations-more"
        @click="expanded = true"
      >
        {{ t(l.showMore, { count: hiddenCount }) }}
        <ChevronDown aria-hidden="true" />
      </Button>
    </span>
  </section>
</template>

<style lang="scss" module="css">
// The width a line of text stays readable at.
$readable-width: 720px;
$icon-size: 14px;

.workflowAnnotations {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: $spacing-10;
  max-height: 40vh;
  padding: $spacing-12 $spacing-14;
  overflow-y: auto;
  border-bottom: 1px solid $color-border;
}

.workflowAnnotations_list {
  display: flex;
  flex-direction: column;
  gap: $spacing-10;
  padding: 0;
  margin: 0;
  list-style: none;
}

.workflowAnnotations_annotation {
  display: flex;
  gap: $spacing-8;
  max-width: $readable-width;
  font-size: $font-size-md;
  line-height: 1.45;
  color: $color-fg;
}

// As tall as the first line, the icon centred on it.
.workflowAnnotations_iconCell {
  display: flex;
  flex: none;
  align-items: center;
  height: 1.45em;
}

.workflowAnnotations_icon {
  width: $icon-size;
  height: $icon-size;
}

.workflowAnnotations_icon_failure {
  color: $color-red;
}

.workflowAnnotations_icon_warning {
  color: $color-amber;
}

.workflowAnnotations_copy {
  display: flex;
  flex-direction: column;
  gap: $spacing-2;
  min-width: 0;
}

.workflowAnnotations_level {
  @include visually-hidden;
}

.workflowAnnotations_title {
  font-weight: $font-weight-semibold;
}

// A reporter's message keeps its lines; a long token wraps rather than widening the pane.
.workflowAnnotations_message {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

// Under the messages, past the icons' column.
.workflowAnnotations_more {
  padding-left: $icon-size + $spacing-8;
}
</style>

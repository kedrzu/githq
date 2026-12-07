<!-- The review's header (D24, `Review / Header`): back, then two lines — the repository and, in a stack, a button with the stack's name opening the command menu on its Stack tab (⌘J); the pull request's state, number and title (its own part in a stack named by the convention, so the stack's name shows once), followed in a stack by its place (`ReviewStackPlace`). When the line runs out of room the place gives way first, showing a window of the stack around the pull request one place fewer at a time (`getStackWindows`, measured as the list toolbar is), down to the pull request alone; only then is the title cut. It keeps 24 px before the controls: the way through the list it was opened from, shown once it is known (`K`/`J`, "2 / 4", D16; no "2 / 4" in a stack, whose squares say where it is), the view options, under a button naming what's on (split or unified, whitespace hidden, for every pull request: D4, D14), comments in collapsed files and the two columns among them (D13, D26), the columns' toggles beside them (D31), and github.com. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Columns2,
  Github,
  GitPullRequest,
  Layers,
  PanelLeft,
  PanelRight,
  Rows2,
} from 'lucide-vue-next';
import { computed, onMounted, shallowRef, useTemplateRef, watch } from 'vue';

import {
  goToStackPullRequest,
  openOnGitHub,
  toggleConversation,
  toggleFileList,
} from '@/commands/definitions/index.js';
import { formatAriaKeyShortcuts } from '@/commands/formatAriaKeyShortcuts.js';
import { keyOf } from '@/commands/keyOf.js';
import Button from '@/components/Button.vue';
import IconButton from '@/components/IconButton.vue';
import Kbd from '@/components/Kbd.vue';
import Popover from '@/components/Popover.vue';
import SegmentedTabs from '@/components/SegmentedTabs.vue';
import type { SegmentedTabsOption } from '@/components/SegmentedTabs.vue';
import Switch from '@/components/Switch.vue';
import type { ItemReference } from '@/item/itemRoutes.js';
import ItemWalkStepper from '@/item/ItemWalkStepper.vue';
import type { ItemWalkPosition } from '@/item/useItemWalk.js';
import type { Item } from '@/store/ItemTypes.js';
import { getPullRequestKind } from '@/lists/utils/getPullRequestKind.js';
import type { StackDescription } from '@/store/stacks/describeStack.js';
import { getStackMemberTitle } from '@/store/stacks/getStackMemberTitle.js';

import type { DiffLayout } from './diff/buildDiffRows.js';
import * as l from './ReviewHeader.loc.js';
import ReviewStackPlace from './ReviewStackPlace.vue';
import ReviewToggle from './ReviewToggle.vue';
import { getStackWindows } from './utils/getStackWindows.js';

const props = defineProps<{
  reference: ItemReference;
  /** The pull request's row, once known. */
  item: Item | null;
  githubUrl: string;
  /** Where it is in the list it was opened from; `null` outside one, with no way through to show. */
  position: ItemWalkPosition | null;
  /** The stack the pull request is in (`useItemStack`); `null` outside one. */
  stack: StackDescription | null;
}>();

const emit = defineEmits<{
  back: [];
  previous: [];
  next: [];
  /** The stack's name, its icon or a chevron clicked: open the command menu on the Stack tab. */
  openStack: [];
}>();

const layout = defineModel<DiffLayout>('layout', { required: true });
const hideWhitespace = defineModel<boolean>('hideWhitespace', { required: true });
const fileListHidden = defineModel<boolean>('fileListHidden', { required: true });
const conversationShown = defineModel<boolean>('conversationShown', { required: true });
const threadsInCollapsed = defineModel<boolean>('threadsInCollapsed', { required: true });

const t = useTranslate();

const state = computed(() => {
  const { item } = props;
  // Before its row is known it looks open, and says only what it is.
  if (item?.kind !== 'pullRequest') {
    return { icon: GitPullRequest, tone: 'open', label: t(l.pullRequest) };
  }

  const { icon, tone } = getPullRequestKind(item);
  return { icon, tone, label: t(l[`${tone}PullRequest`]) };
});
const fileListShown = computed({
  get: () => !fileListHidden.value,
  set: shown => {
    fileListHidden.value = !shown;
  },
});
const layoutOptions = computed((): SegmentedTabsOption<DiffLayout>[] => [
  { value: 'split', label: t(l.split), icon: Columns2 },
  { value: 'unified', label: t(l.unified), icon: Rows2 },
]);

/** The title the header shows: in a stack, the pull request's own part of it. */
const title = computed(() => {
  const { item, stack } = props;
  if (!item?.title) {
    return null;
  }

  return stack && item.kind === 'pullRequest' ? getStackMemberTitle(stack.name, item) : item.title;
});
/** The stack with the pull request reviewed in it: where its place is drawn. */
const place = computed(() => {
  const { item, stack } = props;
  if (!item || !stack) {
    return null;
  }

  const current = stack.pips.findIndex(pip => pip.kind !== 'missing' && pip.pullRequest.id === item.id);
  return {
    stack,
    currentId: item.id,
    windows: current === -1 ? [] : getStackWindows(stack.pips.length, current),
  };
});
/** Which of the place's windows fits, from the whole stack (0); the whole stack until it has been measured. */
const windowIndex = shallowRef(0);
const shownWindow = computed(() => {
  const windows = place.value?.windows ?? [];
  return windows[Math.min(windowIndex.value, windows.length - 1)];
});

const heading = useTemplateRef<HTMLElement>('heading');
const line = useTemplateRef<HTMLElement>('line');
const titleText = useTemplateRef<HTMLElement>('titleText');
const placeSlot = useTemplateRef<HTMLElement>('placeSlot');
const measure = useTemplateRef<HTMLElement>('measure');
let frame = 0;

// Measured while a place is drawn: as the header's width changes, as the measured places do (once their fonts load) and
// as the title does.
watch(
  [heading, measure, titleText],
  (elements, _, onCleanup) => {
    if (!heading.value || !measure.value) {
      return;
    }

    // A frame later: what `fit` changes resizes what is observed, which must not happen within the observer's turn.
    const observer = new ResizeObserver(scheduleFit);
    for (const element of elements) {
      if (element) {
        observer.observe(element);
      }
    }
    onCleanup(() => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    });
  },
  { flush: 'post' },
);
// A title cut stays as wide while its text changes, or its font loads; a new stack measures the same as the last one.
watch([title, place], scheduleFit, { flush: 'post' });

onMounted(() => {
  void document.fonts.ready.then(scheduleFit);
});

function scheduleFit() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(fit);
}

/**
 * The largest window of the stack whose place fits on the title's line beside the whole title; the last one, the pull
 * request alone, when none does, the title then cut to the room left.
 */
function fit() {
  if (!heading.value || !line.value || !titleText.value || !placeSlot.value || !measure.value) {
    return;
  }

  const gap = Number.parseFloat(getComputedStyle(line.value).columnGap) || 0;
  // The line as wide as it is with the whole title and without its place.
  const beside =
    line.value.getBoundingClientRect().width -
    placeSlot.value.getBoundingClientRect().width -
    gap +
    (titleText.value.scrollWidth - titleText.value.clientWidth);
  const padding = Number.parseFloat(getComputedStyle(placeSlot.value).paddingLeft) || 0;
  const room = heading.value.clientWidth - beside - gap - padding;
  const widths = [...measure.value.children].map(element => element.getBoundingClientRect().width);
  const fitting = widths.findIndex(width => width <= room + 0.5);
  windowIndex.value = fitting === -1 ? Math.max(widths.length - 1, 0) : fitting;
}
</script>

<template>
  <header :class="css.reviewHeader">
    <IconButton
      :icon="ArrowLeft"
      :label="t(l.back)"
      @click="emit('back')"
    />
    <div
      ref="heading"
      :class="css.reviewHeader_heading"
    >
      <div :class="css.reviewHeader_path">
        <span :class="css.reviewHeader_repository">{{ reference.owner }}/{{ reference.name }}</span>
        <template v-if="stack">
          <ChevronRight
            :class="css.reviewHeader_crumb"
            aria-hidden="true"
          />
          <button
            type="button"
            :class="css.reviewHeader_stack"
            :aria-keyshortcuts="formatAriaKeyShortcuts(keyOf(goToStackPullRequest))"
            @click="emit('openStack')"
          >
            <Layers
              :class="css.reviewHeader_stackIcon"
              aria-hidden="true"
            />
            <span :class="css.reviewHeader_stackName">{{ stack.name.title }}</span>
          </button>
        </template>
      </div>
      <div
        ref="line"
        :class="css.reviewHeader_line"
      >
        <component
          :is="state.icon"
          :class="[css.reviewHeader_state, css[`reviewHeader_state_${state.tone}`]]"
          role="img"
          :aria-label="state.label"
        />
        <span :class="css.reviewHeader_number">#{{ reference.number }}</span>
        <h1
          v-if="title"
          ref="titleText"
          :class="css.reviewHeader_title"
        >
          {{ title }}
        </h1>
        <div
          v-if="place"
          ref="placeSlot"
          :class="css.reviewHeader_placeSlot"
        >
          <ReviewStackPlace
            :stack="place.stack"
            :current-id="place.currentId"
            :window="shownWindow"
            @open-stack="emit('openStack')"
          />
        </div>
      </div>
      <!-- Every window of the place, measured: none shown, none reachable. -->
      <div
        v-if="place"
        :class="css.reviewHeader_measure"
        aria-hidden="true"
        inert
      >
        <div
          ref="measure"
          :class="css.reviewHeader_measureRow"
        >
          <ReviewStackPlace
            v-for="(window, index) in place.windows"
            :key="index"
            :stack="place.stack"
            :current-id="place.currentId"
            :window="window"
          />
        </div>
      </div>
    </div>
    <div :class="css.reviewHeader_controls">
      <ItemWalkStepper
        v-if="position"
        :position="position"
        :position-hidden="stack !== null"
        :previous-label="t(l.previousPullRequest)"
        :next-label="t(l.nextPullRequest)"
        @previous="emit('previous')"
        @next="emit('next')"
      />
      <Popover
        :label="t(l.viewOptions)"
        align="end"
        flush
      >
        <template #trigger>
          <Button
            variant="outline"
            size="sm"
            :icon="layout === 'split' ? Columns2 : Rows2"
          >
            {{ layout === 'split' ? t(l.split) : t(l.unified) }}
            <span
              v-if="hideWhitespace"
              :class="css.reviewHeader_whitespace"
              >· {{ t(l.whitespaceHidden) }}</span
            >
            <ChevronDown
              :class="css.reviewHeader_open"
              aria-hidden="true"
            />
          </Button>
        </template>
        <div :class="css.reviewHeader_options">
          <div :class="css.reviewHeader_section">
            <span :class="css.reviewHeader_label">{{ t(l.layout) }}</span>
            <SegmentedTabs
              v-model="layout"
              :label="t(l.layout)"
              :options="layoutOptions"
            />
          </div>
          <hr :class="css.reviewHeader_rule" />
          <label :class="css.reviewHeader_switch">
            {{ t(l.hideWhitespace) }}
            <Switch
              v-model="hideWhitespace"
              :label="t(l.hideWhitespace)"
            />
          </label>
          <label :class="css.reviewHeader_switch">
            {{ t(l.commentsInCollapsed) }}
            <Switch
              v-model="threadsInCollapsed"
              :label="t(l.commentsInCollapsed)"
            />
          </label>
          <label :class="css.reviewHeader_switch">
            {{ t(l.fileList) }}
            <span :class="css.reviewHeader_switchEnd">
              <Kbd :keys="keyOf(toggleFileList)" />
              <Switch
                v-model="fileListShown"
                :label="t(l.fileList)"
              />
            </span>
          </label>
          <label :class="css.reviewHeader_switch">
            {{ t(l.conversation) }}
            <span :class="css.reviewHeader_switchEnd">
              <Kbd :keys="keyOf(toggleConversation)" />
              <Switch
                v-model="conversationShown"
                :label="t(l.conversation)"
              />
            </span>
          </label>
          <p :class="css.reviewHeader_note">{{ t(l.keptNote) }}</p>
        </div>
      </Popover>
      <div :class="css.reviewHeader_panels">
        <ReviewToggle
          :icon="PanelLeft"
          :label="t(l.fileList)"
          :pressed="fileListShown"
          :kbd="keyOf(toggleFileList)"
          panel
          @click="fileListShown = !fileListShown"
        />
        <ReviewToggle
          :icon="PanelRight"
          :label="t(l.conversation)"
          :pressed="conversationShown"
          :kbd="keyOf(toggleConversation)"
          panel
          @click="conversationShown = !conversationShown"
        />
      </div>
      <IconButton
        :icon="Github"
        :label="t(openOnGitHub.title)"
        :kbd="keyOf(openOnGitHub)"
        :keyshortcuts="formatAriaKeyShortcuts(keyOf(openOnGitHub))"
        :link="githubUrl"
        target="_blank"
        rel="noopener noreferrer"
      />
    </div>
  </header>
</template>

<style lang="scss" module="css">
.reviewHeader {
  display: flex;
  flex: none;
  gap: $spacing-10;
  align-items: center;
  height: $review-header-height;
  padding: 0 $spacing-12 0 $spacing-14;
  border-bottom: 1px solid $color-border;
}

// Takes the room the controls leave: the place follows the title, and what is cut is cut at its end.
.reviewHeader_heading {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.reviewHeader_path {
  display: flex;
  gap: $spacing-4;
  align-items: center;
  min-width: 0;
  font-size: $font-size-xs;
  color: $color-fg-2;
}

.reviewHeader_repository {
  flex: none;
}

.reviewHeader_crumb {
  flex: none;
  width: 12px;
  height: 12px;
  color: $color-fg-3;
}

// A whole 24 px target over a line of 18: the lines keep their own spacing.
.reviewHeader_stack {
  display: flex;
  gap: $spacing-6;
  align-items: center;
  min-width: 0;
  height: 24px;
  padding: 0 $spacing-6;
  margin: -3px 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: 5px;

  @include focus-ring;

  &:hover {
    color: $color-fg;
    background: $color-bg-3;
  }
}

.reviewHeader_stackIcon {
  flex: none;
  width: 12px;
  height: 12px;
  color: $color-fg-3;
}

.reviewHeader_stackName {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

// As wide as what it holds, so it measures the title and the place it shows.
.reviewHeader_line {
  display: flex;
  gap: $spacing-6;
  align-items: center;
  width: fit-content;
  max-width: 100%;
  font-size: $font-size-lg;
  font-weight: $font-weight-medium;
}

.reviewHeader_state {
  flex: none;
  width: 14px;
  height: 14px;

  @include item-kind-tones;
}

.reviewHeader_number {
  flex: none;
  color: $color-fg-dim;
}

.reviewHeader_title {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-size: inherit;
  font-weight: inherit;
  color: $color-fg;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reviewHeader_placeSlot {
  display: flex;
  flex: none;
  padding-left: $spacing-6;
}

.reviewHeader_measure {
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  height: 0;
  overflow: hidden;
  visibility: hidden;
}

.reviewHeader_measureRow {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: max-content;
}

// 24 px after what the heading holds at the least: 10 of the header's gap and these 14.
.reviewHeader_controls {
  display: flex;
  flex: none;
  gap: $spacing-10;
  align-items: center;
  margin-left: $spacing-14;
}

.reviewHeader_whitespace {
  color: $color-fg-dim;
}

.reviewHeader_open {
  width: 12px;
  height: 12px;
  margin-left: $spacing-2;
  color: $color-fg-3;
  vertical-align: -2px;
}

.reviewHeader_options {
  display: flex;
  flex-direction: column;
  width: 300px;
  padding: $spacing-6 0;
}

.reviewHeader_section {
  display: flex;
  flex-direction: column;
  gap: $spacing-8;
  padding: $spacing-8 $spacing-12;
}

.reviewHeader_label {
  font-size: $font-size-2xs;
  font-weight: $font-weight-medium;
  color: $color-fg-dim;
}

.reviewHeader_rule {
  width: 100%;
  height: 1px;
  margin: 0;
  background: $color-border;
  border: 0;
}

.reviewHeader_switch {
  display: flex;
  gap: $spacing-10;
  align-items: center;
  justify-content: space-between;
  padding: $spacing-10 $spacing-12;
  font-size: $font-size-sm;
  color: $color-fg;
  cursor: pointer;
}

.reviewHeader_switchEnd {
  display: flex;
  gap: $spacing-8;
  align-items: center;
}

.reviewHeader_panels {
  display: flex;
  flex: none;
  gap: $spacing-2;
  padding: $spacing-2;
  border: 1px solid $color-border;
  border-radius: 6px;
}

.reviewHeader_note {
  padding: $spacing-8 $spacing-12 $spacing-4;
  margin: 0;
  font-size: $font-size-2xs;
  color: $color-fg-dim;
  border-top: 1px solid $color-border;
}
</style>

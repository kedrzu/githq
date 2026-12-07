<!-- The screen of a project not tracked (J4, CH37): what concerns the user, the only part of it githq has — its group shown even when empty, with its count — then quiet lines saying so: the summary, and the caller's lines on where the rest is, pointing to Settings, the only place tracking starts (D15). On a phone its header is the phone's top bar with the project's name (mobile D14). -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { ArrowUpRight, SquareKanban } from 'lucide-vue-next';
import { computed } from 'vue';

import { PhoneLayout } from '@/shell/PhoneLayout.js';
import PhoneTopBar from '@/shell/PhoneTopBar.vue';
import { WINDOW_DRAG_REGION } from '@/shell/windowControls.js';
import Button from '@/components/Button.vue';
import ItemCard from '@/lists/ItemCard.vue';
import type { ItemProperty } from '@/lists/ItemProperty.js';
import ItemRow from '@/lists/ItemRow.vue';
import type { ListContextMenuProps, ListedItems, ListGroup, ListRow } from '@/lists/ListTypes.js';
import ListView from '@/lists/ListView.vue';
import StackRow from '@/lists/StackRow.vue';
import type { Item } from '@/store/ItemTypes.js';

import NotTrackedChip from './NotTrackedChip.vue';
import * as l from './UntrackedView.loc.js';

const props = withDefaults(
  defineProps<{
    /** The project's title. */
    name: string;
    /** Dim text after the name. */
    meta: string;
    githubUrl: string;
    /** What concerns the user, as listed. */
    rows: readonly ListRow<Item>[];
    /** The first line: what githq has of it. */
    summary: string;
    properties: readonly ItemProperty[];
    /** The signed-in user. */
    viewerLogin: string;
    /** Epoch ms the rows' ages are counted to. */
    now: number;
    /** The item opened over the list, in the panel. */
    openedId?: string | null;
    /** The user has an edit of the item on its way (`ListView`). */
    isEdited?: (id: string) => boolean;
    /** What was just undone of an item's edits, by its id. */
    undone?: ReadonlyMap<string, string>;
  }>(),
  {
    openedId: null,
    isEdited: () => false,
    undone: () => new Map(),
  },
);

const emit = defineEmits<{
  open: [id: string];
  /** Enter on the opened item's row: it expands to its page. */
  expand: [id: string];
  /** `⇧Enter` on a row not open: it opens straight on its page. */
  fullScreen: [id: string];
  listed: [listed: ListedItems];
}>();

/** The selected item's id. */
const selectedId = defineModel<string | null>('selectedId', { default: null });
/** The items edited together (`x`). */
const checkedIds = defineModel<readonly string[]>('checkedIds', { default: () => [] });

defineSlots<{
  /** The entries of a row's context menu (`ListView`'s `contextMenu`). */
  contextMenu?(props: ListContextMenuProps): unknown;
  /** The lines after the summary: where the rest is, and a link to Settings to track it. */
  others(): unknown;
}>();

const t = useTranslate();
const phone = useService(PhoneLayout);

// Shown with its count even when empty (CH37): the lines under it say why.
const groups = computed((): ListGroup<Item>[] => [
  { key: 'concerns', label: t(l.concernsYou), arrived: true, droppable: false, quietWhenEmpty: true, rows: props.rows },
]);
</script>

<template>
  <div :class="css.untrackedView">
    <PhoneTopBar
      v-if="phone.active"
      :title="name"
    />
    <header
      v-else
      :class="css.untrackedView_header"
      v-bind="WINDOW_DRAG_REGION"
    >
      <SquareKanban
        :class="css.untrackedView_headerIcon"
        aria-hidden="true"
      />
      <h1 :class="css.untrackedView_title">{{ name }}</h1>
      <span :class="css.untrackedView_meta">{{ meta }}</span>
      <NotTrackedChip />
      <span :class="css.untrackedView_spacer" />
      <Button
        variant="ghost"
        size="sm"
        :icon="ArrowUpRight"
        :link="githubUrl"
        target="_blank"
      >
        {{ t(l.openOnGitHub) }}
      </Button>
    </header>

    <div
      :class="css.untrackedView_body"
      :data-route-scroll="`untracked:${githubUrl}`"
    >
      <ListView
        v-model:selected-id="selectedId"
        v-model:checked-ids="checkedIds"
        :scroll-key="`untracked:${githubUrl}`"
        :groups="groups"
        layout="list"
        :opened-id="openedId"
        :is-edited="isEdited"
        :get-url="item => item.url"
        @open="emit('open', $event)"
        @expand="emit('expand', $event)"
        @full-screen="emit('fullScreen', $event)"
        @listed="emit('listed', $event)"
      >
        <template #row="{ entry, parent, checked, halfChecked, stack, stackMarker, memberOf, expanded, toggleStack }">
          <StackRow
            v-if="stack"
            :stack="stack"
            :properties="properties"
            :now="now"
            :checked="checked"
            :half-checked="halfChecked"
            :expanded="expanded"
            :opened-id="openedId"
            @toggle="toggleStack"
          />
          <ItemRow
            v-else
            :item="entry.value"
            :parent="parent?.value"
            :properties="properties"
            :viewer-login="viewerLogin"
            :now="now"
            :checked="checked"
            :undone="undone.get(entry.id)"
            :in-stack="memberOf?.description.name"
            :stack="stackMarker"
          />
        </template>
        <template #card="{ entry, checked }">
          <ItemCard
            :item="entry.value"
            :properties="properties"
            :viewer-login="viewerLogin"
            :now="now"
            :checked="checked"
          />
        </template>
        <template
          v-if="$slots.contextMenu"
          #contextMenu="menu"
        >
          <slot
            name="contextMenu"
            v-bind="menu"
          />
        </template>
      </ListView>

      <section
        :class="css.untrackedView_rest"
        :aria-label="t(l.notTracking, { name })"
      >
        <p :class="css.untrackedView_summary">{{ summary }}</p>
        <slot name="others" />
      </section>
    </div>
  </div>
</template>

<style lang="scss" module="css">
.untrackedView {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.untrackedView_header {
  @include list-header;
}

.untrackedView_headerIcon {
  flex: none;
  width: 15px;
  height: 15px;
  color: $color-fg-2;
}

.untrackedView_title {
  font-size: $font-size-lg;
  font-weight: $font-weight-semibold;
  white-space: nowrap;
}

.untrackedView_meta {
  font-size: $font-size-sm;
  color: $color-fg-dim;
  white-space: nowrap;
}

.untrackedView_spacer {
  flex: 1;
}

// The few rows that concern the user, then the lines under them, scrolled together.
.untrackedView_body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.untrackedView_rest {
  display: flex;
  flex-direction: column;
  gap: $spacing-6;
  padding: 20px 20px $spacing-24;
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-dim;
}

.untrackedView_summary {
  color: $color-fg-2;
}

// Over the `link` button's own colour: the one way on from here, as J4 draws it.
.untrackedView_rest a {
  color: $color-accent;
}
</style>

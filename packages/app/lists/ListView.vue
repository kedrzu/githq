<!-- The body of every list (D9) — my work, a repository, a project — as List or Board, over groups its owner built. List: each group a section with its header (collapsible) and rows; a group still on its way shows its header with "…" and three ghost rows where its rows will land, and with no group arrived at all a full screen of ghosts stands instead (`StillArriving`, first run and loading D8, G16, G17). Board: each group a column with its head and count, cards top to bottom; a column still on its way has its head without a count over ghost cards (D17, ES30). With nothing listed and not even the groups known (`groupsArriving`), a full screen of ghost rows, or on the board ghost columns (D17, ES29). Rows arriving fade in over their ghosts (D9); later a row or card that comes or goes (a sync, an edit, more loaded) fades in or out and the rest slide into place, while the app's animations play (`MotionList`); another place (`scrollKey`) shows at once. Rows and cards are the owner's (`row`, `card` slots), and so is what follows a group (`groupFooter`), what stands in place of a group's ghosts when it can't arrive now (`arriving`, D6) and, in the list, all of them (`end`, told how many rows are on screen); the list draws them, their selection and the keys, and says whether a group is collapsed (`someCollapsed`). The selected entry is kept by key: when the list changes under it (a sync, an edit) it stays on its entry, follows its item into another group, or moves to the neighbour when its item leaves. `j`/`k` or ↓/↑ move it — on the board within the column, ←/→ to the next column — Enter or a click opens it (an opened item follows the selection), Enter again on the opened one's row expands it (`expand`), `⇧Enter` on any other opens it straight full screen (`fullScreen`) — on the opened one's row it is the opened item's own —, `o` opens it on GitHub, `⇧M` the merge panel for a pull request the viewer may merge, the selected one while nothing is checked or the one checked alone, never several (merging D9) — as its row's "Merge" and its context menu do — and once the merge is sent it is unchecked and the selection moves on to the next row (PM32a). `x` adds it to the items edited together (or takes it out), `⇧↓`/`⇧↑` (`⇧J`/`⇧K`) move on adding, Escape empties them. Right-clicking an entry opens its owner's context menu (`contextMenu`, L1–L4) for the items edited together when it is one of them, else for it alone, which it selects; elsewhere the browser's own menu shows. On a phone, a row of a list with a context menu swipes left — by touch or a pen, never from the screen's left edge — to reveal its Status, Assign and Close at its right end (`RowSwipeActions`, `useRowSwipe`, mobile D27), one row at a time, a stack's entry not; a tap elsewhere closes it, opening nothing. Selecting several there (`PhoneLayout.selecting`, mobile D28, MB117) each row has a checkbox at its left, named by the row, and a checked row is a rounded surface in the accent's outline; a tap toggles a row — a stack's entry all its pull requests — opening nothing, and no row swipes. Items checked there any other way (a hardware keyboard's `x`, a toast's request for the failed ones) start it; it publishes how many are checked, Escape leaves it, leaving empties them, and the list going leaves it. On the board an entry its owner lets move is dragged to another column or moved with `⇧←`/`⇧→`: `move` asks the owner to set the column's value of each item it moves — a stack's card all its pull requests, and only when each may move (D3). A stack's entry (a row with `stack`, D2, D3) stands for its pull requests in its group — a share of the stack's open ones when they are spread over groups (D16), never the others: collapsed until expanded — a chevron in its gutter, `→`/`←`, `←` on one of its rows selecting it — for the session and in every list (`ExpandedStacks`, D10); Enter opens the pull request it names (D9), and `j`/`k` walk the same steps with an item open or not (D26): a collapsed entry is one step, an expanded one a step and each of its rows another; `x` and the context menu take all its pull requests (D20), and `⇧J`/`⇧K` cross it in one step adding them all — an expanded one row by row — the entry half marked while only some of them are taken (`halfChecked`). Under a filter its rows not matching are de-emphasised (`ListStack.unmatched`, SP25). Stacks' entries may be nested under a row (`ListRow.stacks`, my work's stacks closing an assigned issue: D12, D23): in the list a lone one makes the row its header — the row takes the stack's chevron, `→`/`←` and expanded state, its pull requests are the row's rows, on a rail; Enter and `x` are the row's own item's — while two or more are entries one step in, each with its pull requests on a rail below it; on the board each is a nested card. On the board it is one card (SP26, SP27), `j`/`k` stepping over it as over any: expanded — its chevron, or Space, as ←/→ step between columns there — it lists its pull requests inside it (the owner's card draws them, from `expanded`, `selectedMember`, `toggleStack` and `openMember`), each a step after the card. The list hands over what it shows as `listed` — all its items, a stack's pull requests one by one, collapsed or not, and the steps an opened item takes — and an item opened inside a collapsed entry keeps the entry selected. An opened item leaving the list through the user's own edit moves the selection on, and the next one opens in its place; leaving any other way (a sync, a filter) it stays open with no row selected, and the next step goes to where it stood. With nothing checked and no item open, the command menu and the keys act on the selected row, with the actions of its context menu. While an item is open over the list, an entry that can't open there (`canOpenOver`, a project's draft) is passed over by the keys and by every move of the list's own, as if it weren't there, and a click still opens it. An Undo of a close brings the cursor, and an open panel, back to the undone item (`useItemList`, D29). -->
<script lang="ts" setup generic="T">
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { injectContext, provideContext } from '@nzyme/vue-utils/context.js';
import { ChevronDown, ChevronRight } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, useTemplateRef, watch } from 'vue';

import { bindCommand } from '@/commands/bindCommand.js';
import type { BoundCommand, CommandSubject } from '@/commands/CommandTypes.js';
import * as definitions from '@/commands/definitions/index.js';
import type { AnyAppCommand } from '@/commands/defineAppCommand.js';
import { keyOf } from '@/commands/keyOf.js';
import { useCommands } from '@/commands/useCommands.js';
import { PULL_REQUEST_COMMANDS, usePullRequestCommands } from '@/commands/usePullRequestCommands.js';
import Button from '@/components/Button.vue';
import Checkbox from '@/components/Checkbox.vue';
import ContextMenu from '@/components/ContextMenu.vue';
import MotionList from '@/components/MotionList.vue';
import NothingThere from '@/components/NothingThere.vue';
import StillArriving from '@/components/StillArriving.vue';
import { usePullRequestVerdicts } from '@/item/usePullRequestVerdict.js';
import { ItemNavigation } from '@/item/ItemNavigation.js';
import { formatShortReference } from '@/item/itemRoutes.js';
import { isAutoMergeAllowed } from '@/merge/isAutoMergeAllowed.js';
import { RepositoryStore } from '@/repos/RepositoryStore.js';
import { MergeContext } from '@/merge/MergeContext.js';
import { getStackMerge } from '@/merge/stack/getStackMerge.js';
import { getStackMergeEnd } from '@/merge/stack/getStackMergeEnd.js';
import { Browser } from '@/services/Browser.js';
import { PhoneLayout } from '@/shell/PhoneLayout.js';
import { ItemOverlay } from '@/store/ItemOverlay.js';
import { ItemStore } from '@/store/ItemStore.js';
import type { StackDescription } from '@/store/stacks/describeStack.js';
import { followSelection } from '@/utils/followSelection.js';
import { takeFocusOffControl } from '@/utils/takeFocusOffControl.js';

import { ExpandedStacks } from './ExpandedStacks.js';
import ListGroupMarker from './ListGroupMarker.vue';
import type {
  ListContextMenuProps,
  ListEndProps,
  ListEntry,
  ListGroup,
  ListLayout,
  ListedItems,
  ListedNeighbours,
  ListMove,
  ListRow,
  ListStack,
} from './ListTypes.js';
import * as l from './ListView.loc.js';
import RowSwipeActions from './RowSwipeActions.vue';
import { useItemCommands } from './useItemCommands.js';
import { useRowSwipe } from './useRowSwipe.js';

/**
 * A row's action keys the list has itself — its "Open", "Open full screen" and "Open on GitHub". The list's own outrank
 * the row's by place, but decline at times (`⇧Enter` on the opened item's row is the opened item's own): the row's must
 * not run then, so the row's are registered without them. The context menu builds its own, keys and all.
 */
const OWN_KEYS: ReadonlySet<string> = new Set([
  keyOf(definitions.open),
  keyOf(definitions.openFullScreen),
  keyOf(definitions.openOnGitHub),
]);

/** A pull request's ordinary commands, which a stack's entry doesn't take (D11). */
const ORDINARY: ReadonlySet<AnyAppCommand> = new Set(PULL_REQUEST_COMMANDS);

const props = withDefaults(
  defineProps<{
    groups: readonly ListGroup<T>[];
    layout: ListLayout;
    /**
     * Nothing is listed yet and not even its groups are known (a repository's state still on its way): ghosts stand for
     * all of it — a full screen of rows, on the board ghost columns (first run and loading D17, ES29).
     */
    groupsArriving?: boolean;
    /** The item opened over the list, in the panel: moving the selection opens the next one in its place. */
    openedId?: string | null;
    /** The entry's page on GitHub, for `o`; `null` when it has none (a draft issue). */
    getUrl?: (value: T) => string | null;
    /**
     * Whether the entry may be moved from one group into another (the user may set that value of it); a stack's entry
     * may when each of its pull requests may.
     */
    canMove?: (entry: ListEntry<T>, from: string, to: string) => boolean;
    /** The user has an edit of the item on its way: it leaving the list is their doing, and the opened item moves on. */
    isEdited?: (id: string) => boolean;
    /** Whether the entry can open over the list in the opened item's place; a project's draft has its own dialog instead. */
    canOpenOver?: (value: T) => boolean;
    /**
     * What the list shows, for the router to open it at the top when that changes and bring it back on Back
     * (`shell/routeScroll.ts`); without it the list keeps its scroll.
     */
    scrollKey?: string;
  }>(),
  {
    groupsArriving: false,
    openedId: null,
    getUrl: () => null,
    canMove: () => false,
    isEdited: () => false,
    canOpenOver: () => true,
  },
);

const emit = defineEmits<{
  /** Enter or a click on an entry, or the selection moved while an item is open. */
  open: [id: string];
  /** Enter on the row of the item open over the list: it expands to its page. */
  expand: [id: string];
  /** `⇧Enter` on an entry not open over the list: it opens straight on its page, skipping the panel. */
  fullScreen: [id: string];
  /** The items the list shows, and what an opened item steps through; again as the cursor moves. */
  listed: [listed: ListedItems];
  /** An entry was dropped into another group, or moved there with `⇧←`/`⇧→`. */
  move: [move: ListMove];
  /** Whether at least one group is collapsed: on mounting, and as it changes. */
  someCollapsed: [someCollapsed: boolean];
}>();

/** The selected item's id; on a stack's entry, the pull request Enter opens or the one opened inside it. */
const selectedId = defineModel<string | null>('selectedId', { default: null });
/** The items edited together (`x`), in the list's order — never a stack entry's own id. */
const checkedIds = defineModel<readonly string[]>('checkedIds', { default: () => [] });

const slots = defineSlots<{
  /** A row of the list: an entry, or one nested under `parent`. */
  row(props: ListSlotProps<T>): unknown;
  /** A card of the board. */
  card(props: ListSlotProps<T>): unknown;
  /** No groups at all. */
  empty?(): unknown;
  /**
   * In the list, after all its groups, unless all are collapsed: with no rows to scroll past, it would always be in
   * reach. None on the board, whose columns scroll on their own.
   */
  end?(props: ListEndProps): unknown;
  /** After a group's rows, or at the bottom of its column: a project's "New draft" there. */
  groupFooter?(props: { group: ListGroup<T> }): unknown;
  /**
   * In place of a group's ghosts while it is on its way: what stands in its way when it can't arrive now (first run
   * and loading D6). Without it, or empty, the ghosts.
   */
  arriving?(props: { group: ListGroup<T>; place: 'group' | 'column' }): unknown;
  /** The entries of the menu a right-click on an entry opens; without it the browser's own menu shows. */
  contextMenu?(props: ListContextMenuProps): unknown;
}>();

/** What a row or a card is drawn from. */
interface ListSlotProps<TValue> {
  entry: ListEntry<TValue>;
  /** The entry it is nested under. */
  parent: ListEntry<TValue> | null;
  group: ListGroup<TValue>;
  /** The list's selection is on it. */
  selected: boolean;
  /**
   * Among the items edited together; a stack's entry when all its pull requests are. Never while selecting on a phone,
   * where the list draws the row's checkbox itself (mobile D28).
   */
  checked: boolean;
  /** A stack's entry some of whose pull requests are among the items edited together, not all (D20, SP28): a half mark. */
  halfChecked: boolean;
  /** Set on a stack's entry: draw it as one. */
  stack: ListStack | null;
  /** Set on a stack's pull request shown inside its stack: the stack, so the row shows its own part of the title. */
  readonly memberOf: ListStack | null;
  /** Set on an entry serving as a stack's header (`ListRow.stacks`, D12): draw the stack's pips and state on it. */
  header: ListStack | null;
  /** How deep it is nested: 0 a top-level entry, 2 a pull request of a stack with a header of its own under an issue (D23). */
  depth: number;
  /** Set on a pull request listed alone out of its stack (`ListRow.stackMarker`): draw its marker (D16). */
  stackMarker: StackDescription | null;
  /** The entries nested under it, shown or not: a stack entry's pull requests. */
  nested: readonly ListEntry<TValue>[];
  /** A stack's entry, or a stack's header, is expanded: on the board, a stack's card lists its pull requests inside it. */
  expanded: boolean;
  /** On a stack's card, the pull request of it the selection is on; else `null`. */
  selectedMember: string | null;
  /** Expands or collapses a stack's entry (its card's chevron). */
  toggleStack: () => void;
  /** Selects one of a stack card's pull requests and opens it (a click on it inside the expanded card). */
  openMember: (id: string) => void;
}

/** An entry where the list shows it. */
interface Placed {
  readonly entry: ListEntry<T>;
  readonly group: ListGroup<T>;
  /** On the board, the column's index. */
  readonly column: number;
  /** The entry it is nested under — it is never moved on its own; on a stack's pull request, what expands it. */
  readonly parent: ListRow<T> | null;
  /** 0 for a top-level entry, 1 nested under one, 2 a pull request of a stack's entry nested under one (D23). */
  readonly depth: number;
  /** Set on a stack's entry. */
  readonly stack: ListStack | null;
  /** Set on an entry serving as its one nested stack's header (`ListRow.stacks`, D12): it takes the stack's chevron. */
  readonly header: ListStack | null;
  /** Set on a stack's pull request, a row of the list or a step inside its card on the board: its stack. */
  readonly memberOf: ListStack | null;
  /** A stack's pull request under an issue (D12, D23): on a rail below what expands it. */
  readonly rail: boolean;
  /** The entries nested under it, shown or not: a stack entry's pull requests, a row's own. */
  readonly nested: readonly ListEntry<T>[];
  /** The items it stands for: its own, or a stack entry's pull requests. */
  readonly ids: readonly string[];
  /**
   * The items it stands for as the list lists and walks them: a stack's header its own and then its stack's pull requests
   * (D23), else as `ids`.
   */
  readonly walked: readonly string[];
  /** The item Enter opens. */
  readonly openId: string;
  /** What moving it into another group moves: itself, a stack entry's pull requests, none for a nested entry. */
  readonly moved: readonly ListEntry<T>[];
}

/** What `⇧M` merges: one pull request, or — `entry` set — that stack's entry's whole stack (stacked PRs D11). */
interface MergeTarget {
  readonly id: string;
  readonly entry: Placed | null;
}

/** A top-level entry to place, in its group. */
interface PlaceRowParams {
  readonly row: ListRow<T>;
  readonly group: ListGroup<T>;
  /** On the board, the group's column. */
  readonly column: number;
}

/** An entry to place as it is unless it is more, under its row. */
interface BaseParams {
  readonly entry: ListEntry<T>;
  readonly parent: ListRow<T> | null;
  readonly depth: number;
}

/** A stack's pull requests to place under what expands them. */
interface PlaceMembersParams {
  /** The entry whose `nested` they are. */
  readonly of: ListRow<T>;
  readonly memberOf: ListStack;
  readonly parent: ListRow<T>;
  readonly depth: number;
  /** On a rail below what expands them (D12, D23). */
  readonly rail: boolean;
}

/** The entry a row or a card is drawn for, and the top-level row and group it is under. */
interface GetSlotPropsParams {
  readonly current: Placed;
  readonly row: ListRow<T>;
  readonly group: ListGroup<T>;
}

/** The opened item gone from the list, and the selection on `key`, which stood for it. */
interface LeaveOpenedParams {
  readonly opened: string;
  readonly key: string;
  readonly previous: readonly string[];
  readonly next: readonly string[];
}

/** An entry being dragged. */
interface Dragged {
  readonly key: string;
  readonly moved: readonly ListEntry<T>[];
  readonly from: string;
}

const t = useTranslate();
const browser = useService(Browser);
const expandedStacks = useService(ExpandedStacks);
const navigation = useService(ItemNavigation);
const overlay = useService(ItemOverlay);
const bodyRef = useTemplateRef<HTMLElement>('body');
const collapsed = ref<ReadonlySet<string>>(new Set());
/**
 * The groups seen still arriving: once one arrives its rows fade in over where its ghosts stood (first run and loading
 * D9), and only then — not on every mount of the list. Dropped when the fade ends.
 */
const arriving = ref<ReadonlySet<string>>(new Set());
const selectedKey = ref<string | null>(null);
/**
 * Where in `order` the opened item stood when it left the list other than by the user's edit: no row is selected, the
 * opened item stays and this is what its next step goes from. `null` as soon as the selection is on a row.
 */
const leftIndex = ref<number | null>(null);
const dragged = shallowRef<Dragged | null>(null);
const dropTarget = ref<string | null>(null);
const menuIds = shallowRef<readonly string[]>([]);
/** The item the context menu's "Open" opens; `null` when it is for several. */
const menuOpenId = ref<string | null>(null);
/** The context menu's merge of a stack's entry right-clicked, whole (stacked PRs D11); `null` otherwise. */
const menuMerge = shallowRef<BoundCommand | null>(null);
/** Merging, where the screen offers it (merging D9). */
const merging = injectContext(MergeContext, { optional: true });
const pullRequestCommands = usePullRequestCommands();
// Where the screen merges, the app's local copy is there: ⇧M's title reads the pull request's way forward from it.
const items = merging ? useService(ItemStore) : null;
const getVerdict = usePullRequestVerdicts();
const repositories = merging ? useService(RepositoryStore) : null;
const phoneLayout = useService(PhoneLayout);
/**
 * On a phone the rows of a list with a context menu have their actions there: a row swipes left to them (mobile D27),
 * and several are selected to act on together (D28).
 */
const swipeable = computed(() => props.layout === 'list' && phoneLayout.active && slots.contextMenu !== undefined);
/** On a phone, selecting several (mobile D28): each row a checkbox, a tap toggling it, no swipe. */
const selecting = computed(() => swipeable.value && phoneLayout.selecting);
/** What names each row's checkbox while selecting: its content, under this prefix and its key. */
const rowIdPrefix = useId();
// A stack's entry stands for several pull requests: no swipe of its own, its rows swipe one by one.
const swipe = useRowSwipe({
  enabled: () => swipeable.value && !selecting.value,
  canSwipe: key => {
    const current = placed.value.get(key);
    return current !== undefined && !current.stack;
  },
  body: bodyRef,
  taskOpen: () => phoneLayout.taskOpen,
});

/** Each top-level entry and those shown nested under it, in order, by the entry's key. */
const shownByRow = computed(() => {
  const shown = new Map<string, Placed[]>();
  for (const [column, group] of props.groups.entries()) {
    for (const row of group.rows) {
      shown.set(row.key, placeRow({ row, group, column }));
    }
  }

  return shown;
});
/**
 * Every entry the list shows, in its order: the board's column by column, a collapsed group's left out, and so are
 * the rows of a collapsed stack's entry or header.
 */
const placed = computed(() => {
  const entries = new Map<string, Placed>();
  for (const group of props.groups) {
    if (props.layout === 'list' && collapsed.value.has(group.key)) {
      continue;
    }

    for (const row of group.rows) {
      for (const current of shownByRow.value.get(row.key) ?? []) {
        entries.set(current.entry.key, current);
      }
    }
  }

  return entries;
});
const order = computed(() => [...placed.value.keys()]);
/** On the board, the keys of each column top to bottom, an expanded card's pull requests after it. */
const columns = computed(() => {
  const keys: string[][] = props.groups.map(() => []);
  for (const [key, { column }] of placed.value) {
    keys[column]?.push(key);
  }

  return keys;
});
const listedIds = computed(() => [...new Set([...placed.value.values()].flatMap(({ walked }) => walked))]);
/** Kept apart from `around`, so a cursor move hands over the same `steps` and `stepOf`. */
const stepped = computed(() => {
  const openable = [...placed.value.values()].filter(({ entry }) => props.canOpenOver(entry.value));
  const steps = new Set<string>();
  for (const { stack, openId } of openable) {
    if (!stack || !isExpanded(stack)) {
      steps.add(openId);
    }
  }

  const stepOf = new Map<string, string>();
  for (const { walked, openId } of openable) {
    for (const id of walked) {
      if (!steps.has(id) && !stepOf.has(id)) {
        stepOf.set(id, openId);
      }
    }
  }

  return { steps: [...steps], stepOf };
});
/** What `step` moves to from the cursor, as it does: on the board within the column. */
const around = computed((): ListedNeighbours | null => {
  if (leftIndex.value !== null) {
    return { previous: getOpenId(getLeftKey(-1)), next: getOpenId(getLeftKey(1)) };
  }

  const keys = selectedColumnKeys() ?? order.value;
  const index = selectedKey.value === null ? -1 : keys.indexOf(selectedKey.value);
  return index === -1
    ? null
    : { previous: getOpenId(findStep(keys, index, -1)), next: getOpenId(findStep(keys, index, 1)) };
});
/**
 * The row the keys act on: the cursor's, its own items as a row of the list has them, also on the board inside a card;
 * none with items checked or an item open, whose own the keys then are.
 */
const cursorRow = computed(() => {
  const key = selectedKey.value;
  return key !== null && checkedIds.value.length === 0 && props.openedId == null ? placed.value.get(key) : undefined;
});
// Where the row has a context menu, the same actions on its keys (no `merge`: `⇧M` is the list's, `getMergeCommands`).
const rowActions = slots.contextMenu
  ? useItemCommands({
      ids: () => cursorRow.value?.ids ?? [],
      place: 'item',
      section: () => (cursorRow.value?.stack ? 'selection' : 'item'),
      open: () => {
        const id = currentOpenId();
        if (id !== null) {
          emit('open', id);
        }
      },
    })
  : null;
/** What the cursor row's actions act on; none for a project's draft, which the local copy does not know. */
const rowSubject = computed((): CommandSubject | null => {
  const [item] = rowActions?.selected.value ?? [];
  if (!item) {
    return null;
  }

  if (cursorRow.value?.stack) {
    const chip = t(l.pullRequests, { count: rowActions?.selected.value.length ?? 0 });
    return { kind: 'selection', label: chip, title: chip };
  }

  return { kind: 'item', label: formatShortReference(item), title: item.title };
});
const listed = computed((): ListedItems => ({ all: listedIds.value, ...stepped.value, around: around.value }));
/** The selected entry; on the board, on a pull request inside a card, that card, which is what is drawn and moved. */
const selectedCard = computed(() => (selectedKey.value === null ? undefined : getCard(selectedKey.value)));

/**
 * The items steps opened that the opened item has not caught up with yet, oldest first: the address follows them one
 * by one, each writing its item back as the selected one, while the keys are ahead of it.
 */
const opening: string[] = [];
watch(
  () => props.openedId,
  id => {
    const caughtUp = id == null ? -1 : opening.indexOf(id);
    opening.splice(0, caughtUp === -1 ? opening.length : caughtUp + 1);

    // Closed with no row selected: the selection comes back where the item stood.
    if (id == null && leftIndex.value !== null) {
      select(getLeftKey(1) ?? null);
      leftIndex.value = null;
    }
  },
);
watch(
  selectedKey,
  key => {
    if (key !== null) {
      leftIndex.value = null;
    }
  },
  { flush: 'sync' },
);

// The selection given from outside (an item opened by its address, a toast's request, `J` in an opened item) lands on
// the item's first entry — a collapsed stack's entry or header for one of its pull requests; one already on that item
// stays where it is. On an expanded stack's entry or header, another of its pull requests moves it onto that one's row.
watch(
  selectedId,
  id => {
    // The address catching up with an older step: the selection stays where the keys took it.
    if (id !== null && id === props.openedId && opening.length > 0 && id !== opening.at(-1)) {
      return;
    }

    const key = selectedKey.value;
    const current = key === null ? undefined : placed.value.get(key);
    const toggled = current && getToggled(current);
    if (key === null || id === null || !current?.walked.includes(id)) {
      selectedKey.value = id === null ? null : findKey(order.value, id);
    } else if (toggled && id !== current.openId && expandedStacks.has(toggled.id)) {
      selectedKey.value = order.value.find(other => isNestedRowOf(other, key, id)) ?? key;
    }

    if (selectedKey.value !== key) {
      void nextTick(scrollToSelected);
    }
  },
  { immediate: true },
);

watch([order, listedIds], ([next, ids], [previous, previousIds]) => {
  const key = selectedKey.value;
  // What the keys opened last, as the address lags behind them: only its leaving is the selection's to follow.
  const opened = opening.at(-1) ?? props.openedId;
  if (
    key !== null &&
    opened != null &&
    opened === selectedId.value &&
    previousIds.includes(opened) &&
    !ids.includes(opened)
  ) {
    leaveOpened({ opened, key, previous, next });
  } else if (key === null && selectedId.value !== null) {
    // Selected before its item was listed (the copy still loading): it is selected once it is.
    selectedKey.value = findKey(next, selectedId.value);
  } else if (key !== null && !next.includes(key)) {
    // Its item moved into another group (an edit, a sync): the selection goes with it.
    const id = selectedId.value;
    const moved = id === null ? null : findKey(next, id);
    select(moved ?? followSelection(previous, next, key));
  }

  // An item that left the list (closed) leaves the items edited together.
  if (checkedIds.value.some(id => !ids.includes(id))) {
    checkedIds.value = checkedIds.value.filter(id => ids.includes(id));
  }
});
watch(listed, value => emit('listed', value), { immediate: true });
// The swiped row gone from the list (closed from its own action, a sync): its actions go with it.
watch(
  () => swipe.key !== null && !placed.value.has(swipe.key),
  gone => {
    if (gone) {
      swipe.reset();
    }
  },
);
watch(
  () => props.groups.filter(group => !group.arrived).map(group => group.key),
  keys => {
    if (keys.some(key => !arriving.value.has(key))) {
      arriving.value = new Set([...arriving.value, ...keys]);
    }
  },
  { immediate: true },
);
// Gone from a screen that stays (a repository's Commits), it has no cursor to step from.
onBeforeUnmount(() => emit('listed', { ...listed.value, around: null }));

// Mobile D28: items selected on a phone — by a hardware keyboard's `x`, a toast's request for the failed ones — select
// several there too; the top bar and the command line count them.
watch(
  () => swipeable.value && checkedIds.value.length > 0,
  checked => {
    if (checked) {
      phoneLayout.setSelecting(true);
    }
  },
  { immediate: true },
);
watch(
  () => (selecting.value ? checkedIds.value.length : null),
  count => {
    if (count !== null) {
      phoneLayout.setSelectedCount(count);
    }
  },
  { immediate: true },
);
// Leaving it (×, Escape) empties the selection — not the window widening past a phone's, which keeps it as the desktop's.
watch(
  () => phoneLayout.selecting,
  on => {
    if (!on && phoneLayout.active) {
      checkedIds.value = [];
    }
  },
);
// Navigating away leaves it.
onBeforeUnmount(() => {
  if (selecting.value) {
    phoneLayout.setSelecting(false);
    phoneLayout.setSelectedCount(0);
  }
});
watch(
  () => props.groups.some(group => collapsed.value.has(group.key)),
  value => emit('someCollapsed', value),
  { immediate: true },
);

// A merge sent from the opened item moves on at once, as one sent from here (PM32a): the row leaves only once it lands.
watch(
  () => navigation.moveOnRequest,
  request => {
    if (request) {
      checkedIds.value = checkedIds.value.filter(id => !request.merged.includes(id));
      moveOpenedOn(request.merged);
    }
  },
);

// A step the opened item did not take (an edit there with changes asks first): the selection goes back to it.
watch(
  () => navigation.stayRequest,
  request => {
    if (request) {
      opening.splice(0);
      selectedId.value = request.id;
    }
  },
);

// The rows and the context menu merge through the list: their entry is selected, and once the merge is sent the list
// moves on to the next row (PM32a) — past a stack's entry merged whole (SP7).
if (merging) {
  provideContext(MergeContext, {
    canOpen: id => merging.canOpen(id),
    open: (id, options) => mergeFromList({ id, entry: options?.wholeStack ? findStackEntry(id) : null }),
    getRecord: id => merging.getRecord(id),
    getCommands: id => merging.getCommands(id),
    run: (id, command) => merging.run(id, command),
  });
}

// The list's keys, run by the registry before an opened item's own; "Merge pull request" of the selected row first, as the command
// menu offers it (PM39).
useCommands(
  () => [...getMergeCommands(), ...getRowCommands(), ...getKeyCommands()],
  () => rowSubject.value,
);

/**
 * `⇧M` "Merge pull request" (merging D9): of the selected row while nothing is checked, or of one pull request checked alone — the
 * selection's, ahead of an opened item's — never of several, which are never merged together; on a stack's entry, its
 * whole stack (stacked PRs D11). The list owns both: once the merge is sent, the merged ones are unchecked and the
 * selection moves past them (PM32a, SP7).
 */
function getMergeCommands(): BoundCommand[] {
  if (!merging) {
    return [];
  }

  const selection = checkedIds.value.length > 0;
  const target = getMergeTarget();
  return [
    bindCommand(
      definitions.merge,
      {
        place: 'list',
        title: target ? getMergeTitle(target) : undefined,
        section: selection ? 'selection' : (rowSubject.value?.kind ?? 'view'),
        actsOnRow: true,
        when: () => getMergeTarget() !== null,
        run: () => {
          const current = getMergeTarget();
          if (current) {
            mergeFromList(current);
          }
        },
      },
      t,
    ),
  ];
}

/**
 * What the cursor row's context menu offers, by the keys it draws but those the list handles itself; on a stack's entry
 * of a pull request's ordinary commands only `⇧Q`, which takes the stack out whole through its first one (D11).
 */
function getRowCommands(): BoundCommand[] {
  if (!rowActions || !rowSubject.value) {
    return [];
  }

  const commands = [...rowActions.getEditCommands(), ...rowActions.getOwnCommands()].map(command =>
    command.key !== undefined && OWN_KEYS.has(command.key) ? { ...command, key: undefined } : command,
  );
  return cursorRow.value?.stack
    ? [...commands.filter(command => !ORDINARY.has(command.definition)), ...getStackDequeue()]
    : commands;
}

/** `⇧Q` of a stack's entry, through the first of its pull requests in the queue. */
function getStackDequeue(): BoundCommand[] {
  const queued = rowActions?.selected.value.find(item => item.kind === 'pullRequest' && item.mergeQueueEntry);
  return merging && queued?.kind === 'pullRequest'
    ? pullRequestCommands({ place: 'item', section: 'selection', pr: queued, source: merging }).filter(
        command => command.definition === definitions.dequeue,
      )
    : [];
}

/**
 * What `⇧M` merges: the pull request checked alone, else — nothing checked — the selected row's; on a stack's entry
 * its whole stack, unless one of its pull requests is open over the list: `⇧M` is then the opened one's, everything up
 * to it (stacked PRs D11, SP6).
 */
function getMergeTarget(): MergeTarget | null {
  const checked = checkedIds.value;
  if (checked.length > 0) {
    const [id] = checked;
    return checked.length === 1 && id !== undefined && merging?.canOpen(id) ? { id, entry: null } : null;
  }

  const key = selectedKey.value;
  const current = key === null ? undefined : placed.value.get(key);
  if (current?.stack) {
    return props.openedId != null && current.walked.includes(props.openedId) ? null : getStackTarget(current);
  }

  return current ? getRowTarget(current) : null;
}

/** The entry's one pull request, when the panel opens for it. */
function getRowTarget(entry: Placed): MergeTarget | null {
  const [id] = entry.ids.length === 1 ? entry.ids : [];
  return id !== undefined && merging?.canOpen(id) ? { id, entry: null } : null;
}

/** The whole stack of a stack's entry, opened on the first of its pull requests the panel opens for. */
function getStackTarget(entry: Placed): MergeTarget | null {
  const id = entry.ids.find(candidate => merging?.canOpen(candidate));
  return id === undefined ? null : { id, entry };
}

/** The stack's entry standing for the pull request, for its whole stack's merge; `null` when none lists it. */
function findStackEntry(id: string): Placed | null {
  return [...placed.value.values()].find(current => current.stack && current.walked.includes(id)) ?? null;
}

/**
 * The way forward the panel leads to, before its read (PM38): the pull request's, as its standing says it; a stack's,
 * as the panel opening on it would — "Merge all 3", "Merge 2" up to the one holding the rest, "Queue" on a merge
 * queue's branch, "In the queue" once there, "Rebase on GitHub", "Mark #102 ready" (stacked PRs D11, SP15, SP45–SP49,
 * SP53, SP54).
 */
function getMergeTitle(target: MergeTarget): string {
  const description = target.entry?.stack?.description;
  if (description) {
    return getStackMergeTitle(description);
  }

  const pr = items?.get(target.id);
  if (pr?.kind !== 'pullRequest') {
    return t(definitions.merge.title);
  }

  const autoMergeAllowed = isAutoMergeAllowed(repositories?.get(pr.repository.nameWithOwner) ?? null, null);
  return getVerdict({ pr, checks: null, autoMergeAllowed }).forwardTitle;
}

function getStackMergeTitle(description: StackDescription): string {
  switch (description.state.kind) {
    case 'merging':
      return t(definitions.merge.title);
    case 'queued':
      return t(l.inQueue);
    default:
      break;
  }

  const end = getStackMergeEnd({ description, openedOn: null });
  const { block, going, holder, open } = getStackMerge({ description, end });
  switch (block?.kind) {
    case undefined:
      if (open[0]?.isMergeQueueEnabled) {
        return t(l.queue);
      }

      if (going.length <= 1) {
        return t(definitions.merge.title);
      }

      return going.length === open.length
        ? t(l.mergeStack, { count: going.length })
        : t(l.mergeStackPart, { count: going.length });
    case 'needsRebase':
      return t(l.rebaseOnGitHub);
    case 'held':
      return holder?.kind === 'draft' ? t(l.markReady, { number: holder.number }) : t(definitions.merge.title);
    case 'incomplete':
    case 'closed':
      return t(definitions.merge.title);
    default:
      return assertNever(block);
  }
}

/**
 * The opened item left the list. By the user's edit the selection goes on, and the item opened with it: to what the
 * entry now opens when one of a stack's entry's pull requests left and the entry stays, else to what stands in its place
 * or, at the end, before it. Any other way (a sync, a filter, a collapsed group), or with nothing left, the item stays
 * open and no row is selected until a step, its row coming back, or closing it.
 */
function leaveOpened({ opened, key, previous, next }: LeaveOpenedParams) {
  const before = previous.slice(0, previous.indexOf(key)).findLast(other => next.includes(other));
  const place = before === undefined ? 0 : next.indexOf(before) + 1;
  const target = next.includes(key)
    ? key
    : (next.slice(place).find(opensOver) ?? next.slice(0, place).findLast(opensOver));
  selectedKey.value = null;
  if (props.isEdited(opened) && target !== undefined) {
    go(target);
  } else {
    leftIndex.value = place;
  }
}

/**
 * Opens the merge panel for the pull request — or a stack's entry's whole stack — with its entry selected, an item open
 * following; once the
 * merge is sent they leave the items edited together, and the list moves on to the next row: past a stack's entry and
 * its rows (SP7).
 */
function mergeFromList({ id, entry }: MergeTarget) {
  const key = entry ? entry.entry.key : findKey(order.value, id);
  if (key !== null) {
    go(key);
  }

  const chosen = entry ? entry.ids : [id];
  merging?.open(id, {
    wholeStack: entry !== null,
    onSent: sent => {
      // What it took: a row of a stack merges everything up to it.
      const merged = [...chosen, ...sent];
      checkedIds.value = checkedIds.value.filter(other => !merged.includes(other));
      if (props.openedId != null) {
        moveOpenedOn(merged);
      } else if (entry?.stack) {
        stepPast(entry.entry.key, merged);
      } else {
        step(1);
      }
    },
  });
}

/**
 * To the first entry after `key` not all merged: past a stack's entry and its rows; it stays put when none follows.
 * Whether one did.
 */
function stepPast(key: string, merged: readonly string[]) {
  const keys = selectedColumnKeys() ?? order.value;
  const index = keys.indexOf(key);
  const next = keys.slice(index + 1).find(other => isStep(other) && !isAllMerged(other, merged));
  if (index === -1 || next === undefined) {
    return false;
  }

  go(next);
  return true;
}

/** A merge sent with an item open moves it on at once (PM32a): to the next entry not all merged, else the previous one. */
function moveOpenedOn(merged: readonly string[]) {
  const key = selectedKey.value;
  if (key === null) {
    step(1);
  } else if (!stepPast(key, merged)) {
    const keys = selectedColumnKeys() ?? order.value;
    const previous = keys
      .slice(0, Math.max(keys.indexOf(key), 0))
      .findLast(other => isStep(other) && !isAllMerged(other, merged));
    if (previous !== undefined) {
      go(previous);
    }
  }
}

function isAllMerged(key: string, merged: readonly string[]) {
  return placed.value.get(key)?.walked.every(id => merged.includes(id)) ?? false;
}

/** The list's own keys (`menu: false`), each acting on its row: not from what Tab focused outside the list. */
function getKeyCommands(): BoundCommand[] {
  const own = { section: 'view', menu: false, actsOnRow: true } as const;
  const commands: BoundCommand[] = [
    bindCommand(definitions.next, { place: 'list', ...own, run: () => step(1) }, t),
    bindCommand(definitions.previous, { place: 'list', ...own, run: () => step(-1) }, t),
    bindCommand(
      definitions.open,
      {
        place: 'list',
        ...own,
        when: () => currentOpenId() !== null,
        run: () => {
          const id = currentOpenId();
          if (id === null) {
            return;
          }

          if (id === props.openedId) {
            emit('expand', id);
          } else {
            emit('open', id);
          }
        },
      },
      t,
    ),
    // On the opened item's row, `⇧Enter` is the opened item's own (back and forth between the panel and its page).
    bindCommand(
      definitions.openFullScreen,
      {
        place: 'list',
        section: 'view',
        // The row it opens, named in the menu: it may be scrolled out of view.
        detail: rowSubject.value?.kind === 'item' ? rowSubject.value.title : undefined,
        actsOnRow: true,
        when: () => getFullScreenId() !== null,
        run: () => {
          const id = getFullScreenId();
          if (id !== null) {
            emit('fullScreen', id);
          }
        },
      },
      t,
    ),
    // The row's in the menu is its context menu's (`getRowCommands`).
    bindCommand(
      definitions.openOnGitHub,
      { place: 'list', ...own, when: () => getSelectedUrl() !== null, run: openSelectedOnGitHub },
      t,
    ),
    bindCommand(
      definitions.check,
      { place: 'list', ...own, when: () => currentIds().length > 0, run: () => toggleIds(currentIds()) },
      t,
    ),
    bindCommand(definitions.checkNext, { ...own, run: () => extend(1) }, t),
    bindCommand(definitions.checkPrevious, { ...own, run: () => extend(-1) }, t),
    // Before the opened item's Escape, which closes it once nothing is left to clear. On a phone it leaves selecting,
    // which empties the selection.
    bindCommand(
      definitions.uncheck,
      {
        place: 'list',
        ...own,
        when: () => selecting.value || checkedIds.value.length > 0,
        run: () => {
          if (selecting.value) {
            phoneLayout.setSelecting(false);
          } else {
            checkedIds.value = [];
          }
        },
      },
      t,
    ),
  ];
  if (props.layout === 'board') {
    commands.push(
      bindCommand(definitions.nextColumn, { ...own, run: () => stepColumn(1) }, t),
      bindCommand(definitions.previousColumn, { ...own, run: () => stepColumn(-1) }, t),
      bindCommand(definitions.moveToNextColumn, { ...own, run: () => moveSelected(1) }, t),
      bindCommand(definitions.moveToPreviousColumn, { ...own, run: () => moveSelected(-1) }, t),
      // ←/→ step between columns there: Space expands or collapses the selected stack's card.
      bindCommand(
        definitions.toggleStackCard,
        { ...own, when: () => getSelectedCardStack() !== null, run: toggleSelectedStack },
        t,
      ),
    );
  } else {
    commands.push(
      bindCommand(
        definitions.expandStack,
        { ...own, when: () => findStackToggle(true) !== null, run: () => findStackToggle(true)?.() },
        t,
      ),
      bindCommand(
        definitions.collapseStack,
        { ...own, when: () => findStackToggle(false) !== null, run: () => findStackToggle(false)?.() },
        t,
      ),
    );
  }

  return commands;
}

/**
 * Moves the selection `by` steps of what the list shows — on the board within its column; `overCards` from card to card,
 * past the pull requests inside them.
 */
function step(by: 1 | -1, overCards = false) {
  if (leftIndex.value !== null) {
    go(getLeftKey(by) ?? null);
    return;
  }

  const shown = selectedColumnKeys() ?? order.value;
  const keys = overCards ? shown.filter(key => placed.value.get(key) === getCard(key)) : shown;
  if (keys.length === 0) {
    return;
  }

  const key = overCards ? (selectedCard.value?.entry.key ?? null) : selectedKey.value;
  const index = key === null ? -1 : keys.indexOf(key);
  const target = index === -1 ? keys.find(isStep) : findStep(keys, index, by);
  go(target ?? key);
}

/** The nearest of `keys` the cursor may step to on the `by` side of `index`. */
function findStep(keys: readonly string[], index: number, by: 1 | -1) {
  return by === 1 ? keys.slice(index + 1).find(isStep) : keys.slice(0, index).findLast(isStep);
}

/** With an item open the cursor only steps to what opens in its place; with none, to any entry. */
function isStep(key: string) {
  return props.openedId == null || opensOver(key);
}

function opensOver(key: string) {
  const current = placed.value.get(key);
  return !!current && props.canOpenOver(current.entry.value);
}

/**
 * With no row selected after the opened item left: what stands where it stood, or `by` -1 before that, else on the other
 * side. Only what could open over the list, also as the item closes.
 */
function getLeftKey(by: 1 | -1) {
  const place = leftIndex.value ?? 0;
  const before = order.value.slice(0, place).findLast(opensOver);
  const after = order.value.slice(place).find(opensOver);
  return by === 1 ? (after ?? before) : (before ?? after);
}

function getOpenId(key: string | undefined) {
  return (key === undefined ? undefined : placed.value.get(key)?.openId) ?? null;
}

/** The stack an entry expands and collapses: its own, or the one it is the header of. */
function getToggled(current: Placed) {
  return current.stack ?? current.header;
}

function isExpanded(stack: ListStack) {
  return expandedStacks.has(stack.id);
}

/** On the board: to the entry at the same height in the next column that has any. */
function stepColumn(by: 1 | -1) {
  const current = selectedCard.value;
  if (!current) {
    step(1);
    return;
  }

  const index = getColumnCards(current.column).indexOf(current.entry.key);
  for (let column = current.column + by; column >= 0 && column < columns.value.length; column += by) {
    const keys = getColumnCards(column).filter(isStep);
    if (keys.length > 0) {
      go(keys[Math.min(index, keys.length - 1)] ?? null);
      return;
    }
  }
}

/** The keys of a column's cards, without the pull requests inside them. */
function getColumnCards(column: number) {
  return (columns.value[column] ?? []).filter(key => placed.value.get(key) === getCard(key));
}

/** On the board, the keys of the selected entry's column; `null` in the list or with nothing selected. */
function selectedColumnKeys() {
  const key = selectedKey.value;
  const current = props.layout === 'board' && key !== null ? placed.value.get(key) : undefined;
  return current ? (columns.value[current.column] ?? null) : null;
}

/**
 * Moves the selection onto the step: its item, the one Enter opens on a stack's entry, opens in place of the opened one.
 * Past either end of the list it stays where it is, on the item open inside its entry too.
 */
function go(key: string | null) {
  takeFocusOffControl();
  if (key !== selectedKey.value) {
    const id = key === null ? null : (placed.value.get(key)?.openId ?? null);
    selectedKey.value = key;
    selectedId.value = id;
    if (id !== null && props.openedId != null && id !== (opening.at(-1) ?? props.openedId)) {
      opening.push(id);
      emit('open', id);
    }
  }

  void nextTick(scrollToSelected);
}

/** `⇧←`/`⇧→` on the board: the selected entry into the next column that takes it — a stack's card all its pull requests. */
function moveSelected(by: 1 | -1) {
  const current = selectedCard.value;
  if (!current || current.parent) {
    return;
  }

  for (let column = current.column + by; column >= 0 && column < props.groups.length; column += by) {
    const group = props.groups[column];
    if (group && canDrop(current.moved, current.group.key, group)) {
      emit('move', { ids: current.moved.map(entry => entry.id), from: current.group.key, to: group.key });
      return;
    }
  }
}

/** A row tapped, or its checkbox, while selecting on a phone (mobile D28): its items in or out, as `x` on it. */
function toggleEntry(key: string) {
  const ids = placed.value.get(key)?.ids ?? [];
  if (ids.length > 0) {
    toggleIds(ids);
  }
}

/** `x`, a tap while selecting: the items in, or out when all of them are in already — a stack's entry all of them (D20). */
function toggleIds(ids: readonly string[]) {
  const checked = checkedIds.value;
  setChecked(ids.every(id => checked.includes(id)) ? checked.filter(id => !ids.includes(id)) : [...checked, ...ids]);
}

/**
 * Adds the selected entry and the one `by` away, and moves there: over a collapsed stack's entry in one step, adding all
 * its pull requests, over an expanded one row by row (D20).
 */
function extend(by: 1 | -1) {
  const before = extendedIds();
  step(by, true);
  setChecked([...checkedIds.value, ...before, ...extendedIds()]);
}

/** What `⇧J`/`⇧K` add of the selected entry: nothing of an expanded stack's entry itself, its rows being walked. */
function extendedIds() {
  const key = selectedKey.value;
  const current = key === null ? undefined : placed.value.get(key);
  return props.layout === 'list' && current?.stack && isExpanded(current.stack) ? [] : currentIds();
}

/**
 * What `→` (`expand`) or `←` does to the selected entry: expands or collapses its stack's entry or header — or, `←` on
 * one of its rows, collapses it and selects it. `null` when it is no stack's to expand or collapse.
 */
function findStackToggle(expand: boolean): (() => void) | null {
  const key = selectedKey.value;
  const current = key === null ? undefined : placed.value.get(key);
  const toggled = current && getToggled(current);
  if (toggled) {
    return () => expandedStacks.set(toggled.id, expand);
  }

  const parent = current?.parent;
  const memberOf = current?.memberOf;
  if (!expand && parent && memberOf) {
    return () => {
      // Selected before it collapses, so the selection never sees its row go.
      selectedKey.value = parent.key;
      expandedStacks.set(memberOf.id, false);
      void nextTick(scrollToSelected);
    };
  }

  return null;
}

/** Space on the board: expands or collapses the selected stack's card. */
function toggleSelectedStack() {
  const card = selectedCard.value;
  const stack = getSelectedCardStack();
  if (card && stack) {
    // Selected before it collapses, so the selection never sees its pull request go.
    selectedKey.value = card.entry.key;
    toggleStack(stack);
  }
}

/** The stack the selected card expands and collapses; `null` when it is none's. */
function getSelectedCardStack() {
  const card = selectedCard.value;
  return (card && getToggled(card)) ?? null;
}

function toggleStack(stack: ListStack) {
  expandedStacks.set(stack.id, !isExpanded(stack));
}

/**
 * A top-level entry and the entries shown nested under it, in order: in the list a lone nested stack's pull requests
 * under its header while expanded (D12), else each nested stack's entry one step in with its pull requests on a rail
 * below it while expanded (D23); then a stack's entry's pull requests while expanded, or a row's own nested ones. On
 * the board an expanded card's pull requests are steps too, drawn inside it.
 */
function placeRow({ row, group, column }: PlaceRowParams): Placed[] {
  const list = props.layout === 'list';
  const stacks = (row.stacks ?? []).flatMap(nested => (nested.stack ? [{ row: nested, stack: nested.stack }] : []));
  const header = list && stacks.length === 1 ? (stacks[0] ?? null) : null;
  const stack = row.stack ?? null;
  const ids = stack ? row.nested.map(nested => nested.id) : [row.id];
  const shown: Placed[] = [
    {
      ...base({ entry: row, parent: null, depth: 0 }),
      stack,
      header: header?.stack ?? null,
      nested: row.nested,
      ids,
      walked: header ? [row.id, ...header.row.nested.map(nested => nested.id)] : ids,
      openId: stack ? stack.open : row.id,
      moved: getMoved(row),
    },
  ];
  if (header) {
    shown.push(...placeMembers({ of: header.row, memberOf: header.stack, parent: row, depth: 1, rail: true }));
  } else {
    for (const nested of stacks) {
      const memberIds = nested.row.nested.map(member => member.id);
      shown.push(
        {
          ...base({ entry: nested.row, parent: row, depth: 1 }),
          stack: nested.stack,
          nested: nested.row.nested,
          ids: memberIds,
          walked: memberIds,
          openId: nested.stack.open,
        },
        ...placeMembers({ of: nested.row, memberOf: nested.stack, parent: nested.row, depth: 2, rail: true }),
      );
    }
  }

  if (stack) {
    shown.push(...placeMembers({ of: row, memberOf: stack, parent: row, depth: 1, rail: false }));
  } else {
    shown.push(...row.nested.map(nested => base({ entry: nested, parent: row, depth: 1 })));
  }

  return shown;

  /** An entry as it is placed unless it is more. */
  function base({ entry, parent, depth }: BaseParams): Placed {
    return {
      entry,
      group,
      column,
      parent,
      depth,
      stack: null,
      header: null,
      memberOf: null,
      rail: false,
      nested: [],
      ids: [entry.id],
      walked: [entry.id],
      openId: entry.id,
      moved: [],
    };
  }

  /** A stack's pull requests under what expands it, while it is expanded. */
  function placeMembers({ of, memberOf, parent, depth, rail }: PlaceMembersParams): Placed[] {
    if (!isExpanded(memberOf)) {
      return [];
    }

    return of.nested.map(member => ({ ...base({ entry: member, parent, depth }), memberOf, rail }));
  }
}

/** What a row or a card is drawn from. */
function getSlotProps({ current, row, group }: GetSlotPropsParams): ListSlotProps<T> {
  const key = current.entry.key;
  return {
    entry: current.entry,
    parent: current.parent,
    group,
    selected: selectedCard.value?.entry.key === key,
    // Selecting on a phone the row's checkbox says it; the row keeps its icon (MB117).
    checked: !selecting.value && isChecked(key),
    halfChecked: !selecting.value && isHalfChecked(key),
    stack: current.stack,
    memberOf: current.memberOf,
    header: current.header,
    depth: current.depth,
    stackMarker: current.parent ? null : (row.stackMarker ?? null),
    nested: current.nested,
    expanded: isToggledExpanded(current),
    selectedMember: getSelectedMember(current),
    toggleStack: () => toggleOf(current),
    openMember: (id: string) => openMember(key, id),
  };
}

/** The entry's stack, or the stack it is the header of, is expanded. */
function isToggledExpanded(current: Placed) {
  const toggled = getToggled(current);
  return toggled !== null && isExpanded(toggled);
}

function toggleOf(current: Placed) {
  const toggled = getToggled(current);
  if (toggled) {
    toggleStack(toggled);
  }
}

/** On a stack's card, one of its pull requests clicked: the selection on it, and it opened. */
function openMember(key: string, id: string) {
  selectedKey.value = order.value.find(other => isNestedRowOf(other, key, id)) ?? key;
  selectedId.value = id;
  emit('open', id);
}

/** The pull request of a stack's card the selection is on. */
function getSelectedMember(current: Placed) {
  const selected = selectedKey.value === null ? undefined : placed.value.get(selectedKey.value);
  return selected?.memberOf && selected.parent?.key === current.entry.key ? selected.entry.id : null;
}

/** All the items the entry stands for are among those edited together. */
function isChecked(key: string) {
  const ids = placed.value.get(key)?.ids ?? [];
  return ids.length > 0 && ids.every(id => checkedIds.value.includes(id));
}

/** A stack's entry some of whose pull requests, not all, are among the items edited together. */
function isHalfChecked(key: string) {
  const current = placed.value.get(key);
  return !!current?.stack && current.ids.some(id => checkedIds.value.includes(id)) && !isChecked(key);
}

/** A row of a stack's entry shown only because another of it matches the list's filter (D3, SP25). */
function isUnmatched(current: Placed) {
  return current.memberOf?.unmatched?.has(current.entry.id) ?? false;
}

/** In the list's order, each once. */
function setChecked(ids: readonly string[]) {
  const wanted = new Set(ids);
  checkedIds.value = listedIds.value.filter(id => wanted.has(id));
}

function openEntry(key: string) {
  select(key);
  const id = placed.value.get(key)?.openId ?? null;
  if (id !== null) {
    emit('open', id);
  }
}

/**
 * Selects the entry and its item: on a stack's entry or header the selected item when it is one of its, else the one
 * Enter opens.
 */
function select(key: string | null) {
  const current = key === null ? undefined : placed.value.get(key);
  const kept = selectedId.value;
  const inside = kept !== null && !!current && getToggled(current) !== null && current.walked.includes(kept);
  const id = inside ? kept : (current?.openId ?? null);
  selectedKey.value = key;
  selectedId.value = id;
}

/**
 * The items the selected entry stands for — read from the entry, as the model given by the owner changes only once it
 * re-renders. None while no entry of this list is selected: the model may hold an item this list doesn't show (the one
 * opened last, from another list), which the keys must not reach.
 */
function currentIds(): readonly string[] {
  return selectedCard.value?.ids ?? [];
}

/** The item Enter opens for the selected entry; none while no entry of this list is selected, as {@link currentIds}. */
function currentOpenId() {
  const key = selectedKey.value;
  return key === null ? null : (placed.value.get(key)?.openId ?? null);
}

/** What `⇧Enter` opens full screen: the selected entry's item, unless it is the one open over the list. */
function getFullScreenId() {
  const id = currentOpenId();
  return id === props.openedId ? null : id;
}

/** "Open on GitHub" of the selected entry, when it has a page there. */
function openSelectedOnGitHub() {
  const url = getSelectedUrl();
  if (url !== null) {
    browser.openInNewTab(url);
  }
}

/** The selected entry's page on GitHub; `null` with none, or none yet (an issue still being created has `''`). */
function getSelectedUrl() {
  const key = selectedKey.value;
  const current = key === null ? undefined : placed.value.get(key);
  return (current && props.getUrl(current.entry.value)) || null;
}

function scrollToSelected() {
  const key = selectedCard.value?.entry.key;
  const entry = key === undefined ? null : bodyRef.value?.querySelector(`[data-entry-key="${CSS.escape(key)}"]`);
  // On the board, the pull request the selection is on inside its card.
  const element = entry?.querySelector('[aria-current="true"]') ?? entry;
  element?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function toggleGroup(key: string) {
  const next = new Set(collapsed.value);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }

  collapsed.value = next;
}

/** What moving a row moves (D3): the row itself, or a stack's entry's pull requests. */
function getMoved(row: ListRow<T>): readonly ListEntry<T>[] {
  return row.stack ? row.nested : [row];
}

function isDraggable(row: ListRow<T>, group: ListGroup<T>) {
  return props.layout === 'board' && props.groups.some(other => canDrop(getMoved(row), group.key, other));
}

/** Whether the group takes what is moved: every entry of it, so a stack's card moves whole or not at all. */
function canDrop(moved: readonly ListEntry<T>[], from: string, group: ListGroup<T>) {
  return (
    group.droppable &&
    group.key !== from &&
    moved.length > 0 &&
    moved.every(entry => props.canMove(entry, from, group.key))
  );
}

function startDrag(event: DragEvent, row: ListRow<T>, group: ListGroup<T>) {
  const moved = getMoved(row);
  dragged.value = { key: row.key, moved, from: group.key };
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', moved.map(entry => entry.id).join('\n'));
  }
}

function dragOver(event: DragEvent, group: ListGroup<T>) {
  const drag = dragged.value;
  if (drag && canDrop(drag.moved, drag.from, group)) {
    event.preventDefault();
    dropTarget.value = group.key;
  }
}

function drop(event: DragEvent, group: ListGroup<T>) {
  const drag = dragged.value;
  endDrag();
  if (drag && canDrop(drag.moved, drag.from, group)) {
    event.preventDefault();
    go(drag.key);
    emit('move', { ids: drag.moved.map(entry => entry.id), from: drag.from, to: group.key });
  }
}

function endDrag() {
  dragged.value = null;
  dropTarget.value = null;
}

/**
 * A right-click: on an entry, the menu is for the items edited together when it is one of them, else for it alone,
 * which is selected, and an item open follows. Anywhere else the menu does not open (it never sees the event) and the browser's shows.
 */
function prepareContextMenu(event: MouseEvent) {
  const row = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-entry-key]') : null;
  const key = row?.dataset.entryKey;
  const current = key === undefined ? undefined : placed.value.get(key);
  if (key === undefined || !current) {
    event.stopImmediatePropagation();
    return;
  }

  const checked = checkedIds.value;
  if (checked.length > 1 && current.ids.every(id => checked.includes(id))) {
    menuIds.value = checked;
    menuOpenId.value = null;
    menuMerge.value = null;
    return;
  }

  menuIds.value = current.ids;
  menuOpenId.value = current.openId;
  menuMerge.value = getMenuMerge(current);
  go(key);
}

/**
 * The context menu's merge, the list's as `⇧M` is (merging D9): of the entry's one pull request, or "Merge all 3" on a
 * stack's entry, its whole stack (D11).
 */
function getMenuMerge(current: Placed): BoundCommand | null {
  const target = current.stack ? getStackTarget(current) : getRowTarget(current);
  if (!target) {
    return null;
  }

  return bindCommand(
    definitions.merge,
    { place: 'list', title: getMergeTitle(target), section: 'selection', run: () => mergeFromList(target) },
    t,
  );
}

function openFromMenu() {
  if (menuOpenId.value !== null) {
    emit('open', menuOpenId.value);
  }
}

/** The item's own entry, else the stack's entry or header it is in. */
function findKey(keys: readonly string[], id: string) {
  return (
    keys.find(key => placed.value.get(key)?.entry.id === id) ??
    keys.find(key => placed.value.get(key)?.walked.includes(id)) ??
    null
  );
}

/** What is drawn for the entry: itself, or on the board the card a stack's pull request is inside. */
function getCard(key: string) {
  const current = placed.value.get(key);
  return props.layout === 'board' && current?.memberOf && current.parent
    ? placed.value.get(current.parent.key)
    : current;
}

/** A group's rows have faded in: a later mount of them (a collapse and expand) shows them at once. */
function dropArriving(key: string) {
  const next = new Set(arriving.value);
  next.delete(key);
  arriving.value = next;
}

/**
 * What a row or card is drawn under: its key, with the id the item was first shown under (`ItemOverlay.getFirstId`), so
 * an issue created here stays the same row when GitHub's issue takes its place rather than fading out into a new one.
 */
function getDrawnKey(entry: ListEntry<unknown>) {
  const firstId = overlay.getFirstId(entry.id);
  return firstId === entry.id ? entry.key : entry.key.replace(entry.id, firstId);
}

/** The row of the item nested under the entry `parentKey`. */
function isNestedRowOf(key: string, parentKey: string, id: string) {
  const current = placed.value.get(key);
  return current?.parent?.key === parentKey && current.entry.id === id;
}
</script>

<template>
  <ContextMenu :disabled="!$slots.contextMenu">
    <div
      ref="body"
      :class="[
        css.listView,
        layout === 'board' && css.listView_board,
        !groupsArriving && groups.length === 0 && css.listView_empty,
        swipeable && css.listView_swipeable,
      ]"
      :data-route-scroll="scrollKey && `list:${scrollKey}`"
      :tabindex="layout === 'board' ? 0 : undefined"
      data-screen-keys-root
      @contextmenu.capture="prepareContextMenu"
      @click.capture="swipe.swallowClick"
    >
      <!-- Not even its groups known: ghosts for all of it (ES14, ES29). -->
      <StillArriving
        v-if="groupsArriving"
        :place="layout === 'board' ? 'board' : 'screen'"
      />

      <slot
        v-else-if="groups.length === 0"
        name="empty"
      />

      <!-- Nothing arrived at all: a full screen of ghosts (G16). -->
      <StillArriving
        v-else-if="layout === 'list' && groups.every(group => !group.arrived)"
        place="screen"
      />

      <template v-else-if="layout === 'list'">
        <section
          v-for="group in groups"
          :key="group.key"
          :aria-label="group.label"
        >
          <!-- A group on its way has no rows yet: its ghosts stand where they will land (G17). -->
          <template v-if="!group.arrived">
            <h2 :class="css.listView_groupHeader">
              <span :class="css.listView_groupLabel">
                <ChevronDown
                  :class="css.listView_chevron"
                  aria-hidden="true"
                />
                {{ group.label }}
                <span :class="css.listView_count">{{ t(l.countArriving) }}</span>
              </span>
            </h2>
            <slot
              name="arriving"
              :group="group"
              place="group"
            >
              <StillArriving place="group" />
            </slot>
          </template>
          <template v-else>
            <h2
              v-if="!group.headless"
              :class="css.listView_groupHeader"
            >
              <Button
                variant="link"
                :icon="collapsed.has(group.key) ? ChevronRight : ChevronDown"
                :aria-expanded="!collapsed.has(group.key)"
                @click="toggleGroup(group.key)"
              >
                <ListGroupMarker
                  v-if="group.marker"
                  :marker="group.marker"
                />
                <span :class="group.monospace && css.listView_mono">{{ group.label }}</span>
                <span :class="css.listView_count">{{ group.rows.length }}</span>
              </Button>
              <span
                v-if="group.detail"
                :class="css.listView_detail"
              >
                <component
                  :is="group.detailIcon"
                  v-if="group.detailIcon"
                  :class="css.listView_detailIcon"
                  aria-hidden="true"
                />
                {{ group.detail }}
              </span>
            </h2>
            <NothingThere
              v-if="group.rows.length === 0 && !group.quietWhenEmpty"
              place="group"
            />
            <MotionList
              v-else-if="group.rows.length > 0 && !collapsed.has(group.key)"
              :key="scrollKey"
              :class="[css.listView_rows, arriving.has(group.key) && css.listView_arrived]"
              data-screen-keys
              @animationend.self="dropArriving(group.key)"
            >
              <template
                v-for="row in group.rows"
                :key="getDrawnKey(row)"
              >
                <li
                  v-for="current in shownByRow.get(row.key)"
                  :key="getDrawnKey(current.entry)"
                  :class="[
                    css.listView_row,
                    current.rail && css[`listView_row_rail${current.depth}`],
                    current.depth > 0 && css[`listView_row_depth${current.depth}`],
                    selecting && css.listView_row_selecting,
                    selectedKey === current.entry.key && !selecting && css.listView_row_selected,
                    isChecked(current.entry.key) && (selecting ? css.listView_row_ticked : css.listView_row_checked),
                    isUnmatched(current) && css.listView_row_unmatched,
                    swipe.key === current.entry.key && !swipe.dragging && css.listView_row_settling,
                  ]"
                  :style="swipe.key === current.entry.key ? { translate: `${swipe.offset}px 0` } : undefined"
                  :aria-current="selectedKey === current.entry.key ? 'true' : undefined"
                  :data-entry-key="current.entry.key"
                  @click="selecting ? toggleEntry(current.entry.key) : openEntry(current.entry.key)"
                  @pointerdown="swipe.start($event, current.entry.key)"
                >
                  <!-- Selecting on a phone (mobile D28): the row's checkbox, named by the row. -->
                  <Checkbox
                    v-if="selecting"
                    :class="css.listView_rowCheck"
                    :model-value="isChecked(current.entry.key)"
                    :indeterminate="isHalfChecked(current.entry.key)"
                    :labelledby="`${rowIdPrefix}-${current.entry.key}`"
                    @update:model-value="toggleEntry(current.entry.key)"
                    @click.stop
                  />
                  <div :id="`${rowIdPrefix}-${current.entry.key}`">
                    <slot
                      name="row"
                      v-bind="getSlotProps({ current, row, group })"
                    />
                  </div>
                  <RowSwipeActions
                    v-if="swipe.key === current.entry.key"
                    :class="css.listView_swipeActions"
                    :ids="current.ids"
                    @done="swipe.close()"
                  />
                </li>
              </template>
            </MotionList>
            <slot
              v-if="!collapsed.has(group.key)"
              name="groupFooter"
              :group="group"
            />
          </template>
        </section>
      </template>

      <template v-else>
        <section
          v-for="group in groups"
          :key="group.key"
          :aria-label="group.label"
          :class="[css.listView_column, dropTarget === group.key && css.listView_column_target]"
          @dragover="dragOver($event, group)"
          @dragleave="dropTarget = dropTarget === group.key ? null : dropTarget"
          @drop="drop($event, group)"
        >
          <h2 :class="css.listView_columnHead">
            <ListGroupMarker
              v-if="group.marker"
              :marker="group.marker"
            />
            <span :class="[css.listView_columnLabel, group.monospace && css.listView_mono]">{{ group.label }}</span>
            <!-- Still on its way, the real head with no count over its ghost cards (first run and loading D17, ES30). -->
            <span
              v-if="group.arrived"
              :class="css.listView_count"
            >
              {{ group.rows.length }}
            </span>
          </h2>
          <slot
            v-if="!group.arrived"
            name="arriving"
            :group="group"
            place="column"
          >
            <StillArriving place="column" />
          </slot>
          <NothingThere
            v-else-if="group.rows.length === 0"
            place="column"
          />
          <!-- Focusable, as a tall column scrolls on its own: its scroll must be reachable from the keyboard. -->
          <MotionList
            v-else
            :key="scrollKey"
            :class="[css.listView_cards, arriving.has(group.key) && css.listView_arrived]"
            :data-route-scroll="scrollKey && `list-column:${scrollKey}:${group.key}`"
            tabindex="0"
            data-screen-keys
            @animationend.self="dropArriving(group.key)"
          >
            <template
              v-for="row in group.rows"
              :key="getDrawnKey(row)"
            >
              <li
                v-for="current in shownByRow.get(row.key)?.filter(shown => !shown.memberOf)"
                :key="getDrawnKey(current.entry)"
                :class="[
                  css.listView_card,
                  current.parent && css.listView_card_nested,
                  selectedCard?.entry.key === current.entry.key && css.listView_card_selected,
                  isChecked(current.entry.key) && css.listView_card_checked,
                  dragged?.key === current.entry.key && css.listView_card_dragged,
                ]"
                :aria-current="selectedCard?.entry.key === current.entry.key ? 'true' : undefined"
                :data-entry-key="current.entry.key"
                :draggable="!current.parent && isDraggable(row, group) ? 'true' : undefined"
                @click="openEntry(current.entry.key)"
                @dragstart="startDrag($event, row, group)"
                @dragend="endDrag"
              >
                <slot
                  name="card"
                  v-bind="getSlotProps({ current, row, group })"
                />
              </li>
            </template>
          </MotionList>
          <slot
            v-if="group.arrived"
            name="groupFooter"
            :group="group"
          />
        </section>
      </template>

      <slot
        v-if="
          layout === 'list' &&
          !groupsArriving &&
          (groups.length === 0 || groups.some(group => !collapsed.has(group.key)))
        "
        name="end"
        :rows-shown="placed.size"
      />
    </div>
    <template #content>
      <slot
        name="contextMenu"
        :ids="menuIds"
        :open="openFromMenu"
        :merge="menuMerge"
      />
    </template>
  </ContextMenu>
</template>

<style lang="scss" module="css">
.listView {
  flex: 1;
  min-height: 0;
  padding: $spacing-4 0;
  overflow-y: auto;
}

.listView_board {
  @include focus-ring;

  display: flex;
  gap: $spacing-12;
  align-items: flex-start;
  padding: $spacing-12 $spacing-16 $spacing-16;
  overflow-x: auto;
}

// Nothing listed: the owner's whole-screen note (`EmptyState`, `flex: 1`) fills the list's area and centres in it, on
// the board too (first run and loading ES1, D19).
.listView_empty {
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.listView_groupHeader {
  display: flex;
  gap: $spacing-10;
  align-items: center;
  padding: 10px $spacing-16 6px;
  font-size: $font-size-xs;
  font-weight: $font-weight-medium;
  color: $color-fg-2;
}

// Laid out as the toggle of a group that has arrived (`Button`, `link`).
.listView_groupLabel {
  display: inline-flex;
  gap: 7px;
  align-items: center;
}

.listView_chevron {
  width: 14px;
  height: 14px;
  color: $color-fg-3;
}

.listView_count {
  font-family: $font-family-mono;
  font-weight: $font-weight-normal;
  color: $color-fg-dim;
}

.listView_detail {
  display: inline-flex;
  gap: $spacing-4;
  align-items: center;
  font-weight: $font-weight-normal;
  color: $color-fg-dim;
}

.listView_detailIcon {
  width: 11px;
  height: 11px;
}

.listView_mono {
  font-family: $font-family-mono;
}

.listView_rows,
.listView_cards {
  padding: 0;
  margin: 0;
  list-style: none;
}

// A group that was still arriving: its rows fade in where its ghosts stood (first run and loading D9).
.listView_arrived {
  @include motion {
    animation: global(motion-fade-in) $motion-open ease-out;
  }
}

.listView_row {
  @include row-surface;

  // The row surface's inset, its left edge past the room a phone's checkbox takes while selecting (none otherwise).
  --row-surface-inset: #{$spacing-2} #{$spacing-8} #{$spacing-2} calc(var(--row-check-room, 0px) + #{$spacing-8});

  cursor: default;
}

// A row indented under another (`ItemRow`, `StackRow`: its text 42px in, a pull request of a nested stack's 66px): its
// surface starts 8px before its text, clear of the rail.
.listView_row_depth1 {
  --row-surface-inset: #{$spacing-2} #{$spacing-8} #{$spacing-2} calc(var(--row-check-room, 0px) + 34px);
}

.listView_row_depth2 {
  --row-surface-inset: #{$spacing-2} #{$spacing-8} #{$spacing-2} calc(var(--row-check-room, 0px) + 58px);
}

// A stack's pull requests under an issue (D12, D23): a rail below the icon of what expands them — the issue's, or a
// nested stack's header's (`ItemRow`, `StackRow`: 16px and 42px in, icons 15px wide).
.listView_row_rail1::before,
.listView_row_rail2::before {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  content: '';
  background: $color-border-2;
}

.listView_row_rail1::before {
  left: calc(var(--row-check-room, 0px) + #{$spacing-16 + 7px});
}

.listView_row_rail2::before {
  left: calc(var(--row-check-room, 0px) + #{42px + 7px});
}

.listView_row_selected {
  @include row-selected;
}

.listView_row_checked::after,
.listView_row_checked:hover::after {
  background: rgba($color-accent, 0.1);
}

// Selecting on a phone (mobile D28, MB117): a checkbox in the room left of the row, beside its first line; its surface
// starts past it.
.listView_row_selecting {
  --row-check-room: #{$spacing-32};

  padding-left: var(--row-check-room);
}

.listView_rowCheck {
  position: absolute;
  top: $spacing-12;
  left: $spacing-12;
}

// A row checked there looks as the desktop's selected row: its surface filled, in the accent's outline.
.listView_row_ticked {
  @include row-selected;
}

.listView_row.listView_row_unmatched {
  @include dimmed-content;
}

// On a phone (mobile D27): a horizontal swipe is the row's, a vertical one the list's scroll, a pinch the page's zoom;
// a row slid left leaves no room to scroll sideways into.
.listView_swipeable {
  overflow-x: hidden;

  .listView_row {
    touch-action: pan-y pinch-zoom;
  }
}

// Sliding back or open once the finger lifts.
.listView_row_settling {
  @include motion {
    transition: translate $motion-open ease-out;
  }
}

// Just past the row's right end, sliding in with it.
.listView_swipeActions {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 100%;
}

.listView_column {
  @include board-column;

  max-height: 100%;
}

.listView_column_target {
  border-color: $color-accent;
}

.listView_columnHead {
  @include board-column-head;

  flex: none;
  font-size: $font-size-md;
  font-weight: $font-weight-medium;
  color: $color-fg;
}

.listView_columnLabel {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.listView_cards {
  display: flex;
  flex-direction: column;
  gap: $spacing-8;
  min-height: 0;
  overflow-y: auto;
}

.listView_card {
  flex: none;
  cursor: default;
  background: $color-bg-3;
  border: 1px solid $color-border;
  border-radius: $radius-lg;

  &:hover {
    border-color: $color-border-2;
  }

  &[draggable='true'] {
    cursor: grab;
  }
}

.listView_card_nested {
  margin-top: -$spacing-4;
  margin-left: $spacing-16;
}

.listView_card_selected,
.listView_card_selected:hover {
  background: $color-sel;
  border-color: $color-accent;
}

.listView_card_checked {
  background: rgba($color-accent, 0.1);
}

.listView_card_dragged {
  opacity: 0.5;
}
</style>

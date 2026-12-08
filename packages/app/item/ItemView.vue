<!-- An opened issue or pull request (D9): the same view in a panel beside the screen or a page of its own. The header names the item and holds the way through the list (`K`/`J`, "3 / 13"), the other arrangement — "Open full screen" in the panel, "Back to the panel" on a page, not offered there when the window has no room for the panel (`ItemNavigation.panelFits`); `⇧Enter` opens full screen, never from a text field, and on a page expanded from the panel Escape goes back to it ("Close full screen") — GitHub (`O`) and close (`Esc`, which the owner may take as a step back to the panel); its reference (`skyline-labs/portal #1187 ▾`) opens the item menu (M1–M2, also `⌘.`): every action the user may take on the item, grouped as a list's context menu groups them, each with its key. On a phone (mobile MB33, MB62) the header (`ItemHeader`) is the phone's top bar: back at the left, naming what it returns to (`backTitle`: the list, or the repository with none), previous and next at the right while the item is in a list, nothing else — and the reference heads the title instead, opening the item menu at the bottom (D45, `Menu`'s sheet). Its width below the header decides the layout, not the arrangement (measured, `twoColumns`): a summary — the stack, the heading, where a pull request stands (`PullRequestMerge`), its reviews and checks, what it closes, the properties and projects — then the timeline (`ItemThread`). Narrower than 1000px on a page, 1300px in the panel (a panel that wide is dragged so on purpose), they scroll as one column, the panel as it always was and a page centred at the reading width; from there they stand side by side and scroll as one, the wheel scrolling them wherever the pointer is: the summary at the left in a column of its own (`ColumnSplit`: 440px by default, its edge dragged or moved by the arrow keys from 360 to 560px, the width kept on this device, the timeline keeping 560px), sticky in that scroll (`StickyFit`: at the top while it fits the view, once taller scrolled until its bottom meets the view's, then kept there), the timeline beside it. In the panel the two take its width, the thread at most the reading width; on a page they stand in a box of their own, centred, with two widths the user chooses: the box's, a maximum, its left or right edge dragged (or moved by the arrow keys) symmetrically, synced with the user's settings, from the two columns' narrowest (360 + 560px) to the width there is — dragged to the edge, all the width there is in any window — by default the summary's 440px beside a timeline at the reading width, a narrower window drawing it narrower without changing it; and the summary's, inside it, its edge moving only the edge between the columns, the thread filling the timeline. The columns and their edges run the whole scroll, at least the view's height. Unlike the app's other columns the two are one surface, the edges drawn only while hovered, dragged or focused, both columns' content 24px from every edge in the panel, 32px on a page, so the edge between them lies midway; the summary moves between the two places as it is (`Teleport`), nothing in it remounted. A pull request in a stack shows the stack's map (`StackMap`, stacked PRs D25, D27): in one column the stack bar (`StackBar`) is pinned above the content and the map's rows are the content's first block, scrolling away under the bar like the rest — nothing above the content ever changes height; once they are out of view a click on the bar drops a copy of them over the content, sliding out of the bar (D38), closed by Escape, a click outside, any scroll of the content, opening a pull request or the rows coming back into view; every pull request of the stack opens at the top, its rows in view; in two columns there is no bar, the map naming the stack at the top of the summary. On a phone (mobile D29) the bar is the phone's strip under the top bar — "Stack · 2 of 4", the pips, ← and → — and the content has no rows: a tap on the strip drops them (D48). A phone shows no key hints anywhere in the item (mobile D52, `KeyHintsContext`), and "Merge pull request", which it has no panel for yet (D4), opens the pull request on github.com. The thread ends in the composer (`ItemThreadComposer`), scrolling with the rest — nothing is pinned to the bottom: `R` brings it into view and puts the cursor in it (⌘↵ posts); on a phone (mobile D51) the thread ends with its last card and the composer is docked above the keyboard instead (`PhoneKeyboardDock`), grown from the command line's pill (`focusComposer`) — one composer on screen, the command line's ⌘ aside while it is open — and back to the pill once a comment, a close or a reopen goes, Escape is pressed or the screen around it is tapped, what is typed kept in the item's draft; the thread's scroll ends above it; for a pull request `D` opens its review and `⇧O` its changed files on GitHub. With `editing`, what the user may change is changed here (M3): `A`, `L`, `M` open the pickers of assignees, labels and milestone, `S`, `P`, `I` those of the first project's status, priority and iteration, `⇧R` asks for reviews, `⇧M` opens the merge panel for a pull request the user may merge (merging D9), `T` the issue type's, and `⇧X` closes or reopens it as the composer's button does — an issue as completed, not planned being in the button's menu and the item menu. What the user may not change is shown but not offered (K1b). On its page, not on a phone, the thread has the reading cursor (D44, `useReadingCursor`), starting on the comment the address links to, else on the first stop on screen: ↓ ↑ and PageDown PageUp move it, `[` `]` step between comments, `]` unfolding the fold before the next one; `R` replies in the code thread it is in, else goes to the composer, `.` opens its card's menu, `Q` quotes it, `H` resolves or unresolves its code thread and `W` edits it — each only where the card's menu or the thread offers it; `?` lists those keys first (`useItemKeySheet`, F30), and the card's menu shows `W` and `Q` beside Edit and Quote reply (F31). In the panel the list beside it keeps ↓ ↑ and `[` `]`, and nothing is marked. -->
<script lang="ts">
/**
 * From this width of an opened item below its header on a page, it stands in two columns: an issue's summary and
 * timeline, a workflow's runs and details.
 */
export const TWO_COLUMNS_WIDTH = 1000;
/** The same in the panel: later, so a panel dragged a little wider does not already split. */
export const PANEL_TWO_COLUMNS_WIDTH = 1300;

/**
 * The summary's column: 440 px by default, dragged from 360 to 560 px. The timeline keeps 560 px beside it, so at the
 * narrowest two columns the summary has its default width.
 */
const SUMMARY_WIDTH = { key: 'itemSummary', default: 440, min: 360, max: 560 };
const TIMELINE_MIN_WIDTH = 560;
/** The thread's width at most in the panel, and the timeline's by default on a page: `$item-reading-width`. */
const READING_WIDTH = 920;
/** On a page in two columns, each column's content this far from its edges: `$item-column-inset` there. */
const PAGE_COLUMN_INSET = 32;
/**
 * On a page in two columns, the box the two stand in (and a workflow run's page, which shares its width setting), centred, its edges dragged symmetrically: as wide as the summary
 * beside a timeline at the reading width by default, at least as wide as the two columns at their narrowest.
 */
export const PAGE_WIDTH = {
  default: SUMMARY_WIDTH.default + READING_WIDTH + 2 * PAGE_COLUMN_INSET,
  min: SUMMARY_WIDTH.min + TIMELINE_MIN_WIDTH,
};
</script>

<script lang="ts" setup>
import { filterNotNull } from '@nzyme/utils/array/filterNotNull.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { injectContext, provideContext } from '@nzyme/vue-utils/context.js';
import { onWindowEvent } from '@nzyme/vue-utils/onWindowEvent.js';
import { useIntersectionObserver } from '@nzyme/vue-utils/useIntersectionObserver.js';
import type { LucideIcon } from 'lucide-vue-next';
import { ChevronDown, CircleCheck, RotateCcw } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';

import { bindCommand } from '@/commands/bindCommand.js';
import CommandMenuSections from '@/commands/CommandMenuSections.vue';
import { formatAriaKeyShortcuts } from '@/commands/formatAriaKeyShortcuts.js';
import { keyOf } from '@/commands/keyOf.js';
import type { BoundCommand } from '@/commands/CommandTypes.js';
import type { AnyAppCommand } from '@/commands/defineAppCommand.js';
import {
  comment,
  commentMenu,
  editComment,
  itemMenu,
  lineDown,
  lineUp,
  nextTab,
  openFullScreen,
  openOnGitHub,
  pageDown,
  pageUp,
  previousTab,
  quoteComment,
  resolveThread,
  review,
} from '@/commands/definitions/index.js';
import { useCommands } from '@/commands/useCommands.js';
import { useEditCommands } from '@/commands/useEditCommands.js';
import { quoteIntoDraft } from '@/comments/quoteIntoDraft.js';
import Avatar from '@/components/Avatar.vue';
import ColumnSplit from '@/components/ColumnSplit.vue';
import { KeyHintsContext } from '@/components/KeyHintsContext.js';
import LabelPill from '@/components/LabelPill.vue';
import Menu from '@/components/Menu.vue';
import MenuLabel from '@/components/MenuLabel.vue';
import MenuSeparator from '@/components/MenuSeparator.vue';
import MenuShortcut from '@/components/MenuShortcut.vue';
import StatePill from '@/components/StatePill.vue';
import type { StatePillTone } from '@/components/StatePill.vue';
import StickyFit from '@/components/StickyFit.vue';
import { useMaxWidth } from '@/components/useMaxWidth.js';
import WidthHandle from '@/components/WidthHandle.vue';
import type { FailedComment, FailedTextEdit } from '@/edits/CommentDrafts.js';
import type { EditRequest } from '@/edits/EditTypes.js';
import { usePickerOptions } from '@/edits/usePickerOptions.js';
import { getItemKind } from '@/lists/utils/getItemKind.js';
import { countMergeChecks } from '@/merge/countMergeChecks.js';
import { isAutoMergeAllowed } from '@/merge/isAutoMergeAllowed.js';
import { MergeContext } from '@/merge/MergeContext.js';
import type { MergeCheck } from '@/merge/MergeTypes.js';
import { getReadingCursorTop } from '@/reading/getReadingCursorTop.js';
import { provideReadingCursor } from '@/reading/ReadingCursor.js';
import type { ReadingCursor } from '@/reading/ReadingCursor.js';
import { useReadingCursor } from '@/reading/useReadingCursor.js';
import type { ReviewThread } from '@/review/threads/ReviewThread.js';
import type { ReviewWriting } from '@/review/writing/ReviewWriting.js';
import { Browser } from '@/services/Browser.js';
import { PhoneLayout } from '@/shell/PhoneLayout.js';
import PhoneKeyboardDock from '@/shell/PhoneKeyboardDock.vue';
import type { ItemDetail } from '@/store/ItemDetailTypes.js';
import type { Item } from '@/store/ItemTypes.js';
import type { StackDescription } from '@/store/stacks/describeStack.js';
import { TrackingStore } from '@/tracking/TrackingStore.js';
import { formatTimeAgo } from '@/utils/formatTimeAgo.js';
import { getGitHubColor } from '@/utils/getGitHubColor.js';
import { parseRepositoryName } from '@/utils/parseRepositoryName.js';
import { getRepositoryDispatchBlock } from '@/workflows/utils/getRepositoryDispatchBlock.js';

import { getItemMenuSections } from './getItemMenuSections.js';
import type { ItemEditing } from './ItemEditing.js';
import ItemHeader from './ItemHeader.vue';
import ItemProjects from './ItemProjects.vue';
import ItemProperties from './ItemProperties.vue';
import { formatShortReference } from './itemRoutes.js';
import type { ItemArrangement, ItemReference } from './itemRoutes.js';
import * as l from './ItemView.loc.js';
import LinkedItems from './LinkedItems.vue';
import PullRequestChecks from './PullRequestChecks.vue';
import PullRequestMerge from './PullRequestMerge.vue';
import PullRequestReviews from './PullRequestReviews.vue';
import StackBar from './StackBar.vue';
import StackMap from './StackMap.vue';
import type { StackNeighbours } from './StackMap.vue';
import ItemThread from './thread/ItemThread.vue';
import type { ThreadStopActions } from './thread/ItemThread.vue';
import ItemThreadComposer from './thread/ItemThreadComposer.vue';
import { useItemActionCommands } from './useItemActionCommands.js';
import { useItemKeys } from './useItemArrangement.js';
import { useItemKeySheet } from './useItemKeySheet.js';
import { useStackTabCommand } from './useStackTabCommand.js';

const props = withDefaults(
  defineProps<{
    /** The item's row: what shows at once. */
    item: Item;
    /** Body, comments, checks, reviews and every project field; `null` while being read. */
    detail: ItemDetail | null;
    arrangement: ItemArrangement;
    /** Escape goes back to the panel the page was expanded from (`ItemArrangementViewModel.closesToPanel`). */
    closesToPanel?: boolean;
    /** Where the item is in the list it was opened from (1-based); `null` when it is not in one. */
    position?: { index: number; count: number } | null;
    /** The issues a pull request closes, those known. */
    closes?: readonly Item[];
    /** Epoch ms the ages are counted to. */
    now: number;
    /** Reads the middle of the thread not read yet, its events and comments (the fold, F5). */
    loadThreadMiddle: () => Promise<void>;
    /** None of its detail is on this device and GitHub did not give it (F16). */
    detailFailed?: boolean;
    /** Reads its detail again after {@link detailFailed}. */
    readDetailAgain?: () => Promise<void>;
    /** The address's fragment without `#` (`''` for none): the comment it names is shown and marked in the thread. */
    linkedAnchor?: string;
    /** What the user may change and the pickers offer; without it the view only shows. */
    editing?: ItemEditing | null;
    /** The stack a pull request is in, with two or more of its pull requests in the copy: its map shows (D25). */
    stack?: StackDescription | null;
    /** What `K` and `J` open from it: the stack's map marks those rows. */
    neighbours?: StackNeighbours | null;
    /**
     * A pull request's checks with which of them the base branch requires, once its merge options are read (merging
     * D13): a failing required one is tagged, and the standing weighs only the required ones, as the merge panel does.
     */
    mergeChecks?: readonly MergeCheck[] | null;
    /** The viewer may turn auto-merge on, as its merge options said; `null` until they are read. */
    viewerCanEnableAutoMerge?: boolean | null;
    /** The user's comments GitHub did not take, in the order they were written. */
    failedComments?: readonly FailedComment[];
    /** The user's edits of its comments and description GitHub did not take. */
    failedEdits?: readonly FailedTextEdit[];
    /** A pull request's review threads, as code review reads them: its thread's reviews hold them. */
    reviewThreads?: readonly ReviewThread[];
    /** They are being read, none read before: the thread is busy. */
    reviewThreadsLoading?: boolean;
    /** Code review's writing of the pull request: the viewer's draft review, replies and resolving go through it. */
    reviewWriting?: ReviewWriting | null;
    /** With no draft open, a reply starts one rather than goes at once: code review's setting (D17). */
    reviewDraftFirst?: boolean;
    /** When the user last looked at the item before opening it (`ItemLookedStore`): its thread marks what is new since. */
    lookedAt?: number | null;
    /** When the user opened the item: what they post after it does not move the thread's line. */
    openedAt?: number | null;
    /**
     * On a phone, what back returns to (mobile D20): the list's name ("Issues"), or with no list the repository's;
     * left out, back says only "Back".
     */
    backTitle?: string;
  }>(),
  // Vue reads a boolean prop not given as `false`: not given is not known.
  { viewerCanEnableAutoMerge: null },
);

const emit = defineEmits<{
  /** Escape and the close button; on a phone back in the top bar (mobile D20). */
  close: [];
  previous: [];
  next: [];
  /** "Open full screen" (`⇧Enter`) or "Back to the panel" (Escape where the page was expanded from it): the other arrangement is wanted. */
  arrange: [arrangement: ItemArrangement];
  /** A linked item was picked. */
  open: [reference: ItemReference];
  /** A pull request picked in the stack's map: it takes this one's place, as `K`/`J` do. */
  openInPlace: [id: string];
  /** `D`: the pull request's review (code review's D2, always a page of its own). */
  review: [];
  /** The user changed something. */
  edit: [request: EditRequest];
  /** A comment GitHub did not take is to be sent again. */
  retryComment: [id: number];
  /** A comment GitHub did not take is to be dropped. */
  discardComment: [id: number];
  /** An edit GitHub did not take, of a comment or (`null`) the description, was cancelled. */
  discardEdit: [commentId: string | null];
  /** "Add to project" opened: the projects to offer are wanted. */
  needProjects: [];
  /** "Merge pull request" (`⇧M`): the merge panel is wanted for the pull request. */
  merge: [];
}>();

/** What is typed into the comment box and not posted yet. */
const commentDraft = defineModel<string>('commentDraft', { default: '' });
/** A file is still uploading into the comment box: a close, which would post what is typed, waits for it. */
const composerUploading = ref(false);
const t = useTranslate();
const browser = useService(Browser);
const phone = useService(PhoneLayout);
const tracking = useService(TrackingStore);
// A phone shows no key hints anywhere in the item (mobile D52): its buttons, properties, menus and tooltips.
provideContext(KeyHintsContext, {
  get hidden() {
    return phone.active;
  },
});
/** Merging, where the screen offers it: how the session's last merge of a pull request ended (PM38). */
const merging = injectContext(MergeContext, { optional: true });
const pickerOptions = usePickerOptions();
const editCommands = useEditCommands();
const actions = useItemActionCommands();
const composerRef = useTemplateRef<InstanceType<typeof ItemThreadComposer>>('composer');
const dockedComposerRef = useTemplateRef<InstanceType<typeof ItemThreadComposer>>('dockedComposer');
/** On a phone, the composer docked above the keyboard (mobile D51): grown from the command line's pill. */
const composing = ref(false);
/** How much of the window's bottom the docked composer covers, the keyboard included: the scroll ends above it. */
const dockCover = ref(0);
const threadRef = useTemplateRef<InstanceType<typeof ItemThread>>('thread');
const propertiesRef = useTemplateRef<InstanceType<typeof ItemProperties>>('properties');
const projectsRef = useTemplateRef<InstanceType<typeof ItemProjects>>('projects');
const reviewsRef = useTemplateRef<InstanceType<typeof PullRequestReviews>>('reviews');
const bodyRef = useTemplateRef<HTMLElement>('body');
const columnsRef = useTemplateRef<HTMLElement>('columns');
const summaryColumnRef = useTemplateRef<HTMLElement>('summaryColumn');
const scrollRef = useTemplateRef<HTMLElement>('scroll');
const stackRowsRef = useTemplateRef<HTMLElement>('stackRows');
const stackBarRef = useTemplateRef<InstanceType<typeof StackBar>>('stackBar');
const stackDropRef = useTemplateRef<HTMLElement>('stackDrop');
const itemMenuOpen = ref(false);
/** In one column, the stack's rows at the top of the content are in view (D27): the bar has nothing to drop. */
const stackRowsInView = ref(true);
/** In one column, a copy of the stack's rows dropped from the bar over the content (D27, SP84). */
const stackDropped = ref(false);
/** The item's width below the header, panel or page: it decides the layout, not the arrangement. */
const bodyWidth = ref(0);
/** From {@link TWO_COLUMNS_WIDTH} or {@link PANEL_TWO_COLUMNS_WIDTH}: the summary in a column of its own, the timeline beside it. */
const twoColumns = computed(
  () => bodyWidth.value >= (props.arrangement === 'panel' ? PANEL_TWO_COLUMNS_WIDTH : TWO_COLUMNS_WIDTH),
);
/** The width the scroll of the columns shows, without its scrollbar: the page's box is at most as wide. */
const columnsWidth = ref(0);
/** A page in two columns: the columns stand in a centred box whose width the user chooses. */
const pageBox = computed(() => props.arrangement === 'page' && twoColumns.value);
const pageWidth = useMaxWidth({
  saved: () => tracking.itemPageWidth,
  save: width => tracking.setMaxWidth('itemPageWidth', width),
  default: PAGE_WIDTH.default,
  min: PAGE_WIDTH.min,
  room: columnsWidth,
});
/** On its page, not on a phone (mobile D52): the thread has the reading cursor (D44), its keys and its marking. */
const reading = computed(() => props.arrangement === 'page' && !phone.active);
const cursor = shallowRef<ReadingCursor | null>(null);
// In the panel no stop is marked: the list beside it has the keyboard.
provideReadingCursor(computed(() => (reading.value ? cursor.value : null)));
const readingCursor = useReadingCursor({
  scroller: getScroller,
  cursor,
  isActive: reading,
  coveredBottom: dockCover,
});
/** The item and the linked comment the cursor was placed for as it opened: placed again only for another one. */
let placedFor: { itemId: string; anchor: string | null } | null = null;

// Measured before the first paint, so a page opens in two columns rather than one for a frame. The body decides the
// layout, not the scroll inside it, whose scrollbar comes and goes with the layout.
let bodyObserver: ResizeObserver | undefined;
onMounted(() => {
  const body = bodyRef.value;
  const columns = columnsRef.value;
  if (!body || !columns) {
    return;
  }

  bodyWidth.value = body.clientWidth;
  columnsWidth.value = columns.clientWidth;
  bodyObserver = new ResizeObserver(() => {
    bodyWidth.value = body.clientWidth;
    columnsWidth.value = columns.clientWidth;
  });
  bodyObserver.observe(body);
  bodyObserver.observe(columns);
});
onBeforeUnmount(() => bodyObserver?.disconnect());

// D25: every pull request of a stack opens with its rows in view, and the router opens it at the top
// (`shell/routeScroll.ts`). Opening one takes the dropped rows away (D27).
watch(
  () => props.item.id,
  () => {
    stackDropped.value = false;
    if (props.stack) {
      stackRowsInView.value = true;
    }
  },
);

// The bar and its dropped rows are one column's: the layout changing takes them away.
watch(twoColumns, () => {
  stackDropped.value = false;
});

// The cursor starts on the comment the address links to, else on the first stop on screen: as the item opens, another
// opens in its place, it comes to its page, or the linked comment shows up once read.
watch(
  [() => props.item.id, () => props.detail, () => props.reviewThreads, () => props.linkedAnchor, reading],
  placeCursor,
  { immediate: true, flush: 'post' },
);

// D27: whether the rows at the top of the content are in view; back in view, the dropped copy has no reason to stay.
useIntersectionObserver({
  element: stackRowsRef,
  options: () => ({ root: scrollRef.value }),
  onVisible: () => {
    stackRowsInView.value = true;
    stackDropped.value = false;
  },
  onHidden: () => {
    stackRowsInView.value = false;
  },
});

const pr = computed(() => (props.item.kind === 'pullRequest' ? props.item : null));
const issueDetail = computed(() => (props.detail?.kind === 'issue' ? props.detail : null));
const prDetail = computed(() => (props.detail?.kind === 'pullRequest' ? props.detail : null));
const requiredCheckIds = computed(() =>
  props.mergeChecks ? props.mergeChecks.filter(check => check.isRequired).map(check => check.id) : null,
);
const checkCounts = computed(() => (props.mergeChecks ? countMergeChecks(props.mergeChecks) : null));
/** A failing check that is an Actions job offers "Re-run job" (W64): only with write access known, as on a run's page. */
const canRerunJobs = computed(() => getRepositoryDispatchBlock(props.editing?.metadata ?? undefined) === null);
/** Only a tracked repository has runs' pages (actions D4): a check of any other's run opens on GitHub. */
const runsInApp = computed(() =>
  tracking.isTracked({ kind: 'repository', nameWithOwner: props.item.repository.nameWithOwner }),
);
const autoMergeAllowed = computed(() => isAutoMergeAllowed(props.editing?.metadata, props.viewerCanEnableAutoMerge));
const issueType = computed(() => (props.item.kind === 'issue' ? props.item.issueType : null));
/** `owner/name#123`: what the item menu and the pickers name it by. */
const referenceText = computed(() => `${props.item.repository.nameWithOwner}#${props.item.number}`);

const state = computed((): { icon: LucideIcon; tone: StatePillTone; text: string } => {
  const { item } = props;
  const kind = getItemKind(item);
  if (item.kind === 'pullRequest') {
    // Its state in words, by the tone of its icon.
    const key: `${StatePillTone}PullRequest` = `${kind.tone}PullRequest`;
    return { ...kind, text: t(l[key]) };
  }

  if (item.state === 'OPEN') {
    return { ...kind, text: t(l.open) };
  }

  switch (item.stateReason) {
    case 'NOT_PLANNED':
      return { ...kind, text: t(l.closedNotPlanned) };
    case 'DUPLICATE':
      return { ...kind, text: t(l.closedDuplicate) };
    default:
      return { ...kind, text: t(l.closedCompleted) };
  }
});

const permissions = computed(() => props.editing?.permissions ?? null);
/** Without `editing` nothing is known to stop a comment, as before the repository is read. */
const canComment = computed(() => props.editing == null || permissions.value?.comment === true);
/** Why the user can't comment, when the composer can say it: an archived repository, a locked conversation. */
const readOnly = computed(() => {
  const { editing } = props;
  if (!editing || canComment.value) {
    return null;
  }

  if (editing.metadata?.isArchived) {
    return 'archived';
  }

  return props.detail?.locked ? 'locked' : null;
});
const viewer = computed(() =>
  props.editing ? { login: props.editing.viewerLogin, avatarUrl: props.editing.viewerAvatarUrl } : null,
);
/** Who opened the item and who commented on it, in the thread's order: whom `@` suggests first. */
const threadPeople = computed(() =>
  filterNotNull([props.item.author, ...(props.detail?.comments.nodes ?? []).map(node => node.author)]),
);
const reviewerOptions = computed(() =>
  permissions.value?.reviewers && props.editing?.metadata
    ? pickerOptions.assignees([props.editing.metadata], props.editing.viewerLogin)
    : null,
);
const opened = computed(() => {
  const ago = formatTimeAgo(Date.parse(props.item.createdAt), props.now);
  const { author } = props.item;
  return { author, text: t(l.openedBy, { author: author?.login ?? t(l.deletedUser), ago }) };
});

/** The key of the item menu, on its trigger and in its footer. */
const itemMenuKey = keyOf(itemMenu);
/** What a list's context menu offers that the item menu leaves out: GitHub has its button beside it, full screen its own. */
const OUTSIDE_ITEM_MENU: ReadonlySet<AnyAppCommand> = new Set([openOnGitHub, openFullScreen]);

/**
 * The item menu's groups (M1–M2): the item's actions as a list's context menu lays them out — but GitHub and full
 * screen, which have their buttons in the header.
 */
const itemMenuSections = computed(() =>
  itemMenuOpen.value
    ? getItemMenuSections(
        [...getEditCommands(), ...getItemCommands()].filter(command => !OUTSIDE_ITEM_MENU.has(command.definition)),
        props.item.kind,
      )
    : [],
);

defineExpose({
  /** Puts the cursor in the comment box; on a phone, the composer docked above the keyboard opens first. */
  focusComposer,
  /**
   * Before the item is left: an edit with changes in its thread asks first (`true`), and the item stays; its Discard
   * calls `go`, to leave as the user was.
   */
  askToLeave: (go: () => void) => threadRef.value?.askToLeave(go) ?? false,
  /** An edit is open in the thread, changed or not (`ItemThread`); reactive. */
  hasOpenEditor: computed(() => threadRef.value?.hasOpenEditor ?? false),
});

// Escape takes the dropped stack rows away, or else closes the item; `K`/`J` step through the list it was opened from.
const keys = useItemKeys({
  place: 'item',
  arrangement: () => props.arrangement,
  closesToPanel: () => props.closesToPanel,
  // Part of the item's Escape rather than a command of the copy's own: one Escape in the help sheet. Not a `data-layer`
  // either: that would cover the screen and switch `J`/`K` off while the rows are dropped.
  onEscape: () => {
    if (!stackDropped.value) {
      return false;
    }

    stackDropped.value = false;
    return true;
  },
  close: () => emit('close'),
  arrange: arrangement => emit('arrange', arrangement),
  previous: () => emit('previous'),
  next: () => emit('next'),
});

// ⌘J, the menu's Stack tab: a pull request picked takes this one's place, as a row of the stack's map does. Over a review
// it wins the review's own (`CommandRegistry.tabs`).
const stackTabCommand = useStackTabCommand({
  place: 'item',
  stack: () => props.stack ?? null,
  currentId: () => props.item.id,
  open: pullRequest => emit('openInPlace', pullRequest.id),
});

// The item's actions: its edits (the inline pickers by their keys, their values in the command menu's submenus) and
// the rest — comment, reviews, GitHub, the link, the arrangement, the stack.
useCommands(
  () => [...getEditCommands(), ...getItemCommands(), stackTabCommand()],
  () => ({
    kind: 'item',
    label: formatShortReference(props.item),
    title: props.item.title,
  }),
);

// The thread's reading cursor and what it acts on: apart from the item's actions, rebound as the cursor moves.
useCommands(getReadingCommands);
useItemKeySheet(() => reading.value);

// D27: a click outside the dropped rows and the bar takes them away; the bar's own click toggles them.
onWindowEvent('pointerdown', event => {
  const { target } = event;
  if (!stackDropped.value || !(target instanceof Node)) {
    return;
  }

  const bar = stackBarRef.value?.$el;
  if (stackDropRef.value?.contains(target) || (bar instanceof Node && bar.contains(target))) {
    return;
  }

  stackDropped.value = false;
});

// Off the phone's layout the composer is the thread's again, with what is typed.
watch(
  () => phone.active,
  active => {
    if (!active) {
      composing.value = false;
    }
  },
);

/**
 * The comment box takes the cursor, its end in view; on a phone the docked composer opens first. Kept in the gesture
 * that asked (no timer between): iOS raises the keyboard only for a focus a tap runs.
 */
async function focusComposer() {
  if (phone.active && !composing.value) {
    composing.value = true;
    await nextTick();
  }

  await (dockedComposerRef.value ?? composerRef.value)?.focus();
}

/** What the docked composer does — a comment, a close or a reopen — goes as the thread's would; the pill is back. */
function editFromDock(request: EditRequest) {
  edit(request);
  composing.value = false;
}

/**
 * Escape in the comment box leaves it, what is typed staying, and the item stays open: the key is the field's (commands
 * D11), and its next Escape the item's.
 */
function leaveComposer(event: KeyboardEvent) {
  if (event.target instanceof HTMLElement) {
    event.target.blur();
  }
}

/** Escape in the docked composer: back to the pill, the item stays. */
function leaveDock(event: KeyboardEvent) {
  event.preventDefault();
  composing.value = false;
}

/** Scrolling the content, either way, takes the dropped rows away: they belong to where the reader was. */
function onContentScroll() {
  stackDropped.value = false;
}

function getEditCommands(): BoundCommand[] {
  const { editing, item } = props;
  if (!editing) {
    return [];
  }

  return editCommands({
    place: 'item',
    section: 'item',
    items: [item],
    metadata: editing.metadata ? [editing.metadata] : [],
    loading: editing.metadata === null,
    viewerLogin: editing.viewerLogin,
    getPermissions: () => editing.permissions,
    places: (props.detail?.projects ?? []).filter(place => place.viewerCanUpdate),
    now: props.now,
    edit,
    merge,
    mergeExternal: phone.active,
    mergeChecks: checkCounts.value,
    viewerCanEnableAutoMerge: props.viewerCanEnableAutoMerge,
    pullRequestCommands: merging,
    checks: props.mergeChecks,
    setField: (place, field, value) =>
      emit('edit', { kind: 'projectField', projectItemId: place.itemId, fieldId: field.id, value }),
    inline: {
      assignees: () => propertiesRef.value?.openPicker('assignees') ?? false,
      labels: () => propertiesRef.value?.openPicker('labels') ?? false,
      milestone: () => propertiesRef.value?.openPicker('milestone') ?? false,
      issueType: () => propertiesRef.value?.openPicker('issueType') ?? false,
      reviewers: () => reviewsRef.value?.openPicker() ?? false,
      // Only an open issue has two ways to close: `⇧X` takes the usual one, as the composer's button does.
      state: () => {
        edit({ kind: 'close', reason: 'COMPLETED' });
        return true;
      },
      status: () => projectsRef.value?.openByRole('status') ?? false,
      priority: () => projectsRef.value?.openByRole('priority') ?? false,
      iteration: () => projectsRef.value?.openByRole('iteration') ?? false,
    },
  });
}

/**
 * A close of the item — by the composer's button, `⇧X` or a menu — takes what is typed in the comment box along: the
 * comment goes first, then the close, and the box empties; while a file still uploads into it, nothing happens. A
 * reopen leaves it.
 */
function edit(request: EditRequest) {
  const body = commentDraft.value.trim();
  if (request.kind === 'close' && body && composerUploading.value) {
    return;
  }
  if (request.kind === 'close' && body) {
    emit('edit', { kind: 'comment', body, keptInThread: true });
    commentDraft.value = '';
  }

  emit('edit', request);
}

/**
 * "Merge pull request" (`⇧M`, the command menu): the merge panel; on a phone, which has no merging yet (mobile D4, D52), the pull
 * request on github.com, as its button there links to.
 */
function merge() {
  if (phone.active) {
    browser.openInNewTab(props.item.url);
    return;
  }

  emit('merge');
}

/**
 * Quote reply: the text quoted (`> ` on every line, then a blank line), without its HTML comments, after what is typed
 * in the comment box, which takes the cursor with its end in view.
 */
function quoteReply(body: string) {
  // Where the composer takes no comment, the quote would sit in a draft no one sees.
  if (!canComment.value) {
    return;
  }

  commentDraft.value = quoteIntoDraft(body, commentDraft.value);
  void focusComposer();
}

function getItemCommands(): BoundCommand[] {
  const { item, editing } = props;
  const commands: BoundCommand[] = [
    // On a code thread the reading cursor is in, its reply; anywhere else the composer.
    bindCommand(
      comment,
      {
        place: 'item',
        section: 'item',
        when: () => getStopActions()?.reply != null || canComment.value,
        run: () => {
          const reply = getStopActions()?.reply;
          if (reply) {
            reply();
          } else {
            void focusComposer();
          }
        },
      },
      t,
    ),
  ];
  if (permissions.value?.addToProject) {
    commands.push(
      actions.addToProject({
        section: 'item',
        items: [item],
        projects: () => editing?.viewerProjects ?? null,
        prepare: () => emit('needProjects'),
        add: project => emit('edit', { kind: 'addToProject', project }),
      }),
    );
  }

  // Its own keys (`useItemKeys` above).
  commands.push(
    keys.commands.next,
    keys.commands.previous,
    keys.commands.close,
    bindCommand(
      itemMenu,
      {
        section: 'item',
        menu: false,
        run: () => {
          itemMenuOpen.value = true;
        },
      },
      t,
    ),
  );

  commands.push(
    bindCommand(openOnGitHub, { place: 'item', section: 'item', run: () => browser.openInNewTab(item.url) }, t),
    bindCommand(
      review,
      {
        section: 'item',
        // A phone has no code review yet: the review's address is handed off to github.com (mobile D3, D11).
        external: phone.active,
        when: () => pr.value !== null,
        run: () => emit('review'),
      },
      t,
    ),
    actions.copyLink([item], 'item'),
    ...actions.kindCommands(item, 'item'),
  );

  commands.push(keys.commands.closeFullScreen);
  if (keys.commands.openFullScreen) {
    commands.push(keys.commands.openFullScreen);
  }

  return commands;
}

/**
 * The reading cursor's keys (D44), on the page only — in the panel ↓ ↑ and `[` `]` are the list's and its sections' —
 * and the actions on where it is, each offered only where it has something to act on.
 */
function getReadingCommands(): BoundCommand[] {
  const motion = { place: 'item', section: 'item', menu: false, when: () => reading.value } as const;
  const resolve = getStopActions()?.resolve ?? null;
  return [
    bindCommand(lineDown, { ...motion, run: () => readingCursor.move(1) }, t),
    bindCommand(lineUp, { ...motion, run: () => readingCursor.move(-1) }, t),
    bindCommand(pageDown, { ...motion, run: () => readingCursor.page(1) }, t),
    bindCommand(pageUp, { ...motion, run: () => readingCursor.page(-1) }, t),
    bindCommand(nextTab, { ...motion, title: t(l.nextComment), run: () => void nextComment() }, t),
    bindCommand(
      previousTab,
      {
        ...motion,
        title: t(l.previousComment),
        run: () => {
          readingCursor.stepComment(-1);
        },
      },
      t,
    ),
    bindCommand(
      commentMenu,
      {
        place: 'item',
        section: 'item',
        when: () => getStopActions()?.menu != null,
        run: () => getStopActions()?.menu?.(),
      },
      t,
    ),
    bindCommand(
      quoteComment,
      {
        place: 'item',
        section: 'item',
        when: () => getStopActions()?.quote != null,
        run: () => getStopActions()?.quote?.(),
      },
      t,
    ),
    bindCommand(
      resolveThread,
      {
        place: 'item',
        section: 'item',
        title: resolve?.resolved === false ? t(l.unresolveThread) : t(l.resolveThread),
        icon: resolve?.resolved === false ? RotateCcw : CircleCheck,
        when: () => getStopActions()?.resolve != null,
        run: () => void resolveAtCursor(),
      },
      t,
    ),
    bindCommand(
      editComment,
      {
        place: 'item',
        section: 'item',
        when: () => getStopActions()?.edit != null,
        run: () => getStopActions()?.edit?.(),
      },
      t,
    ),
  ];
}

function getScroller() {
  return twoColumns.value ? columnsRef.value : scrollRef.value;
}

/** What the keys can do where the reading cursor is; `null` with no cursor, or off the page. */
function getStopActions(): ThreadStopActions | null {
  const at = cursor.value;
  if (!reading.value || !at) {
    return null;
  }

  return threadRef.value?.getStopActions(at.key, getCursorThread()) ?? null;
}

/** The code thread the cursor's stop is or is in — its card, its row, one of its comments; a review's own card is in none. */
function getCursorThread() {
  const scroller = getScroller();
  const key = cursor.value?.key;
  const stop =
    scroller && key !== undefined ? scroller.querySelector(`[data-reading-stop="${CSS.escape(key)}"]`) : null;
  return stop?.closest<HTMLElement>('[data-code-thread]')?.dataset.codeThread ?? null;
}

/** As the item opens: on the stop of the comment the address links to, once drawn, else on the first one on screen. */
async function placeCursor() {
  // A tick on, the layout follows the width measured as it mounted: one column or two.
  await nextTick();
  const scroller = getScroller();
  if (!reading.value) {
    placedFor = null;
    cursor.value = null;
    return;
  }

  if (!props.detail || !scroller) {
    return;
  }

  const anchor = props.linkedAnchor || null;
  const linked = anchor === null ? null : findLinkedStop(scroller, anchor);
  if (placedFor?.itemId === props.item.id && (linked === null || placedFor.anchor === anchor)) {
    return;
  }

  placedFor = { itemId: props.item.id, anchor: linked === null ? null : anchor };
  if (linked === null) {
    readingCursor.setToTop();
  } else {
    readingCursor.setTo(linked);
  }
}

/** The stop the address's anchor names: a code thread's comment is one, a comment's or a review's `<li>` holds one. */
function findLinkedStop(scroller: HTMLElement, anchor: string) {
  const target = scroller.querySelector(`#${CSS.escape(anchor)}`);
  const stop = target?.closest('[data-reading-stop]') ?? target?.querySelector('[data-reading-stop]');
  return stop?.getAttribute('data-reading-stop') ?? null;
}

/** `]`: the next comment; the fold before it unfolds first, to land on the first comment it hid. */
async function nextComment() {
  if (isFoldNext() && !(await threadRef.value?.showFolded())) {
    return;
  }

  readingCursor.stepComment(1);
}

/** The fold is below the cursor, with no comment between: `]` would pass over what it hides. */
function isFoldNext() {
  const scroller = getScroller();
  const fold = scroller?.querySelector('[data-reading-stop="fold"]');
  const top = scroller && cursor.value ? getReadingCursorTop(scroller, cursor.value) : null;
  if (!scroller || !fold || top === null) {
    return false;
  }

  const foldTop = fold.getBoundingClientRect().top;
  if (foldTop <= top) {
    return false;
  }

  return ![...scroller.querySelectorAll('[data-reading-stop-kind="comment"]')].some(stop => {
    const box = stop.getBoundingClientRect();
    return box.height > 0 && box.top > top && box.top < foldTop;
  });
}

/** `H`: the thread drawn again — folded to its row, or opened — and the cursor on what stands for it now. */
async function resolveAtCursor() {
  const resolve = getStopActions()?.resolve;
  if (!resolve) {
    return;
  }

  await resolve.run();
  const scroller = getScroller();
  if (resolve.stop !== null && scroller?.querySelector(`[data-reading-stop="${CSS.escape(resolve.stop)}"]`)) {
    readingCursor.setTo(resolve.stop);
  }
}
</script>

<template>
  <article
    :class="[css.itemView, css[`itemView_${arrangement}`], phone.active && css.itemView_phone]"
    :aria-label="item.title"
  >
    <ItemHeader
      :position="position ?? null"
      :other-arrangement="keys.otherArrangement"
      :url="item.url"
      :step-keys="keys.stepKeys"
      :back-title="backTitle"
      @previous="emit('previous')"
      @next="emit('next')"
      @arrange="emit('arrange', $event)"
      @close="emit('close')"
    >
      <template #identity>
        <Menu
          v-model:open="itemMenuOpen"
          align="start"
          :label="t(itemMenu.title)"
          :context="referenceText"
        >
          <template #trigger>
            <button
              type="button"
              :class="css.itemView_reference"
              :aria-label="t(l.itemMenuLabel, { reference: referenceText })"
              :aria-keyshortcuts="formatAriaKeyShortcuts(itemMenuKey)"
            >
              <component
                :is="state.icon"
                :class="[css.itemView_kind, css[`itemView_kind_${state.tone}`]]"
                aria-hidden="true"
              />
              <span :class="css.itemView_repository">{{ item.repository.nameWithOwner }}</span>
              <span :class="css.itemView_number">#{{ item.number }}</span>
              <ChevronDown
                :class="css.itemView_chevron"
                aria-hidden="true"
              />
            </button>
          </template>
          <CommandMenuSections :sections="itemMenuSections" />
          <MenuSeparator />
          <MenuLabel>
            <span :class="css.itemView_menuFooter">
              {{ t(itemMenu.title) }}
              <MenuShortcut :keys="itemMenuKey" />
            </span>
          </MenuLabel>
        </Menu>
      </template>
    </ItemHeader>

    <div
      ref="body"
      :class="css.itemView_body"
    >
      <!-- One column only: in two the stack's map heads the summary, which stays in view beside the thread. On a phone the strip under the top bar (mobile D29), with no rows in the content: tapped, it always drops them (D48). -->
      <StackBar
        v-if="stack && !twoColumns"
        ref="stackBar"
        v-model:dropped="stackDropped"
        :stack="stack"
        :current-id="item.id"
        :rows-in-view="!phone.active && stackRowsInView"
        @open="emit('openInPlace', $event)"
      />
      <!-- Two columns: the one scroll of both and of the width beside them, nothing in it scrolling on its own. One column: the content scrolls instead. -->
      <div
        ref="columns"
        :class="[css.itemView_columns, twoColumns && css.itemView_columns_scroll]"
        :data-route-scroll="twoColumns ? `item-columns:${arrangement}:${item.id}` : undefined"
        :data-suggestions-boundary="twoColumns ? '' : undefined"
      >
        <!-- At least as tall as the view, so the columns and their edges run the whole scroll; on a page in two columns, the centred box. -->
        <div
          :class="[css.itemView_frame, pageBox && css.itemView_frame_box]"
          :style="pageBox ? { width: `${pageWidth.shown}px` } : undefined"
        >
          <template v-if="pageBox">
            <WidthHandle
              v-for="side in ['left', 'right'] as const"
              :key="side"
              v-model="pageWidth.current"
              :side="side"
              :label="t(l.resizeItem)"
              :min="PAGE_WIDTH.min"
              :max="columnsWidth"
              @resized="pageWidth.save()"
            />
          </template>
          <ColumnSplit
            :shown="twoColumns"
            :width="SUMMARY_WIDTH"
            :pane-min="TIMELINE_MIN_WIDTH"
            :label="t(l.resizeSummary)"
            seamless
            :flow="twoColumns"
          >
            <template #column>
              <!-- Stuck to the top while it fits the view, to the bottom once taller. -->
              <StickyFit>
                <!-- Where the summary goes in two columns. -->
                <div
                  ref="summaryColumn"
                  :class="css.itemView_summaryColumn"
                />
              </StickyFit>
            </template>
            <div :class="[css.itemView_content, twoColumns && css.itemView_content_twoColumns]">
              <div
                v-if="stack && stackDropped && !twoColumns"
                ref="stackDrop"
                :class="css.itemView_stackDrop"
              >
                <StackMap
                  :stack="stack"
                  :current-id="item.id"
                  :neighbours="neighbours"
                  arrangement="panel"
                  @open="emit('openInPlace', $event)"
                />
              </div>
              <div
                ref="scroll"
                :class="[css.itemView_scroll, twoColumns && css.itemView_scroll_twoColumns]"
                :data-route-scroll="twoColumns ? undefined : `item-main:${arrangement}:${item.id}`"
                :data-suggestions-boundary="twoColumns ? undefined : ''"
                :style="
                  dockCover > 0 ? { paddingBottom: `${dockCover}px`, scrollPaddingBottom: `${dockCover}px` } : undefined
                "
                @scroll.passive="onContentScroll"
              >
                <!-- In one column the summary is the content's first block; in two it moves to its column as it is, nothing remounted (an open picker stays open). Not before the column is there to take it. -->
                <Teleport
                  :to="summaryColumnRef"
                  :disabled="!twoColumns || !summaryColumnRef"
                >
                  <div
                    :class="[css.itemView_summary, twoColumns && css.itemView_summary_column]"
                    data-item-column="summary"
                  >
                    <!-- One column: the rows the bar names. While the copy is dropped over it, out of reach and out of the accessibility tree: one map at a time. Not on a phone, whose strip only drops them. -->
                    <div
                      v-if="stack && !twoColumns && !phone.active"
                      ref="stackRows"
                      :class="css.itemView_stackRows"
                      :inert="stackDropped"
                      :aria-hidden="stackDropped ? 'true' : undefined"
                    >
                      <StackMap
                        :stack="stack"
                        :current-id="item.id"
                        :neighbours="neighbours"
                        arrangement="panel"
                        @open="emit('openInPlace', $event)"
                      />
                    </div>
                    <!-- Two columns: no bar to name the stack, so the map names it itself. -->
                    <div
                      v-if="stack && twoColumns"
                      :class="css.itemView_stackMap"
                    >
                      <StackMap
                        :stack="stack"
                        :current-id="item.id"
                        :neighbours="neighbours"
                        arrangement="page"
                        @open="emit('openInPlace', $event)"
                      />
                    </div>
                    <div :class="css.itemView_heading">
                      <!-- On a phone the top bar has no reference: it heads the title (mobile MB33), and opens the item menu at the bottom (D45). -->
                      <Menu
                        v-if="phone.active"
                        v-model:open="itemMenuOpen"
                        :label="t(itemMenu.title)"
                        :context="referenceText"
                      >
                        <template #trigger>
                          <button
                            type="button"
                            :class="css.itemView_phoneReference"
                            :aria-label="t(l.itemMenuLabel, { reference: referenceText })"
                          >
                            {{ item.repository.nameWithOwner }}#{{ item.number }}
                            <ChevronDown
                              :class="css.itemView_chevron"
                              aria-hidden="true"
                            />
                          </button>
                        </template>
                        <CommandMenuSections :sections="itemMenuSections" />
                      </Menu>
                      <h1 :class="css.itemView_title">{{ item.title }}</h1>
                      <p :class="css.itemView_state">
                        <StatePill
                          :icon="state.icon"
                          :tone="state.tone"
                          >{{ state.text }}</StatePill
                        >
                        <LabelPill
                          v-if="issueType"
                          :name="issueType.name"
                          :color="getGitHubColor(issueType.color)"
                        />
                        <Avatar
                          v-if="opened.author"
                          :name="opened.author.login"
                          :src="opened.author.avatarUrl"
                          size="xs"
                          decorative
                        />
                        <span :class="css.itemView_opened">{{ opened.text }}</span>
                      </p>
                    </div>

                    <template v-if="pr">
                      <PullRequestMerge
                        :pr="pr"
                        :detail="prDetail"
                        :can-merge="permissions ? permissions.mergePanel : null"
                        :checks="checkCounts"
                        :auto-merge-allowed="autoMergeAllowed"
                        :record="merging?.getRecord(pr.id) ?? null"
                        :commands="merging?.getCommands(pr.id)"
                        @merge="merge"
                        @command="merging?.run(pr.id, $event)"
                      />
                      <!-- Keyed by the item: another item's lists show at once, one item's changes slide (`MotionList`). -->
                      <PullRequestReviews
                        v-if="prDetail"
                        :key="item.id"
                        ref="reviews"
                        :detail="prDetail"
                        :now="now"
                        :reviewer-options="reviewerOptions"
                        @request="emit('edit', { kind: 'requestReviewers', logins: $event })"
                      />
                      <PullRequestChecks
                        v-if="prDetail"
                        :key="item.id"
                        :detail="prDetail"
                        :now="now"
                        :required-ids="requiredCheckIds"
                        :runs-in-app="runsInApp"
                        :can-rerun="canRerunJobs"
                        @edit="emit('edit', $event)"
                      />
                      <LinkedItems
                        :key="item.id"
                        :title="t(l.closes)"
                        :items="closes ?? []"
                        :repository="item.repository.nameWithOwner"
                        @open="emit('open', $event)"
                      />
                    </template>
                    <ItemProperties
                      ref="properties"
                      :item="item"
                      :detail="issueDetail"
                      :editing="editing"
                      @open="emit('open', $event)"
                      @edit="emit('edit', $event)"
                    />
                    <ItemProjects
                      ref="projects"
                      :reference="referenceText"
                      :projects="item.projects"
                      :detail-projects="detail?.projects"
                      :now="now"
                      :editable="editing != null"
                      :can-add-to-project="permissions?.addToProject"
                      :viewer-projects="editing?.viewerProjects"
                      @edit="emit('edit', $event)"
                      @need-projects="emit('needProjects')"
                    />
                  </div>
                </Teleport>

                <div
                  :class="css.itemView_timeline"
                  data-item-column="timeline"
                >
                  <ItemThread
                    ref="thread"
                    :class="css.itemView_thread"
                    :item="item"
                    :detail="detail"
                    :now="now"
                    :load-middle="loadThreadMiddle"
                    :failed="detailFailed"
                    :read-again="readDetailAgain"
                    :linked-anchor="linkedAnchor"
                    :failed-comments="failedComments"
                    :viewer="viewer"
                    :can-retry="editing != null && canComment"
                    :can-quote="canComment"
                    :failed-edits="failedEdits"
                    :people="threadPeople"
                    :review-threads="reviewThreads"
                    :review-threads-loading="reviewThreadsLoading"
                    :review-writing="reviewWriting"
                    :review-draft-first="reviewDraftFirst"
                    :looked-at="lookedAt"
                    :opened-at="openedAt"
                    @retry="emit('retryComment', $event)"
                    @discard="emit('discardComment', $event)"
                    @edit="emit('edit', $event)"
                    @discard-edit="emit('discardEdit', $event)"
                    @quote-reply="quoteReply"
                    @open="emit('open', $event)"
                  >
                    <!-- On a phone the composer is docked above the keyboard instead (mobile D51): the thread ends with its last card. -->
                    <template
                      v-if="!phone.active"
                      #composer
                    >
                      <ItemThreadComposer
                        ref="composer"
                        v-model:text="commentDraft"
                        v-model:uploading="composerUploading"
                        :item="item"
                        :viewer="viewer"
                        :can-comment="canComment"
                        :can-close="permissions?.state === true"
                        :read-only="readOnly"
                        :people="threadPeople"
                        @edit="edit"
                        @cancel="leaveComposer"
                      />
                    </template>
                  </ItemThread>
                </div>
              </div>
            </div>
          </ColumnSplit>
        </div>
      </div>
    </div>
    <PhoneKeyboardDock
      v-if="phone.active && composing"
      v-model:cover="dockCover"
      @close="composing = false"
    >
      <ItemThreadComposer
        ref="dockedComposer"
        v-model:text="commentDraft"
        v-model:uploading="composerUploading"
        :item="item"
        :viewer="viewer"
        :can-comment="canComment"
        :can-close="permissions?.state === true"
        :read-only="readOnly"
        :people="threadPeople"
        docked
        @edit="editFromDock"
        @cancel="leaveDock"
      />
    </PhoneKeyboardDock>
  </article>
</template>

<style lang="scss" module="css">
// A page in one column keeps its content to the reading width, centred: 40px from the edges, more once it is wider.
$item-page-inset: max(40px, calc((100% - #{$item-reading-width}) / 2));
// Two columns: each column's content this far from its edges, so the invisible edge between them lies midway; 24px in
// the panel, as the panel's content in one column, 32px on a page (`--item-column-inset`).
$item-column-inset: var(--item-column-inset);

.itemView {
  --item-column-inset: #{$spacing-24};

  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  color: $color-fg;
  background: $color-bg-item;
}

.itemView_page {
  --item-column-inset: #{$spacing-32};
}

.itemView_reference {
  display: flex;
  gap: $spacing-10;
  align-items: center;
  min-width: 0;
  height: 26px;
  padding: 0 $spacing-6;
  margin-left: -$spacing-6;
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: $radius-md;

  &:hover,
  &[data-state='open'] {
    background: $color-bg-3;
  }
}

.itemView_chevron {
  flex: none;
  width: 12px;
  height: 12px;
  margin-left: -$spacing-4;
  color: $color-fg-dim;
}

.itemView_menuFooter {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.itemView_kind {
  flex: none;
  width: 14px;
  height: 14px;

  @include item-kind-tones;
}

.itemView_repository {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: $color-fg-2;
  white-space: nowrap;
}

.itemView_number {
  flex: none;
  font-family: $font-family-mono;
  color: $color-fg-dim;
}

// A button as the line it is, with a finger's height reaching past it into the gap around it.
.itemView_phoneReference {
  display: flex;
  gap: $spacing-10;
  align-items: center;
  align-self: flex-start;
  max-width: 100%;
  padding: $spacing-10 0;
  margin: (-$spacing-10) 0;
  font-family: $font-family-mono;
  font-size: $font-size-xs;
  color: $color-fg-dim;
  cursor: pointer;
  background: none;
  border: none;

  @include focus-ring;
}

// Its width decides the layout (`twoColumns`): the stack bar and the content in one column, the summary's column and
// the timeline in two.
.itemView_body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

// What scrolls in two columns, around the split; in one column only a step on the way to the content, which scrolls.
.itemView_columns {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

// No padding of its own: the summary's sticky offset is measured against its height (`StickyFit`). What is brought
// into view keeps the space the columns' content keeps from the ends.
.itemView_columns_scroll {
  overflow-y: auto;
  scroll-padding-block: $item-column-inset;
}

// One column: passes the height down. Two columns: as tall as the columns, at least the view, so the columns, the
// edge between them and the box's run the whole scroll.
.itemView_frame {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;

  .itemView_columns_scroll > & {
    flex: none;
    min-height: 100%;
  }
}

// A page in two columns: the box the two stand in, centred, its width the user's (drawn at most the width there is),
// its edges dragged.
.itemView_frame_box {
  position: relative;
  margin-inline: auto;
}

// Two columns: where the summary goes, on the view's own surface.
.itemView_summaryColumn {
  display: flex;
  flex-direction: column;
}

// The content and, in one column, what drops over it from the stack bar.
.itemView_content {
  position: relative;
  // The dropped rows slide out from under the bar: what is still above the content is cut off, never over the bar.
  overflow: clip;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

// Two columns: as tall as the timeline, the columns' scroll scrolling it.
.itemView_content_twoColumns {
  flex: none;
  min-height: auto;
}

// The stack's rows, the content's first block (D25): as wide as the panel, the edge under them across it.
.itemView_stackRows {
  margin: -20px (-$spacing-24) 0;
  border-bottom: 1px solid $color-border;

  // A page's inset is no fixed width to run past: the rows keep to the column.
  .itemView_page & {
    margin: -$spacing-16 0 0;
  }
}

// Two columns only: the map heading the summary, the edge under it.
.itemView_stackMap {
  padding-bottom: $spacing-16;
  border-bottom: 1px solid $color-border;
}

// D27, SP84: the same rows dropped right under the bar, over the content, which doesn't move.
.itemView_stackDrop {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
  max-height: 100%;
  overflow-y: auto;
  background: $color-bg-2;
  border-bottom: 1px solid $color-border;

  // D38: it slides out from under the bar; it goes at once, like every overlay.
  @include motion {
    animation: stackDrop $motion-open ease-out;
  }
}

@keyframes stackDrop {
  from {
    translate: 0 -100%;
  }
}

// One column: the summary, then the thread, scrolling together.
.itemView_scroll {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 20px;
  min-height: 0;
  padding: 20px $spacing-24;
  overflow-y: auto;
  // What is brought into view (a linked comment, a code thread by `J`/`K`, the composer by `R`) keeps the space the
  // ends of the scroll leave, not flush against the edge.
  scroll-padding-block: 20px;

  // At most the reading width, centred.
  .itemView_page & {
    padding: 32px $item-page-inset;
    scroll-padding-block: 32px;
  }

  // A phone has no width to spare: the content as far from the sides as the top bar's and the command line's.
  .itemView_phone & {
    padding: $spacing-16 $phone-edge-inset;
    scroll-padding-block: $spacing-16;
  }

  // Sections keep their height; the column scrolls instead.
  > * {
    flex: none;
  }
}

// Two columns: only the timeline is left here, as tall as it is, scrolled by the columns' scroll (F18–F20, F23), as
// far from the edge as the summary is. In the panel the thread keeps to the reading width at the left; on a page it
// fills the timeline, the box's width being the user's cap.
.itemView_scroll_twoColumns,
.itemView_page .itemView_scroll_twoColumns {
  flex: none;
  gap: 0;
  min-height: auto;
  padding: 0;
  overflow: visible;

  > .itemView_timeline {
    padding: $item-column-inset;
  }
}

.itemView_panel .itemView_scroll_twoColumns .itemView_thread {
  max-width: $item-reading-width;
}

// The stack, the heading, where a pull request stands, its reviews and checks, what it closes, the properties and
// projects.
.itemView_summary {
  display: flex;
  flex-direction: column;
  gap: 20px;

  > * {
    flex: none;
  }
}

// Two columns: the summary in its column, sticky in the columns' scroll (`StickyFit`).
.itemView_summary_column {
  padding: $item-column-inset;
}

.itemView_heading {
  display: flex;
  flex-direction: column;
  gap: $spacing-10;
}

.itemView_title {
  font-size: 20px;
  font-weight: $font-weight-semibold;
  line-height: 26px;
}

.itemView_state {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-10;
  align-items: center;
}

.itemView_opened {
  font-size: $font-size-xs;
  color: $color-fg-dim;
}
</style>

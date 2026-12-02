<!-- A job's log, the document the run's page is read in (actions W4a, W4d, W4h). It opens with the cursor on the failed step's first error and the lines above it in view, or at the end with no error marker. Passed steps are folded but part of the document; moving the cursor into one opens it. Only the rows in view are in the DOM, so a log of 100,000 lines stays smooth (`useLogWindow`); a wrapped line's height is estimated, then measured once it shows. Lines are in the Code role's font and size, 2px tighter than its line height (`codeTypography`), sized anew as it changes or its font comes in, holding what you look at. Log text is untrusted: shown as text only, its bidi and invisible characters as what they are, each isolated from the text around it, in the DOM as they were so that they copy; and a very long line is cut, "… N more characters" opening the rest of it, wrapped, whichever way the others go. Keys: J/K line (and the arrows), ⇧J/⇧K step, E/⇧E error, Space fold, G/⇧G top/end, D/U half a page, Enter the rest of a line cut, Y a link to the line, in GitHub's form; W and T are `WorkflowLogToolbar`'s. A selection with the mouse stays, its start kept in the DOM while the view moves. Search (W4b, W4c): / or ⌘F opens the bar in the toolbar's place, ⌘F because the browser's own find can't see lines not drawn. It searches the whole job in memory, folded steps included, and what a marked line is drawn with (`findLogMatches`), a moment after the typing stops; landing on a match opens its step, shows its line past the cut if that is where it is, and brings it into view. Enter or N next, ⇧N previous, wrapping around. Tab shows only the matching lines (`buildLogDocument`'s `only`): Space opens a gap in place, Enter returns to the full log at the line, in the search's field too, and a key that would land in a step left out lands on the nearest row that shows. Esc closes and returns to where the view was, unless Enter from only the matches chose a line. The parent keeps the query as the job changes, and puts its tools after the job's size and the job's annotations under the toolbar. -->
<script lang="ts" setup>
import type { GitHubWorkflowJob } from '@githq/github/rest/listRunJobs.js';
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { onWindowEvent } from '@nzyme/vue-utils/onWindowEvent.js';
import { CircleAlert, Search } from 'lucide-vue-next';
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  triggerRef,
  useTemplateRef,
  watch,
} from 'vue';

import { bindCommand } from '@/commands/bindCommand.js';
import { CommandRegistry } from '@/commands/CommandRegistry.js';
import * as definitions from '@/commands/definitions/index.js';
import { keyOf } from '@/commands/keyOf.js';
import { useCommands } from '@/commands/useCommands.js';
import Button from '@/components/Button.vue';
import Kbd from '@/components/Kbd.vue';
import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import { LocalPreferences } from '@/services/LocalPreferences.js';
import { getGitHubUrl, getWorkflowRunPath } from '@/tracking/trackingRoutes.js';
import type { TypographyRoleValues } from '@/typography/readTypography.js';
import type { CodeFontId } from '@/typography/typographyCatalog.js';
import { isActivatableTarget } from '@/utils/isActivatableTarget.js';
import { isEditableTarget } from '@/utils/isEditableTarget.js';

import {
  buildLogDocument,
  findLineAt,
  getAdjacentError,
  getAdjacentLine,
  getAdjacentStepLine,
  getErrorPosition,
  getLineSection,
  getLogOpening,
  getNearestShownLine,
  getRowLines,
  getRowSection,
} from './buildLogDocument.js';
import type { LogDocumentRow, LogSection } from './buildLogDocument.js';
import { useLogWindow } from './useLogWindow.js';
import type { LogRevealMode } from './useLogWindow.js';
import { findLogMatches, findMatchFrom, getMatchRanges } from './utils/findLogMatches.js';
import type { LogMatches } from './utils/findLogMatches.js';
import { getJobMark } from './utils/getJobMark.js';
import { getLogLineParts, MAX_SHOWN_CHARACTERS } from './utils/getLogLineParts.js';
import type { LogLineParts } from './utils/getLogLineParts.js';
import { formatLogLineHash } from './utils/logLineHash.js';
import type { LogLineAddress } from './utils/logLineHash.js';
import type { JobLogLine, ParsedJobLog } from './utils/parseJobLog.js';
import * as l from './WorkflowJobLog.loc.js';
import WorkflowLogMap from './WorkflowLogMap.vue';
import WorkflowLogSearch from './WorkflowLogSearch.vue';
import WorkflowLogStepRow from './WorkflowLogStepRow.vue';
import WorkflowLogToolbar from './WorkflowLogToolbar.vue';

const props = defineProps<{
  /** Whose log it is; its steps name the log's. */
  job: GitHubWorkflowJob;
  log: ParsedJobLog;
  /** `owner/name`. */
  nameWithOwner: string;
  runId: number;
  /** "2,086 lines · 176 KB". */
  size: string;
  /** The line the address names: the cursor goes there, now and whenever it changes. */
  address: LogLineAddress | null;
  /**
   * The Code role as drawn (`TypographyStore.applied.code`): a line is its font and size, its line height less
   * {@link LINE_TIGHTENING}; a change re-measures the lines, holding what you look at.
   */
  codeTypography: TypographyRoleValues<CodeFontId>;
}>();

const emit = defineEmits<{
  /** What the search found in this log, as it changes; `null` with no search, or as the log goes. */
  matches: [matches: LogMatches | null];
  /** The search's field took or lost the focus. */
  searchFieldFocus: [focused: boolean];
}>();

defineSlots<{
  /** The job's tools in the toolbar, right after its size. */
  tools?(): unknown;
  /** Between the toolbar and the log: the job's annotations. */
  head?(): unknown;
}>();

/** What is searched for; `null` with the search closed. Kept by the parent, as it outlives one job's log. */
const query = defineModel<string | null>('query', { default: null });
/** Only the lines with a match show (W4c), while there are any. */
const onlyMatches = defineModel<boolean>('onlyMatches', { default: false });

/** A row as it is put on the screen. */
type ShownRow =
  | { readonly kind: 'step'; readonly row: number; readonly section: LogSection }
  | {
      readonly kind: 'line';
      readonly row: number;
      readonly index: number;
      readonly line: JobLogLine;
      readonly time: string | null;
      readonly text: LogLineParts;
      /** It shows whole, past the cut: wrapped, whatever the others do. */
      readonly whole: boolean;
    }
  | { readonly kind: 'gap'; readonly row: number; readonly first: number; readonly count: number }
  | { readonly kind: 'end'; readonly row: number };

/** Where the view was as the search opened, to go back to as it closes. */
interface LogPlace {
  readonly cursor: number | null;
  readonly folded: ReadonlySet<number>;
  readonly wholeLines: ReadonlySet<number>;
  /** The row on top of the view, and how far into it: scroll offsets drift as wrapped lines get measured. */
  readonly row: number;
  readonly offset: number;
}

/** Where the log's commands are offered: it keeps the keyboard over the run's page and the section beside it. */
const LOG_PLACE = { place: 'jobLog', section: 'view' } as const;
/** The keys that move the log's cursor or act on its line: not from what Tab focused outside the log. */
const ROW_KEYS = { ...LOG_PLACE, actsOnRow: true } as const;
/** How much tighter than the Code role's line height a log line is, than a diff's, so more of a long log fits. */
const LINE_TIGHTENING = 2;
const STEP_HEIGHT = 26;
const GAP_HEIGHT = 24;
/** How long the typing stops for before a search runs: a pass over 100,000 lines is too much for every key. */
const SEARCH_DELAY_MS = 100;
const END_HEIGHT = 42;
/** The gutter: the line's number and the gap after it. */
const NUMBER_WIDTH = 66;
/** The line's time and the gap after it. */
const TIME_WIDTH = 70;
const TEXT_END_PADDING = 12;
/** A character in ems where a canvas can't measure one: JetBrains Mono's advance. */
const DEFAULT_CHARACTER_EMS = 0.6;
const NUMBER_FORMAT = new Intl.NumberFormat(APP_LANGUAGE);
const TIME_FORMAT = new Intl.DateTimeFormat(APP_LANGUAGE, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const t = useTranslate();
const preferences = useService(LocalPreferences);
const registry = useService(CommandRegistry);
const scroller = useTemplateRef<HTMLElement>('scroller');
const list = useTemplateRef<HTMLElement>('list');
const searchBar = useTemplateRef('searchBar');

const wrap = preferences.logWrap;
const showTimes = preferences.logTimes;
const jobFailed = computed(() => getJobMark(props.job) === 'failed');
const noMarker = computed(() => jobFailed.value && props.log.errors.length === 0);

const opening = getLogOpening({
  log: props.log,
  steps: props.job.steps,
  jobFailed: jobFailed.value,
  address: props.address,
});
const cursor = ref(opening.cursor);
const folded = shallowRef(opening.folded);
/** Lines whose height differs from the estimate, by index: a wrapped line once seen. */
const measured = shallowRef(new Map<number, number>());
/** The Code role's font as a canvas takes it. */
const codeFont = computed(() => `${props.codeTypography.size}px ${props.codeTypography.font.stack}`);
/** Changed only inside `keepInPlace`, with what depends on them: the view stays on what it shows. */
const characterWidth = ref(measureCharacterWidth());
const lineHeight = ref(getLineHeight());
const pinnedRow = ref<number | null>(null);
/** The lines shown past the cut, by index. */
const wholeLines = shallowRef(new Set<number>());
/** The query the matches are of: the one typed, a moment later. */
const searched = ref(query.value || null);
/** The match landed on, by its position in the matches. */
const currentMatch = ref<number | null>(null);
/** The steps folded among only the matches, apart from those of the full log, to which it returns. */
const onlyFolded = shallowRef<ReadonlySet<number>>(new Set());
const openedGaps = shallowRef<ReadonlySet<number>>(new Set());

const matches = computed(() =>
  searched.value === null ? null : findLogMatches(props.log, searched.value, { getPrefix: getLinePrefix }),
);
const matchTotal = computed(() => matches.value?.lines.length ?? 0);
const showsOnlyMatches = computed(() => onlyMatches.value && matchTotal.value > 0);
const shownFolded = computed(() => (showsOnlyMatches.value ? onlyFolded.value : folded.value));
const logDocument = computed(() =>
  buildLogDocument({
    log: props.log,
    steps: props.job.steps,
    folded: shownFolded.value,
    endNote: noMarker.value && !showsOnlyMatches.value,
    only: showsOnlyMatches.value && matches.value ? { matches: matches.value, openedGaps: openedGaps.value } : null,
  }),
);
const gutterWidth = computed(() => NUMBER_WIDTH + (showTimes.value ? TIME_WIDTH : 0));
const textWidth = computed(() => view.viewportWidth - gutterWidth.value - TEXT_END_PADDING);
const heights = computed(() => {
  const { rows } = logDocument.value;
  const known = measured.value;
  const perLine = Math.max(1, Math.floor(textWidth.value / characterWidth.value));
  const result = new Float64Array(rows.length);
  for (const [row, entry] of rows.entries()) {
    result[row] = getRowHeight(entry, perLine, known);
  }

  return result;
});
const view = useLogWindow({ element: scroller, heights, pinnedRow, coveredTop: STEP_HEIGHT });
let selecting = false;
let searchTimer: ReturnType<typeof setTimeout> | undefined;
/** `null` once Enter from only the matches chose a line, which closing the search stays at. */
let placeBeforeSearch: LogPlace | null = null;

/** What the widest line needs without wrapping: rows stay this wide, so the sideways scroll stands still. */
const contentWidth = computed(() => {
  let longest = 0;
  for (const line of props.log.lines) {
    longest = Math.max(longest, Math.min(getShownLength(line), MAX_SHOWN_CHARACTERS));
  }

  return gutterWidth.value + Math.ceil(longest * characterWidth.value) + TEXT_END_PADDING;
});
const shownRows = computed(() => {
  const { rows } = logDocument.value;
  const shown: ShownRow[] = [];
  for (let row = view.start; row < view.end; row++) {
    const entry = rows[row];
    if (entry) {
      shown.push(toShownRow(entry, row));
    }
  }

  return shown;
});
const cursorRow = computed(() => (cursor.value === null ? null : (logDocument.value.lineRows[cursor.value] ?? null)));
const cursorLineCut = computed(() => {
  const index = cursor.value;
  const line = index === null ? null : props.log.lines[index];
  return index !== null && line != null && getShownLength(line) > MAX_SHOWN_CHARACTERS && !wholeLines.value.has(index);
});
const cursorStepNumber = computed(() => (cursor.value === null ? null : props.log.lines[cursor.value]?.stepNumber));
const errorPosition = computed(() => (cursor.value === null ? 1 : getErrorPosition(props.log, cursor.value)));

/** What the sticky header names: the step the top of the view is in, once that step's head has left the view. */
const stickySection = computed(() => {
  const section = getRowSection(logDocument.value, view.firstVisible);
  return section?.headRow != null && view.scrollTop > view.getRowTop(section.headRow) ? section : null;
});
/** The next step's head pushes the sticky header out as it comes up to it. */
const stickyOffset = computed(() => {
  const section = stickySection.value;
  if (!section) {
    return 0;
  }

  // Among only the matches a step left out between them has no head to give way to.
  const { sections } = logDocument.value;
  const next = sections.slice(sections.indexOf(section) + 1).find(({ headRow }) => headRow !== null);
  return next?.headRow == null ? 0 : Math.min(0, view.getRowTop(next.headRow) - view.scrollTop - STEP_HEIGHT);
});
// The map shows the whole log, in lines by their numbers: what is folded keeps its place on it. A log shorter than the
// view takes the height of its lines, not the map's whole.
const mapTotal = computed(() => Math.max(props.log.lines.at(-1)?.number ?? 0, view.viewportHeight / lineHeight.value));
const mapViewTop = computed(() => getMapPlace(view.scrollTop));
const mapViewBottom = computed(() => getMapPlace(view.scrollTop + view.viewportHeight));
// Where one step gives way to the next: nothing above the log's first line.
const mapSteps = computed(() =>
  logDocument.value.sections.flatMap(({ lines }) => {
    const line = lines && lines.first > 0 ? props.log.lines[lines.first] : null;
    return line ? [line.number - 1] : [];
  }),
);
const mapErrors = computed(() => props.log.errors.map(number => number - 1));
// A line's further matches fall on the same place.
const mapMatches = computed(() => {
  const places: number[] = [];
  let previous = -1;
  for (const index of matches.value?.lines ?? []) {
    const line = props.log.lines[index];
    if (index !== previous && line) {
      places.push(line.number - 1);
    }

    previous = index;
  }

  return places;
});
const mapCursor = computed(() => {
  const line = cursor.value === null ? null : props.log.lines[cursor.value];
  return line ? line.number - 1 : null;
});

useCommands(() => [
  bindCommand(
    definitions.searchLog,
    {
      ...LOG_PLACE,
      // ⌘F is a field's own inside one (the search's selects what is typed), where the registry would run a `Mod` key.
      when: () => registry.menu !== null || !isEditableTarget(window.document.activeElement),
      run: () => void openSearch(),
    },
    t,
  ),
  bindCommand(
    definitions.nextMatch,
    { ...LOG_PLACE, menu: false, when: () => matchTotal.value > 0, run: () => moveByMatch(1) },
    t,
  ),
  bindCommand(
    definitions.previousMatch,
    { ...LOG_PLACE, menu: false, when: () => matchTotal.value > 0, run: () => moveByMatch(-1) },
    t,
  ),
  bindCommand(
    definitions.enterMatch,
    {
      ...LOG_PLACE,
      title: showsOnlyMatches.value ? t(l.showInFullLog) : t(definitions.nextMatch.title),
      menu: false,
      when: () => matchTotal.value > 0,
      run: () => {
        if (showsOnlyMatches.value) {
          void showInFullLog();
        } else {
          moveByMatch(1);
        }
      },
    },
    t,
  ),
  // Not from a button, which Tab leaves for the next thing.
  bindCommand(
    definitions.onlyMatches,
    {
      ...LOG_PLACE,
      menu: false,
      when: () => matchTotal.value > 0 && !isActivatableTarget(window.document.activeElement),
      run: () => void toggleOnlyMatches(),
    },
    t,
  ),
  // Before the run's step back (`jobLog` keeps the keyboard over `workflowRun`).
  bindCommand(
    definitions.closeFind,
    { ...LOG_PLACE, title: t(l.closeSearch), menu: false, when: () => query.value !== null, run: closeSearch },
    t,
  ),
  bindCommand(definitions.next, { ...ROW_KEYS, title: t(l.nextLine), menu: false, run: () => moveByLine(1) }, t),
  bindCommand(
    definitions.previous,
    { ...ROW_KEYS, title: t(l.previousLine), menu: false, run: () => moveByLine(-1) },
    t,
  ),
  bindCommand(definitions.nextStep, { ...ROW_KEYS, menu: false, run: () => moveByStep(1) }, t),
  bindCommand(definitions.previousStep, { ...ROW_KEYS, menu: false, run: () => moveByStep(-1) }, t),
  bindCommand(definitions.nextError, { ...ROW_KEYS, menu: false, run: () => moveByError(1) }, t),
  bindCommand(definitions.previousError, { ...ROW_KEYS, menu: false, run: () => moveByError(-1) }, t),
  bindCommand(definitions.fold, { ...ROW_KEYS, title: t(l.fold), menu: false, run: foldCursorStep }, t),
  bindCommand(
    definitions.logTop,
    {
      ...ROW_KEYS,
      menu: false,
      run: () => {
        moveCursor(getNearestShownLine({ document: logDocument.value, index: 0, by: 1 }), 'nearest');
        view.scrollTo(0);
      },
    },
    t,
  ),
  bindCommand(
    definitions.logEnd,
    {
      ...ROW_KEYS,
      menu: false,
      run: () => {
        moveCursor(
          getNearestShownLine({ document: logDocument.value, index: props.log.lines.length - 1, by: -1 }),
          'nearest',
        );
        view.scrollTo(view.totalHeight);
        revealCursor();
      },
    },
    t,
  ),
  bindCommand(definitions.halfPageDown, { ...ROW_KEYS, menu: false, run: () => moveByHalfPage(1) }, t),
  bindCommand(definitions.halfPageUp, { ...ROW_KEYS, menu: false, run: () => moveByHalfPage(-1) }, t),
  bindCommand(
    definitions.showWholeLine,
    {
      ...ROW_KEYS,
      menu: false,
      when: () => cursorLineCut.value && matchTotal.value === 0,
      run: () => {
        if (cursor.value !== null) {
          showWholeLine(cursor.value);
        }
      },
    },
    t,
  ),
  bindCommand(definitions.copyLineLink, { ...ROW_KEYS, when: () => cursor.value !== null, run: copyLineLink }, t),
]);

// The rows moved: what was kept for a selection is another row now. Not on the document, which each 200 on the jobs'
// poll builds anew with every row where it was.
watch([shownFolded, showsOnlyMatches, openedGaps], () => {
  pinnedRow.value = null;
});
watch(matches, found => emit('matches', found), { immediate: true });
watch(
  () => props.address,
  address => {
    if (address) {
      const { cursor: target } = getLogOpening({
        log: props.log,
        steps: props.job.steps,
        jobFailed: jobFailed.value,
        address,
      });
      moveCursor(target, 'context');
    }
  },
);
// What shows is laid out by now; a wrapped line says how high it really is.
watch([shownRows, wrap, () => view.viewportWidth, lineHeight, characterWidth], measureRows, { flush: 'post' });
// Within the change, so that `keepInPlace` around it sees the heights before and after.
watch(() => view.viewportWidth, forgetMeasured, { flush: 'sync' });
watch(
  [wrap, showTimes],
  () => {
    forgetMeasured();
    revealCursor();
  },
  { flush: 'sync' },
);
watch([codeFont, () => props.codeTypography.lineHeight], () => {
  applyCodeTypography();
  void loadCodeFont();
});

onWindowEvent('mouseup', stopSelecting);
onMounted(() => {
  void loadCodeFont();
  if (cursorRow.value !== null) {
    view.reveal(cursorRow.value, 'context');
  }

  // Opened at the end: what the end says shows too, past any step that never got to run.
  if (noMarker.value && !props.address) {
    view.reveal(logDocument.value.rows.length - 1, 'nearest');
  }

  // Another job's log, with the search open: it is searched as it comes.
  if (query.value !== null) {
    placeBeforeSearch = getPlace();
    landOnFirstMatch();
  }

  window.document.addEventListener('selectionchange', onSelectionChange);
});
onBeforeUnmount(() => {
  clearTimeout(searchTimer);
  emit('matches', null);
  window.document.removeEventListener('selectionchange', onSelectionChange);
});

function forgetMeasured() {
  measured.value = new Map();
}

/** The Code role's font, size or line height changed, or its font came in: the lines are sized and wrapped anew. */
function applyCodeTypography() {
  const width = measureCharacterWidth();
  const height = getLineHeight();
  if (width === characterWidth.value && height === lineHeight.value) {
    return;
  }

  view.keepInPlace(() => {
    characterWidth.value = width;
    lineHeight.value = height;
    forgetMeasured();
  });
}

/** A font still on its way is measured as its fallback: measured again once it is in, if it is still the one. */
async function loadCodeFont() {
  const font = codeFont.value;
  await window.document.fonts.load(font);
  if (codeFont.value === font) {
    applyCodeTypography();
  }
}

function getLineHeight() {
  return props.codeTypography.lineHeight - LINE_TIGHTENING;
}

function getRowHeight(entry: LogDocumentRow, perLine: number, known: ReadonlyMap<number, number>) {
  switch (entry.kind) {
    case 'step':
      return STEP_HEIGHT;
    case 'gap':
      return GAP_HEIGHT;
    case 'end':
      return END_HEIGHT;
    case 'line': {
      const whole = wholeLines.value.has(entry.index);
      if (!wrap.value && !whole) {
        return lineHeight.value;
      }

      const height = known.get(entry.index);
      if (height !== undefined) {
        return height;
      }

      const length = getShownLength(entry.line);
      const characters = whole ? length : Math.min(length, MAX_SHOWN_CHARACTERS);
      return Math.max(1, Math.ceil(characters / perLine)) * lineHeight.value;
    }
    default:
      return assertNever(entry);
  }
}

function toShownRow(entry: LogDocumentRow, row: number): ShownRow {
  switch (entry.kind) {
    case 'step':
      return { kind: 'step', row, section: entry.section };
    case 'gap':
      return { kind: 'gap', row, first: entry.first, count: entry.last - entry.first + 1 };
    case 'end':
      return { kind: 'end', row };
    case 'line': {
      const { line, index } = entry;
      const whole = wholeLines.value.has(index);
      return {
        kind: 'line',
        row,
        index,
        line,
        time: showTimes.value && line.time !== null ? TIME_FORMAT.format(line.time) : null,
        text: getLogLineParts(`${getLinePrefix(line)}${line.text}`, {
          ranges: matches.value ? getMatchRanges(matches.value, index, currentMatch.value) : undefined,
          whole,
        }),
        whole,
      };
    }
    default:
      return assertNever(entry);
  }
}

function getLinePrefix(line: JobLogLine) {
  switch (line.kind) {
    case 'error':
      return `${t(l.errorPrefix)} `;
    case 'warning':
      return `${t(l.warningPrefix)} `;
    case 'group':
    case 'plain':
      return '';
    default:
      return assertNever(line.kind);
  }
}

function getShownLength(line: JobLogLine) {
  return getLinePrefix(line).length + line.text.length;
}

function getRange(section: LogSection) {
  const { lines } = section;
  const first = lines && props.log.lines[lines.first];
  const last = lines && props.log.lines[lines.last];
  return first && last ? { first: first.number, last: last.number } : null;
}

function getStepMatchCount(section: LogSection) {
  return section.step ? matches.value?.steps.get(section.step.number) : undefined;
}

/** A line in a step left out among only the matches gives way to the nearest that shows: the rows have no place for it. */
function moveCursor(target: number | null, mode: LogRevealMode) {
  const index = target === null ? null : getNearestShownLine({ document: logDocument.value, index: target });
  const line = index === null ? null : props.log.lines[index];
  if (index === null || !line) {
    return;
  }

  cursor.value = index;
  if (line.stepNumber !== null && shownFolded.value.has(line.stepNumber)) {
    const next = new Set(shownFolded.value);
    next.delete(line.stepNumber);
    setFolded(next);
  }

  const row = logDocument.value.lineRows[index];
  if (row !== undefined) {
    view.reveal(row, mode);
  }
}

function setFolded(next: ReadonlySet<number>) {
  if (showsOnlyMatches.value) {
    onlyFolded.value = next;
  } else {
    folded.value = next;
  }
}

function moveByLine(by: 1 | -1) {
  if (cursor.value === null) {
    return;
  }

  // Among only the matches a key goes row by row: a gap is one stop, whatever it holds.
  if (showsOnlyMatches.value) {
    moveCursor(cursorRow.value === null ? null : findLineFrom(cursorRow.value + by, by), 'nearest');
    followCursorToMatch();
  } else {
    moveCursor(getAdjacentLine({ document: logDocument.value, index: cursor.value, by }), 'nearest');
  }
}

function moveByStep(by: 1 | -1) {
  if (cursor.value === null) {
    return;
  }

  const target = getAdjacentStepLine({ document: logDocument.value, index: cursor.value, by });
  moveCursor(target, 'nearest');
  const headRow = target === null ? null : getLineSection(logDocument.value, target)?.headRow;
  if (headRow != null) {
    view.reveal(headRow, 'top');
  }
}

function moveByError(by: 1 | -1) {
  if (cursor.value === null) {
    return;
  }

  const error = getAdjacentError({ log: props.log, index: cursor.value, by });
  moveCursor(error === null ? null : getNearestShownLine({ document: logDocument.value, index: error, by }), 'context');
}

function moveByHalfPage(by: 1 | -1) {
  if (cursor.value === null || cursorRow.value === null) {
    return;
  }

  const distance = (view.viewportHeight / 2) * by;
  const row = view.getRowAt(view.getRowTop(cursorRow.value) + distance);
  const top = view.scrollTop + distance;
  moveCursor(findLineFrom(row, by) ?? (by > 0 ? props.log.lines.length - 1 : 0), 'nearest');
  view.scrollTo(top);
  revealCursor();
}

/**
 * The line a row stands for, the way the cursor is going: past a head to its step's line, or past one with none; `null`
 * off either end.
 */
function findLineFrom(start: number, by: 1 | -1) {
  const { rows } = logDocument.value;
  for (let row = start; row >= 0 && row < rows.length; row += by) {
    const entry = rows[row];
    if (entry?.kind === 'line') {
      return entry.index;
    }

    if (entry?.kind === 'gap') {
      return by > 0 ? entry.first : entry.last;
    }

    if (entry?.kind === 'step' && entry.section.folded && entry.section.lines) {
      return by > 0 ? entry.section.lines.first : entry.section.lines.last;
    }
  }

  return null;
}

function foldCursorStep() {
  const entry = cursorRow.value === null ? null : logDocument.value.rows[cursorRow.value];
  if (entry?.kind === 'gap') {
    openGap(entry.first);
    return;
  }

  const section = cursor.value === null ? null : getLineSection(logDocument.value, cursor.value);
  if (section?.step) {
    toggleSection(section);
    revealCursor();
  }
}

function toggleSection(section: LogSection) {
  const number = section.step?.number;
  if (number === undefined) {
    return;
  }

  const next = new Set(shownFolded.value);
  if (!next.delete(number)) {
    next.add(number);
  }

  setFolded(next);
}

/** A gap opens where it is, what is above it staying; the cursor is on its first line then. */
function openGap(first: number) {
  openedGaps.value = new Set(openedGaps.value).add(first);
  cursor.value = first;
  view.scrollTo(view.scrollTop);
}

/** A head pressed, in the document or stuck on top: the keys stay the log's, and a fold from above shows its head. */
function pressHead(section: LogSection) {
  const wasAbove = section.headRow !== null && view.getRowTop(section.headRow) < view.scrollTop;
  toggleSection(section);
  focusLog();
  // The rows below it are others now: what was brought into view last would be taken for another line.
  view.scrollTo(view.scrollTop);
  if (wasAbove && section.headRow !== null) {
    view.reveal(section.headRow, 'top');
  }
}

/**
 * Shows a line past the cut, the view staying where it is. What is to bring a search's hit past the cut into the open
 * calls this too.
 */
function showWholeLine(index: number) {
  measured.value.delete(index);
  wholeLines.value = new Set(wholeLines.value).add(index);
  // It is laid out from the view's left edge now.
  if (!wrap.value) {
    scroller.value?.scrollTo({ left: 0 });
  }

  // A row this tall has no "nearest" place: what was brought into view last would be taken to the line's far end.
  view.scrollTo(view.scrollTop);
}

function revealCursor() {
  if (cursorRow.value !== null) {
    view.reveal(cursorRow.value, 'nearest');
  }
}

/** A button pressed gives the keys back: Space folds rather than pressing it again. */
function focusLog() {
  scroller.value?.focus({ preventScroll: true });
}

function copyLineLink() {
  const line = cursor.value === null ? null : props.log.lines[cursor.value];
  if (!line) {
    return;
  }

  const hash =
    line.stepNumber !== null && line.stepLine !== null
      ? formatLogLineHash({ stepNumber: line.stepNumber, stepLine: line.stepLine })
      : '';
  const { nameWithOwner, runId, job } = props;
  void navigator.clipboard.writeText(
    `${getGitHubUrl(getWorkflowRunPath({ nameWithOwner, runId, jobId: job.id }))}${hash}`,
  );
}

/** The place in the whole log of a place in the document. */
function getMapPlace(y: number) {
  const row = view.getRowAt(y);
  const { from, to } = getRowLines({ log: props.log, document: logDocument.value, row });
  const top = view.getRowTop(row);
  const height = view.getRowTop(row + 1) - top;
  return height > 0 ? from + (to - from) * Math.min(1, (y - top) / height) : from;
}

/** A click on the map: the line there takes the cursor, its step opening, in the middle of the view. */
function moveToMapped(place: number) {
  moveToMiddle(findLineAt(props.log, place));
}

/** The line takes the cursor, its step opening, with its neighbours around it. */
function moveToMiddle(index: number | null) {
  moveCursor(index, 'nearest');
  if (index !== null && cursorRow.value !== null) {
    view.scrollTo(view.getRowTop(cursorRow.value) - view.viewportHeight / 2);
  }
}

async function openSearch() {
  if (query.value === null) {
    placeBeforeSearch = getPlace();
    query.value = '';
  }

  // Run from ⌘K this is past the menu going too, which hands the focus back as it unmounts.
  await nextTick();
  searchBar.value?.focus();
}

function typeQuery(text: string) {
  query.value = text;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(applyQuery, SEARCH_DELAY_MS);
}

/** Whether what is typed has been searched for yet: a key pressed right after typing means what is typed. */
function isQueryApplied() {
  return (query.value || null) === searched.value;
}

function applyQuery() {
  clearTimeout(searchTimer);
  searched.value = query.value || null;
  currentMatch.value = null;
  openedGaps.value = new Set();
  onlyFolded.value = new Set();
  landOnFirstMatch();
}

/** The first match from where the search began, so typing on narrows from there and doesn't wander down the log. */
function landOnFirstMatch() {
  const found = matches.value;
  if (found && found.lines.length > 0) {
    landOnMatch(findMatchFrom(found, placeBeforeSearch?.cursor ?? cursor.value ?? 0) ?? 0);
  } else {
    revealCursor();
  }
}

function moveByMatch(by: 1 | -1) {
  if (!isQueryApplied()) {
    applyQuery();
    return;
  }

  const found = matches.value;
  const total = matchTotal.value;
  if (!found || total === 0 || cursor.value === null) {
    return;
  }

  // The cursor may have left the match: the next one is then the next from where the cursor is.
  const at = currentMatch.value;
  const from = findMatchFrom(found, cursor.value) ?? total;
  const target = at !== null && found.lines[at] === cursor.value ? at + by : by > 0 ? from : from - 1;
  landOnMatch((target + total) % total);
}

function landOnMatch(position: number) {
  const found = matches.value;
  const index = found?.lines[position];
  const start = found?.starts[position];
  if (!found || index === undefined || start === undefined) {
    return;
  }

  currentMatch.value = position;
  if (start + found.length >= MAX_SHOWN_CHARACTERS && !wholeLines.value.has(index)) {
    showWholeLine(index);
  }

  moveCursor(index, 'context');
  void nextTick(showCurrentMatch);
}

/** A match can lie far along its line, off to the side or, in a whole line, screens below its start. */
function showCurrentMatch() {
  const mark = list.value?.querySelector('[data-current-match]');
  const shown = scroller.value?.getBoundingClientRect();
  if (!mark || !shown) {
    return;
  }

  const box = mark.getBoundingClientRect();
  const fitsDown = box.top >= shown.top + STEP_HEIGHT && box.bottom <= shown.bottom;
  const fitsAcross = box.left >= shown.left + gutterWidth.value && box.right <= shown.right;
  if (!fitsDown || !fitsAcross) {
    mark.scrollIntoView({ block: fitsDown ? 'nearest' : 'center', inline: fitsAcross ? 'nearest' : 'center' });
  }
}

function followCursorToMatch() {
  const found = matches.value;
  const position = found && cursor.value !== null ? findMatchFrom(found, cursor.value) : null;
  if (position !== null && found?.lines[position] === cursor.value) {
    currentMatch.value = position;
  }
}

// `onlyMatches` is the parent's: what is worked out from it, and so the document moved in, follows once it has rendered.
async function toggleOnlyMatches() {
  if (!isQueryApplied()) {
    applyQuery();
  }

  if (showsOnlyMatches.value) {
    onlyMatches.value = false;
    await nextTick();
    moveCursor(cursor.value, 'context');
    return;
  }

  if (matchTotal.value > 0) {
    onlyFolded.value = new Set();
    onlyMatches.value = true;
    await nextTick();
    const position = currentMatch.value;
    moveCursor(position === null ? cursor.value : (matches.value?.lines[position] ?? null), 'context');
    focusLog();
  }
}

/** Enter among only the matches: the line in the full log, where closing the search leaves it too. */
async function showInFullLog() {
  // A key pressed right after typing means what is typed; with no match that leaves nothing to show the line of.
  if (!isQueryApplied()) {
    applyQuery();
  }

  if (!showsOnlyMatches.value) {
    return;
  }

  const index = cursor.value;
  onlyMatches.value = false;
  placeBeforeSearch = null;
  await nextTick();
  moveToMiddle(index);
  followCursorToMatch();
  focusLog();
}

function closeSearch() {
  clearTimeout(searchTimer);
  const place = placeBeforeSearch;
  placeBeforeSearch = null;
  query.value = null;
  searched.value = null;
  currentMatch.value = null;
  onlyMatches.value = false;
  openedGaps.value = new Set();
  if (place) {
    returnTo(place);
  } else {
    revealCursor();
  }

  focusLog();
}

function getPlace(): LogPlace {
  const row = view.firstVisible;
  return {
    cursor: cursor.value,
    folded: folded.value,
    wholeLines: wholeLines.value,
    row,
    offset: view.scrollTop - view.getRowTop(row),
  };
}

function returnTo(place: LogPlace) {
  cursor.value = place.cursor;
  folded.value = place.folded;
  wholeLines.value = new Set(place.wholeLines);
  view.scrollTo(view.getRowTop(place.row) + place.offset);
}

/** A line clicked takes the cursor, unless the click ended a selection. */
function clickLine(index: number) {
  if (window.getSelection()?.isCollapsed !== false) {
    cursor.value = index;
  }
}

function startSelecting(row: number) {
  pinnedRow.value = row;
  selecting = true;
}

// A press collapses any selection first: only once the button is up does a collapsed one mean there is none.
function stopSelecting() {
  selecting = false;
  onSelectionChange();
}

function onSelectionChange() {
  if (!selecting && window.getSelection()?.isCollapsed !== false) {
    pinnedRow.value = null;
  }
}

function measureRows() {
  const rowElements = list.value?.children;
  if (!rowElements) {
    return;
  }

  const rows = heights.value;
  const known = measured.value;
  let changed = false;
  for (const [position, shown] of shownRows.value.entries()) {
    const element = rowElements[position];
    if (shown.kind === 'line' && (wrap.value || shown.whole) && element instanceof HTMLElement) {
      const height = element.offsetHeight;
      if (height > 0 && height !== rows[shown.row]) {
        known.set(shown.index, height);
        changed = true;
      }
    }
  }

  if (changed) {
    view.keepInPlace(() => triggerRef(measured));
  }
}

function measureCharacterWidth() {
  const context = window.document.createElement('canvas').getContext('2d');
  if (!context) {
    return props.codeTypography.size * DEFAULT_CHARACTER_EMS;
  }

  context.font = codeFont.value;
  return context.measureText('M').width;
}
</script>

<template>
  <div :class="css.workflowJobLog">
    <WorkflowLogSearch
      v-if="query !== null"
      ref="searchBar"
      :query="query"
      :matches="matches"
      :position="currentMatch"
      :line-total="log.lines.length"
      :only-matches="showsOnlyMatches"
      @update:query="typeQuery"
      @next="moveByMatch(1)"
      @previous="moveByMatch(-1)"
      @show-in-full-log="showInFullLog"
      @toggle-only="toggleOnlyMatches"
      @close="closeSearch"
      @field-focus="emit('searchFieldFocus', $event)"
    />
    <!-- Hidden and not gone: W and T stay on while the search is open. -->
    <WorkflowLogToolbar
      :hidden="query !== null"
      :job="job.name"
      :size="size"
      @pressed="focusLog"
    >
      <template #tools>
        <slot name="tools" />
      </template>
      <span
        v-if="noMarker"
        :class="css.workflowJobLog_noMarker"
        tid="workflow-log-errors"
        >{{ t(l.noErrorMarker) }}</span
      >
      <span
        v-else-if="log.errors.length > 0"
        :class="css.workflowJobLog_errors"
        tid="workflow-log-errors"
      >
        {{ t(l.errorPosition, { position: errorPosition, total: log.errors.length }) }}
        <Kbd :keys="keyOf(definitions.nextError)" />
      </span>
      <span :class="css.workflowJobLog_search">
        <Button
          variant="field"
          size="sm"
          block
          :icon="Search"
          :kbd="keyOf(definitions.searchLog)"
          :keyshortcuts="keyOf(definitions.searchLog)"
          tid="workflow-log-open-search"
          @click="void openSearch()"
        >
          {{ t(l.searchPlaceholder) }}
        </Button>
      </span>
    </WorkflowLogToolbar>
    <slot name="head" />
    <div :class="css.workflowJobLog_body">
      <div :class="css.workflowJobLog_main">
        <div
          ref="scroller"
          :class="css.workflowJobLog_scroller"
          tabindex="0"
          data-screen-keys
          tid="workflow-job-log"
          @scroll.passive="view.onScroll()"
        >
          <ol
            ref="list"
            :class="[css.workflowJobLog_list, wrap && css.workflowJobLog_list_wrapped]"
            :style="{
              paddingTop: `${view.getRowTop(view.start)}px`,
              paddingBottom: `${view.totalHeight - view.getRowTop(view.end)}px`,
            }"
            :aria-label="job.name"
          >
            <template
              v-for="shown in shownRows"
              :key="shown.kind === 'line' ? shown.line.number : `${shown.kind}${shown.row}`"
            >
              <li
                v-if="shown.kind === 'step'"
                :class="css.workflowJobLog_step"
                :style="{ width: `${view.viewportWidth}px` }"
                tid="workflow-log-step"
              >
                <WorkflowLogStepRow
                  :section="shown.section"
                  :range="getRange(shown.section)"
                  :cursor="shown.section.folded && shown.section.step?.number === cursorStepNumber"
                  :match-count="getStepMatchCount(shown.section)"
                  @toggle="pressHead(shown.section)"
                />
              </li>
              <li
                v-else-if="shown.kind === 'line'"
                :class="[
                  css.workflowJobLog_line,
                  css[`workflowJobLog_line_${shown.line.kind}`],
                  shown.row === cursorRow && css.workflowJobLog_line_cursor,
                  shown.whole && css.workflowJobLog_line_whole,
                ]"
                :style="wrap ? undefined : { width: `${contentWidth}px` }"
                :aria-current="shown.row === cursorRow ? 'true' : undefined"
                tid="workflow-log-line"
                @mousedown="startSelecting(shown.row)"
                @click="clickLine(shown.index)"
              >
                <span :class="css.workflowJobLog_gutter">
                  <span :class="css.workflowJobLog_number">{{ shown.line.number }}</span>
                  <span
                    v-if="showTimes"
                    :class="css.workflowJobLog_time"
                    >{{ shown.time }}</span
                  >
                </span>
                <span
                  :class="[css.workflowJobLog_text, shown.whole && css.workflowJobLog_text_whole]"
                  :style="
                    shown.whole ? { width: `${textWidth + TEXT_END_PADDING}px`, left: `${gutterWidth}px` } : undefined
                  "
                  tid="workflow-log-text"
                  ><span
                    v-for="(chunk, chunkIndex) in shown.text.chunks"
                    :key="chunkIndex"
                    :class="shown.text.chunks.length > 1 && css.workflowJobLog_chunk"
                    ><template
                      v-for="(part, position) in chunk"
                      :key="position"
                      ><span
                        v-if="part.control"
                        :class="[
                          css.workflowJobLog_control,
                          part.highlighted && css.workflowJobLog_highlight,
                          part.current && css.workflowJobLog_highlight_current,
                        ]"
                        :data-control="part.control"
                        :data-current-match="part.current ? '' : undefined"
                        >{{ part.text }}</span
                      ><mark
                        v-else-if="part.highlighted"
                        :class="[css.workflowJobLog_highlight, part.current && css.workflowJobLog_highlight_current]"
                        :data-current-match="part.current ? '' : undefined"
                        >{{ part.text }}</mark
                      ><template v-else>{{ part.text }}</template></template
                    ></span
                  ><button
                    v-if="shown.text.hidden > 0"
                    type="button"
                    :class="css.workflowJobLog_cut"
                    :aria-keyshortcuts="keyOf(definitions.showWholeLine)"
                    tid="workflow-log-more"
                    @click="
                      showWholeLine(shown.index);
                      focusLog();
                    "
                  >
                    {{ t(l.moreCharacters, { count: shown.text.hidden }) }}
                    <Kbd
                      v-if="shown.row === cursorRow && matchTotal === 0"
                      :keys="keyOf(definitions.showWholeLine)"
                      size="sm"
                    /></button
                ></span>
              </li>
              <li
                v-else-if="shown.kind === 'gap'"
                :class="css.workflowJobLog_gap"
                :style="{ width: `${view.viewportWidth}px` }"
                :aria-current="shown.row === cursorRow ? 'true' : undefined"
                tid="workflow-log-gap"
              >
                <button
                  type="button"
                  :class="[
                    css.workflowJobLog_gapButton,
                    shown.row === cursorRow && css.workflowJobLog_gapButton_cursor,
                  ]"
                  :aria-keyshortcuts="keyOf(definitions.fold)"
                  @click="
                    openGap(shown.first);
                    focusLog();
                  "
                >
                  <span
                    :class="css.workflowJobLog_gapDots"
                    aria-hidden="true"
                    >⋯</span
                  >
                  {{ t(l.skippedLines, { count: shown.count, shown: NUMBER_FORMAT.format(shown.count) }) }}
                </button>
              </li>
              <li
                v-else
                :class="css.workflowJobLog_end"
                :style="{ width: `${view.viewportWidth}px` }"
                tid="workflow-log-end"
              >
                <CircleAlert
                  :class="css.workflowJobLog_endIcon"
                  aria-hidden="true"
                />
                {{ t(l.logEnd) }}
              </li>
            </template>
          </ol>
        </div>
        <div
          v-if="stickySection"
          :class="css.workflowJobLog_sticky"
          :style="{
            width: `${view.viewportWidth}px`,
            transform: stickyOffset < 0 ? `translateY(${stickyOffset}px)` : undefined,
          }"
          tid="workflow-log-sticky"
        >
          <WorkflowLogStepRow
            :section="stickySection"
            :range="getRange(stickySection)"
            :match-count="getStepMatchCount(stickySection)"
            @toggle="stickySection && pressHead(stickySection)"
          />
        </div>
      </div>
      <WorkflowLogMap
        :total="mapTotal"
        :view-top="mapViewTop"
        :view-height="mapViewBottom - mapViewTop"
        :height="view.viewportHeight"
        :steps="mapSteps"
        :errors="mapErrors"
        :matches="mapMatches"
        :cursor="mapCursor"
        @move="moveToMapped"
      />
    </div>
  </div>
</template>

<style lang="scss" module="css">
// A log line: the Code role's line height, 2px tighter than a diff's, so more of a long log fits (`LINE_TIGHTENING`).
$job-log-line-height: calc(#{$line-height-code} - 2px);

.workflowJobLog {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.workflowJobLog_noMarker {
  flex: none;
  color: $color-fg-dim;
}

.workflowJobLog_errors {
  display: inline-flex;
  flex: none;
  gap: $spacing-6;
  align-items: center;
  color: $color-fg-2;
}

.workflowJobLog_body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.workflowJobLog_main {
  position: relative;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.workflowJobLog_scroller {
  height: 100%;
  overflow: auto;
  // The cursor's row shows where the keyboard is; a ring around the whole log only shouts.
  outline: none;
}

// As wide as the widest line: a sticky row is held only within its parent, so a list as wide as the view lets the
// step rows, gaps and the end slide away with the text. Wrapped, it is the view's width, which the lines wrap at.
.workflowJobLog_list {
  width: max-content;
  min-width: 100%;
  margin: 0;
  font-family: $font-family-code;
  font-size: $font-size-code;
  line-height: $job-log-line-height;
  color: $color-fg-2;
  list-style: none;
  padding-inline: 0;
}

.workflowJobLog_step {
  position: sticky;
  left: 0;
  height: 26px;
}

// Exactly: a glyph from a fallback font (✓, ℹ) would make the line box a pixel higher, and every row's place is counted.
.workflowJobLog_line {
  display: flex;
  min-width: 100%;
  height: $job-log-line-height;
  background: $color-bg;
}

.workflowJobLog_list_wrapped {
  width: auto;
}

.workflowJobLog_list_wrapped .workflowJobLog_line {
  height: auto;
  min-height: $job-log-line-height;
}

.workflowJobLog_line_whole {
  height: auto;
  min-height: $job-log-line-height;
}

.workflowJobLog_line_error {
  color: $color-fg;
  background: linear-gradient(rgba($color-red, 0.06), rgba($color-red, 0.06)), $color-bg;

  .workflowJobLog_text {
    font-weight: $font-weight-medium;
  }
}

.workflowJobLog_line_warning {
  color: $color-amber;
}

.workflowJobLog_line_group {
  color: $color-fg;
}

.workflowJobLog_line_plain {
  color: $color-fg-2;
}

.workflowJobLog_line_cursor {
  color: $color-fg;
  background: $color-sel;

  .workflowJobLog_gutter {
    box-shadow: inset 2px 0 0 $color-accent;
  }

  .workflowJobLog_number {
    color: $color-fg-2;
  }

  &.workflowJobLog_line_error {
    background: linear-gradient(rgba($color-red, 0.12), rgba($color-red, 0.12)), $color-bg;

    .workflowJobLog_gutter {
      box-shadow: inset 2px 0 0 $color-red;
    }
  }
}

// Over the text as it scrolls sideways, so the numbers stay; out of what a selection copies.
.workflowJobLog_gutter {
  position: sticky;
  left: 0;
  display: flex;
  flex: none;
  font-size: $font-size-code-small;
  color: $color-fg-dim;
  user-select: none;
  background: inherit;
}

.workflowJobLog_number {
  flex: none;
  width: 52px;
  margin-right: $spacing-14;
  text-align: right;
}

.workflowJobLog_time {
  flex: none;
  width: 56px;
  margin-right: $spacing-14;
}

.workflowJobLog_text {
  flex: 1;
  min-width: 0;
  padding-right: $spacing-12;
  white-space: pre;
}

.workflowJobLog_list_wrapped .workflowJobLog_text {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

// Held still by the sides of the view while the other lines scroll sideways; its size is set from what the view has.
.workflowJobLog_text_whole {
  position: sticky;
  flex: none;
  box-sizing: border-box;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.workflowJobLog_chunk {
  display: block;
}

.workflowJobLog_highlight {
  color: $color-fg;
  background: rgba($color-accent, 0.25);
  border-radius: 2px;
}

.workflowJobLog_highlight_current {
  color: $color-bg;
  background: $color-accent;
}

.workflowJobLog_search {
  flex: none;
  width: 220px;
}

// Held at the left of the view as the lines scroll sideways.
.workflowJobLog_gap {
  position: sticky;
  left: 0;
  height: 24px;
}

.workflowJobLog_gapButton {
  @include focus-ring;

  display: flex;
  gap: $spacing-14;
  align-items: center;
  width: 100%;
  height: 100%;
  padding: 0;
  font-family: $font-family-sans;
  font-size: $font-size-2xs;
  color: $color-fg-dim;
  text-align: left;
  cursor: pointer;
  background: $color-bg;
  border: 0;

  &:hover {
    color: $color-fg-2;
  }
}

.workflowJobLog_gapButton_cursor {
  color: $color-fg-2;
  background: $color-sel;
  box-shadow: inset 2px 0 0 $color-accent;
}

.workflowJobLog_gapDots {
  flex: none;
  width: 52px;
  font-family: $font-family-code;
  text-align: right;
}

// Held at the edge of the view: the end of a line cut lies thousands of pixels off to the side, or below, if wrapped.
.workflowJobLog_cut {
  @include focus-ring;

  position: sticky;
  right: 0;
  bottom: 0;
  display: inline-flex;
  gap: $spacing-6;
  align-items: center;
  height: $job-log-line-height;
  padding: 0 $spacing-6;
  font: inherit;
  color: $color-fg-dim;
  vertical-align: top;
  cursor: pointer;
  user-select: none;
  background: $color-bg-2;
  border: 0;

  &:hover {
    color: $color-fg-2;
  }
}

// `isolate`: what the character does to the direction of text ends at the end of this element, which it is alone in.
.workflowJobLog_control {
  padding-inline: $spacing-2;
  font-size: $font-size-code-small;
  color: $color-fg-dim;
  background: $color-bg-3;
  border-radius: $radius-sm;
  unicode-bidi: isolate;

  &::before {
    content: attr(data-control);
  }
}

.workflowJobLog_end {
  position: sticky;
  left: 0;
  display: flex;
  gap: $spacing-8;
  align-items: center;
  box-sizing: border-box;
  height: 42px;
  padding: 0 $spacing-14 0 18px;
  font-family: $font-family-sans;
  color: $color-fg-2;
  background: $color-bg-2;
  border-top: 1px solid $color-border;
}

.workflowJobLog_endIcon {
  flex: none;
  width: 13px;
  height: 13px;
  color: $color-fg-dim;
}

.workflowJobLog_sticky {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
}
</style>

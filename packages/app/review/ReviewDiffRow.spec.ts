import { composeStories } from '@storybook/vue3-vite';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { estimateReviewRowHeight } from './buildReviewRows.js';
import type { ReviewGapRow, ReviewRow } from './buildReviewRows.js';
import * as stories from './ReviewDiffRow.stories.js';
import { PHONE_TYPOGRAPHY } from '@/typography/TypographyStore.js';
import { MAX_MATCHES_PER_LINE } from '@/workflows/utils/findLogMatches.js';

const {
    CappedMarks,
    CodeKinds,
    Collapsed,
    CursorSplit,
    CursorSplitAdded,
    CursorSplitChanged,
    CursorSplitDeleted,
    CursorUnifiedDeleted,
    ExpansionReset,
    ExpansionResetNothingHidden,
    FourDigitsSplit,
    FourDigitsUnified,
    Gaps,
    PatchPlaceholderSplit,
    PatchPlaceholderUnified,
    Split,
    SplitColoured,
    SplitCommented,
    SplitMarked,
    SplitMarkedTight,
    TallerCode,
    ThreadReplying,
    Unified,
    UnifiedColoured,
    UnifiedCommented,
    UnifiedMarked,
    UnifiedMarkedTight,
    Wide,
} = composeStories(stories);
/** The stories draw in the Code line height the styles fall back to. */
const LINE_HEIGHT = PHONE_TYPOGRAPHY.code.lineHeight;

test('the end of a file, open or collapsed to its header, is drawn as tall as estimated', async () => {
    await Collapsed.run();

    const heights = (selector: string) =>
        [...document.querySelectorAll(selector)].map(end => end.parentElement?.getBoundingClientRect().height);
    const open = heights('[class*="reviewDiffRow_end"]:not([class*="reviewDiffRow_endCollapsed"])');
    const collapsed = heights('[class*="reviewDiffRow_endCollapsed"]');

    expect(open).toEqual([estimateReviewRowHeight({ kind: 'end', key: 'end', collapsed: false }, LINE_HEIGHT)]);
    const collapsedEstimate = estimateReviewRowHeight({ kind: 'end', key: 'end', collapsed: true }, LINE_HEIGHT);
    expect(collapsed).toEqual([collapsedEstimate, collapsedEstimate, collapsedEstimate, collapsedEstimate]);
});

test("a gap is drawn as tall as estimated: two arrows between hunks, one at a file's top, its end or for a short gap", async () => {
    await Gaps.run();
    const gaps = () =>
        [...document.querySelectorAll('[tid="review-gap"]')].map(gap => gap.getBoundingClientRect().height);

    expect(gaps()).toEqual([
        estimateReviewRowHeight(gapRow({ hidden: 26, afterStart: 0, afterEnd: 26, underEdge: true }), LINE_HEIGHT),
        estimateReviewRowHeight(gapRow({ hidden: 33, afterStart: 33, afterEnd: 66 }), LINE_HEIGHT),
        estimateReviewRowHeight(gapRow({ hidden: 8, afterStart: 73, afterEnd: 81 }), LINE_HEIGHT),
        estimateReviewRowHeight(gapRow({ hidden: 32, afterStart: 88, afterEnd: 120, atFileEnd: true }), LINE_HEIGHT),
    ]);

    await ExpansionReset.run();
    // Between hunks, saying the push reset it.
    expect(gaps()[0]).toBe(estimateReviewRowHeight(gapRow({ hidden: 30, afterStart: 10, afterEnd: 40 }), LINE_HEIGHT));

    await ExpansionResetNothingHidden.run();
    // No arrow at all.
    expect(gaps()[0]).toBe(estimateReviewRowHeight(gapRow({ hidden: 0, afterStart: 10, afterEnd: 40 }), LINE_HEIGHT));
});

test('a resolved thread is drawn as the one line estimated, a reply on its way leaving it one; a reply is only estimated', async () => {
    await ThreadReplying.run();
    await expect.element(page.getByRole('group', { name: 'Reply to sofiab' })).toBeVisible();
    const rows: ReviewRow[] = ThreadReplying.parameters.rows;
    const drawn = [...document.querySelectorAll('[role="group"][aria-label^="Thread by"]')].map(
        thread => thread.closest('[class*="reviewDiffRow"]')!.getBoundingClientRect().height,
    );
    const estimated = rows.map(row => estimateReviewRowHeight(row, LINE_HEIGHT));

    expect(drawn).toHaveLength(5);
    // Resolved: one line, as estimated, and still one with a reply on its way, though that is estimated open.
    expect(drawn[3]).toBe(estimated[3]);
    expect(drawn[4]).toBe(drawn[3]);
});

test("a placeholder from the patch is drawn as tall as estimated, which is the diff's: its lines a line each, its gaps a gap's height", async () => {
    const topGap = estimateReviewRowHeight(
        gapRow({ hidden: 10, afterStart: 0, afterEnd: 10, underEdge: true }),
        LINE_HEIGHT,
    );
    const gap = estimateReviewRowHeight(gapRow({ hidden: 30, afterStart: 10, afterEnd: 40 }), LINE_HEIGHT);
    const lastGap = estimateReviewRowHeight(
        gapRow({ hidden: 30, afterStart: 10, afterEnd: 40, atFileEnd: true }),
        LINE_HEIGHT,
    );
    for (const story of [PatchPlaceholderSplit, PatchPlaceholderUnified]) {
        await story.run();
        const rows = [...document.querySelectorAll('[class*="reviewDiffRow_block"]')];
        const isGap = (row: Element) => row.querySelector('[tid="review-placeholder-gap"]') !== null;
        const height = (row: Element) => row.getBoundingClientRect().height;

        // A gap at the top under the header's edge, two between hunks, one after the last, which the block's own edge follows.
        expect(rows.filter(isGap).map(height)).toEqual([topGap, gap, gap, lastGap]);
        const lines = rows.filter(row => !isGap(row));
        expect(lines.length).toBeGreaterThan(20);
        expect(lines.every(row => height(row) === LINE_HEIGHT)).toBe(true);
        expect(rows.filter(isGap).every(row => row.querySelector('button, [tabindex]') === null)).toBe(true);
    }
});

test("at another Code line height a line, a guessed file on its way and its patch's lines are drawn as tall as estimated", async () => {
    await TallerCode.run();
    const rows: ReviewRow[] = TallerCode.parameters.rows;
    const { lineHeight } = TallerCode.parameters.code;
    const drawn = [...document.querySelector('[tid="taller-code"]')!.children].map(
        row => row.getBoundingClientRect().height,
    );
    const sizedByCode = (row: ReviewRow) =>
        row.kind === 'line' || (row.kind === 'placeholder' && (row.part.kind === 'line' || row.part.kind === 'guess'));

    expect(drawn).toHaveLength(rows.length);
    const checked = rows.flatMap((row, index) => (sizedByCode(row) ? [{ row, height: drawn[index] }] : []));
    expect(checked.length).toBeGreaterThan(20);
    for (const { row, height } of checked) {
        expect(height).toBe(estimateReviewRowHeight(row, lineHeight));
    }
    // A line is the line height asked for, not the default the estimates would match as well.
    expect(checked[0]?.height).toBe(26);
});

test('with the keyboard on an arrow, the count says what ↵ does; a click leaves it the count', async () => {
    await Gaps.run();

    await tabTo('Show 20 above line 27');
    await expect.element(page.getByText('↵ shows 20 above line 27', { exact: true })).toBeVisible();
    await userEvent.tab();
    await expect.element(page.getByText('↵ shows 20 below line 33', { exact: true })).toBeVisible();
    await expect.element(page.getByText('26 lines above', { exact: true })).toBeVisible();
    await tabTo('Show 8 lines');
    await expect.element(page.getByText('↵ shows 8 lines', { exact: true })).toBeVisible();
    await userEvent.tab({ shift: true });
    await expect.element(page.getByText('8 lines', { exact: true })).toBeVisible();

    const below = page.getByRole('button', { name: 'Show 20 below line 88' });
    await userEvent.click(below);
    await userEvent.unhover(below);
    await expect.element(page.getByText('32 lines below', { exact: true })).toBeVisible();
});

/** Tabs on until the button so named has the focus, past what comes before it in the story. */
async function tabTo(name: string) {
    for (let step = 0; step < 30 && document.activeElement?.getAttribute('aria-label') !== name; step++) {
        await userEvent.tab();
    }

    expect(document.activeElement?.getAttribute('aria-label')).toBe(name);
}

test('a gap a push reset with nothing hidden says only that: no arrow, no click', async () => {
    await ExpansionResetNothingHidden.run();
    const gap = page.getByText('Context you expanded here was reset by the push', { exact: true }).element();
    const row = gap.closest('[tid="review-gap"]')!;

    expect(row.querySelectorAll('button')).toHaveLength(0);
    await userEvent.click(gap);
    expect(ExpansionResetNothingHidden.args.onExpand).not.toHaveBeenCalled();
});

test('an arrow says what it shows on hover; on the rest of the row the arrow a click takes lights and says it', async () => {
    await Gaps.run();
    const between = page.getByText('33 lines').element().closest('[tid="review-gap"]');
    expect(between).not.toBeNull();

    await userEvent.hover(page.getByRole('button', { name: 'Show 20 below line 33' }));
    await expect.element(page.getByText('Show 20 below line 33', { exact: true })).toBeVisible();

    await userEvent.hover(between!.querySelector('[class*="diffGap_count"]')!);
    await expect.element(page.getByText('Show 20 above line 67', { exact: true })).toBeVisible();
    expect(page.getByRole('button', { name: 'Show 20 above line 67' }).element().className).toContain(
        'diffGap_arrow_lit',
    );

    await userEvent.unhover(between!);
    await expect.element(page.getByText('33 lines', { exact: true })).toBeVisible();
});

test('an arrow shows 20 its way, a click on the row 20 toward the hunk named, a short gap all of it', async () => {
    await Gaps.run();
    const expanded = (direction: string, count: number) =>
        expect(Gaps.args.onExpand).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'gap' }), {
            direction,
            count,
        });

    await userEvent.click(page.getByRole('button', { name: 'Show 20 below line 33' }));
    expanded('down', 20);
    await userEvent.click(page.getByRole('button', { name: 'Show 20 above line 27' }));
    expanded('up', 20);
    await userEvent.click(page.getByText('33 lines', { exact: true }));
    expanded('up', 20);
    await userEvent.click(page.getByText('32 lines below', { exact: true }));
    expanded('down', 20);
    await userEvent.click(page.getByRole('button', { name: 'Show 8 lines' }));
    expanded('up', 8);
    expect(Gaps.args.onExpand).toHaveBeenCalledTimes(5);
});

interface GapRowParams {
    readonly hidden: number;
    readonly afterStart: number;
    readonly afterEnd: number;
    readonly atFileEnd?: boolean;
    readonly underEdge?: boolean;
}

function gapRow({ hidden, afterStart, afterEnd, atFileEnd = false, underEdge = false }: GapRowParams): ReviewGapRow {
    return {
        kind: 'gap',
        key: 'gap',
        hidden,
        firstLine: afterStart + 1,
        firstOlderLine: afterStart + 1,
        range: { beforeStart: afterStart, beforeEnd: afterEnd, afterStart, afterEnd },
        atFileEnd,
        enclosing: null,
        expansionReset: false,
        underEdge,
    };
}

test.each([
    ['split', Split, SplitColoured],
    ['unified', Unified, UnifiedColoured],
])('colours change no text and no height, %s, a line that wraps included', async (_layout, Plain, Coloured) => {
    await Plain.run();
    const plain = readCode();
    await Coloured.run();
    const coloured = readCode();

    expect(coloured).toEqual(plain);
    expect(Math.max(...plain.heights)).toBeGreaterThan(20);
    expect(document.querySelectorAll('[class*="diffCode_keyword"]').length).toBeGreaterThan(0);
    expect(document.querySelector('code img')).toBeNull();
    expect(plain.texts.join('\n')).toContain('<img src=x>');
});

test.each([
    ['split', SplitColoured, SplitMarked],
    ['unified', UnifiedColoured, UnifiedMarked],
])(
    "find's marks change no text and no height, keep the colours inside, and each is a 1 px ring whole inside its row, %s",
    async (_layout, Coloured, Marked) => {
        await Coloured.run();
        const coloured = readCode();
        await Marked.run();

        expect(readCode()).toEqual(coloured);
        const marks = [...document.querySelectorAll('code mark')];
        const current = marks.filter(mark => mark.hasAttribute('data-current-match'));
        expect(current.map(mark => mark.textContent)).toEqual(['MAX_BATCH']);
        expect(marks.map(mark => mark.textContent)).toContain('xponen');
        const inString = marks.find(mark => mark.textContent === 'xponen')!;
        expect(inString.querySelector('[tid="code-string"]')).not.toBeNull();
        const inComment = marks.find(mark => mark.textContent === 'nobody')!;
        expect(getComputedStyle(inComment.firstElementChild!).color).toBe(
            getComputedStyle(document.querySelector('[tid="code-comment"]')!).color,
        );
        expect(getCode('RETRY_DELAY_MS').querySelector('mark')).toBeNull();
        expectRingsInsideRows(marks);
        // The current match's ring is $color-find-match-outline (#f2cc60), unlike the others'.
        const currentRing = getComputedStyle(current[0]!).outlineColor;
        expect(currentRing).toBe('rgb(242, 204, 96)');
        expect(getComputedStyle(inString).outlineColor).not.toBe(currentRing);
    },
);

test.each([
    ['split at 16/20', SplitMarkedTight],
    ['unified at 12/15', UnifiedMarkedTight],
])("find's rings stay whole inside their rows in a line tight for its characters, %s", async (_layout, Marked) => {
    await Marked.run();

    const marks = [...document.querySelectorAll('code mark')];
    expect(marks.length).toBeGreaterThan(2);
    // The ring is pulled in here, so the check below measures a ring that would stick out without it.
    expect(Number.parseFloat(getComputedStyle(marks[0]!).outlineOffset)).toBeLessThan(0);
    expectRingsInsideRows(marks);
});

/**
 * Every ring is whole: no row, its own or a neighbour, cuts it (D47); 2 px between the glyphs and the ring at its
 * sides, and nothing drawn but the ring.
 */
function expectRingsInsideRows(marks: readonly Element[]) {
    for (const mark of marks) {
        const style = getComputedStyle(mark);
        expect(style.outlineWidth, mark.textContent ?? '').toBe('1px');
        expect(style.boxShadow, mark.textContent ?? '').toBe('none');
        const offset = Number.parseFloat(style.outlineOffset);
        const reach = offset + Number.parseFloat(style.outlineWidth);
        const ring = mark.getBoundingClientRect();
        const row = mark.closest('[data-cursor-key]')!.getBoundingClientRect();
        expect(ring.top - reach, mark.textContent ?? '').toBeGreaterThanOrEqual(row.top);
        expect(ring.bottom + reach, mark.textContent ?? '').toBeLessThanOrEqual(row.bottom);
        expect(ring.left - reach, mark.textContent ?? '').toBeGreaterThanOrEqual(row.left);
        expect(ring.right + reach, mark.textContent ?? '').toBeLessThanOrEqual(row.right);
        // The ring's inner edge is `offset` from the box, the glyphs the padding.
        expect(Number.parseFloat(style.paddingLeft) + offset, mark.textContent ?? '').toBe(2);
        expect(Number.parseFloat(style.paddingRight) + offset, mark.textContent ?? '').toBe(2);
    }
}

function readCode() {
    const codes = [...document.querySelectorAll('code')];
    return {
        texts: codes.map(code => code.textContent),
        heights: codes.map(code => code.getBoundingClientRect().height),
    };
}

test.each([
    ['split', SplitColoured],
    ['unified', UnifiedColoured],
])('an unchanged and an added line are drawn in one colour, %s', async (_layout, Coloured) => {
    await Coloured.run();

    const unchanged = getCode('const RETRY_DELAY_MS');
    const added = getCode('const MAX_BATCH = 50');

    expect(getComputedStyle(unchanged).color).toBe(getComputedStyle(added).color);
});

test('each kind of token has a colour of its own', async () => {
    await CodeKinds.run();

    const kinds = ['comment', 'keyword', 'string', 'constant', 'title', 'tag', 'builtin'];
    const colours = kinds.map(kind => {
        const span = document.querySelector(`[tid="code-${kind}"]`);
        expect(span, kind).not.toBeNull();
        return getComputedStyle(span!).color;
    });
    const code = getComputedStyle(document.querySelector('code')!).color;

    expect(new Set([...colours, code]).size).toBe(kinds.length + 1);
});

test("a line with more of find's matches than are kept marks only the first ones", async () => {
    await CappedMarks.run();

    expect(document.querySelectorAll('code mark')).toHaveLength(MAX_MATCHES_PER_LINE);
    expect(document.querySelector('code mark')?.closest('code')?.textContent).toHaveLength(1005);
});

function getCode(text: string) {
    const code = [...document.querySelectorAll('code')].find(element => element.textContent?.includes(text));
    expect(code, text).toBeDefined();
    return code!;
}

test.each([
    ['split', SplitCommented],
    ['unified', UnifiedCommented],
])('the lines a comment is being written on have their numbers on that side in accent, %s', async (_layout, Story) => {
    await Story.run();
    await expect.element(page.getByRole('button', { name: 'Comment on line 3' }).first()).toBeVisible();
    const accent = page
        .getByRole('button', { name: /^Comment on line/ })
        .elements()
        .filter(number => getComputedStyle(number).color === 'rgb(123, 135, 247)')
        .map(number => number.textContent.trim());

    // The story comments on lines 3–5 of the newer side.
    expect(accent).toEqual(['3', '4', '5']);
});

test.each([
    ['split', FourDigitsSplit],
    ['unified', FourDigitsUnified],
])(
    "on the cursor's row a four-digit number's comment button sits between it and the code, %s",
    async (_layout, Story) => {
        await Story.run();
        const row = getCursorRow();
        const buttons = getCommentButtons(row);
        expect(buttons.length).toBeGreaterThan(0);

        for (const button of buttons) {
            const box = button.getBoundingClientRect();
            const half = button.closest('[class*="diffRowSplit_cell"]') ?? row;
            const numbers = [...half.querySelectorAll('button:not([aria-keyshortcuts])')];
            const code = half.querySelector('code')!.getBoundingClientRect();
            expect(numbers.length).toBeGreaterThan(0);
            for (const number of numbers) {
                expect(number.getBoundingClientRect().right).toBeLessThanOrEqual(box.left);
            }
            expect(box.right).toBeLessThanOrEqual(code.left);
        }
    },
);

test.each([
    ['an unchanged line', CursorSplit, ['before', 'after']],
    ['an added line alone', CursorSplitAdded, ['after', 'after']],
    ['a deleted line alone', CursorSplitDeleted, ['before', 'before']],
    ['unified, a deleted line', CursorUnifiedDeleted, ['before']],
] as const)(
    "on the cursor's row each comment button comments on its half's line, an empty half's on the row's: %s",
    async (_name, Story, sides) => {
        await Story.run();
        const row = getCursorRow();
        const numbers = new Map(
            [...row.querySelectorAll('button:not([aria-keyshortcuts])')].map(number => [
                number.closest('[class*="diffRowSplit_cell"]')?.matches(':first-child') === false ? 'after' : 'before',
                Number(number.textContent),
            ]),
        );
        const buttons = getCommentButtons(row);
        expect(buttons).toHaveLength(sides.length);

        for (const [index, side] of sides.entries()) {
            // The unified row's numbers are one cell: the deleted line has only its older one.
            const line = numbers.get(side) ?? numbers.get('before');
            expect(line).toBeGreaterThan(0);
            await userEvent.click(buttons[index]!);
            expect(Story.args.onGutter).toHaveBeenCalledWith(
                expect.objectContaining({ type: 'pointerdown' }),
                side,
                line,
            );
            expect(Story.args.onGutter).toHaveBeenLastCalledWith(
                expect.objectContaining({ type: 'click' }),
                side,
                line,
            );

            await userEvent.click(buttons[index]!, { modifiers: ['Shift'] });
            expect(Story.args.onGutter).toHaveBeenLastCalledWith(
                expect.objectContaining({ type: 'click', shiftKey: true }),
                side,
                line,
            );
        }
    },
);

test.each([
    ['split', Split, CursorSplitChanged],
    ['unified', Unified, CursorUnifiedDeleted],
])(
    "the cursor's row is tinted and its code neither moves nor stops being selectable, %s",
    async (_layout, Plain, Cursor) => {
        await Plain.run();
        const before = readCodeStarts();
        await Cursor.run();
        const after = readCodeStarts();
        const row = getCursorRow();

        expect(after).toEqual(before);
        for (const code of row.querySelectorAll('code')) {
            expect(getComputedStyle(code).userSelect).not.toBe('none');
        }
        const drawn = (line: Element) => line.querySelector('[class*="diffRowSplit"], [class*="diffRowUnified"]')!;
        const other = [...document.querySelectorAll('[data-cursor-key]')].find(
            line => line !== row && line.querySelector('code') !== null,
        )!;
        expect(getComputedStyle(drawn(row)).backgroundColor).not.toBe(getComputedStyle(drawn(other)).backgroundColor);
        expect(document.querySelectorAll('[data-cursor="true"]')).toHaveLength(1);
    },
);

test('every row names the cursor stop it is part of: a line its own, a row of a file on its way its header', async () => {
    await CursorSplit.run();
    const keys = [...document.querySelectorAll('[data-cursor-key]')].map(row => row.getAttribute('data-cursor-key'));
    expect(keys.length).toBeGreaterThan(10);
    expect(new Set(keys).size).toBe(keys.length);
    // A file's end is passed over.
    expect(document.querySelector('[class*="reviewDiffRow_end"]')!.parentElement!.hasAttribute('data-cursor-key')).toBe(
        false,
    );

    await PatchPlaceholderSplit.run();
    const header = document.querySelector('[data-cursor-key]')!.getAttribute('data-cursor-key');
    const placeholders = document.querySelectorAll('[class*="reviewDiffRow_block"]');
    expect(placeholders.length).toBeGreaterThan(20);
    for (const placeholder of placeholders) {
        expect(placeholder.parentElement!.getAttribute('data-cursor-key')).toBe(header);
    }
});

test("at the diff's widest a header's threads and size follow its path 8px after it, Viewed stays at the edge, and a gap's count follows its declaration", async () => {
    await Wide.run();
    const frame = page.getByTestId('frame').element().getBoundingClientRect();

    const heading = page.getByRole('heading', { level: 3 }).element();
    const path = heading.getBoundingClientRect();
    const header = heading.parentElement?.getBoundingClientRect();
    if (!header) {
        throw new Error('The path has no header.');
    }

    const threads = page.getByText('1 open').element().getBoundingClientRect();
    expect(threads.left - path.right).toBeCloseTo(8, 0);
    expect(threads.right).toBeLessThan(frame.right - 300);
    const viewed = page
        .getByRole('button', { name: /Viewed/u })
        .element()
        .getBoundingClientRect();
    expect(viewed.right).toBeGreaterThan(header.right - 20);

    const enclosing = page.getByText('export class Outbox {').first().element().getBoundingClientRect();
    const count = page.getByText('33 lines').element().getBoundingClientRect();
    expect(count.left - enclosing.right).toBeCloseTo(8, 0);
    expect(count.right).toBeLessThan(frame.right - 300);
});

function getCursorRow() {
    const row = document.querySelector('[data-cursor="true"]');
    expect(row).not.toBeNull();
    return row!;
}

/** The comment buttons, told from the numbers of the same name by the key they name. */
function getCommentButtons(row: Element) {
    return [...row.querySelectorAll('button[aria-keyshortcuts]')];
}

/** Where the code of every line starts, the first line's halves apart. */
function readCodeStarts() {
    return [...document.querySelectorAll('code')].map(code => code.getBoundingClientRect().left);
}

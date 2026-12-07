import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import {
    CONVENTION_STACK,
    GLYPHS_STACK,
    SAMPLE_STACKS,
    sampleStack,
    sampleStackDescription,
    SYNC_ENGINE_STACK,
} from '@/testing/sampleStacks.js';

import StackMap from './StackMap.vue';

const TWO = sampleStackDescription(GLYPHS_STACK);
const TEN = sampleStackDescription(SYNC_ENGINE_STACK);
/** The first landed, the last one open and ready. */
const LAST_OPEN = sampleStack({
    id: 'S_last_open',
    number: 70,
    members: [{ title: 'Split the importer', state: 'MERGED', merged: true }, { title: 'Import in batches' }],
});
/** The copy holds the first two of three, the first landed. */
const PARTLY_READ = sampleStack({
    id: 'S_partly_read',
    number: 80,
    size: 3,
    positions: [1, 2],
    members: [{ title: 'Read the feed', state: 'MERGED', merged: true }, { title: 'Show the feed' }],
});
const REVIEW_ASKED = SAMPLE_STACKS.reviewRequested;

const meta = {
    component: StackMap,
    args: {
        stack: TWO,
        currentId: GLYPHS_STACK[1]?.id ?? '',
        neighbours: { previous: GLYPHS_STACK[0]?.id ?? null, next: null },
        arrangement: 'panel',
        onOpen: fn(),
    },
    // As wide as the place it takes: the panel's 560px, the page's left column.
    render: args => ({
        components: { StackMap },
        setup: () => ({ args }),
        template: `<div :style="{ width: args.arrangement === 'panel' ? '560px' : '320px', height: args.arrangement === 'page' ? '600px' : 'auto', display: 'flex', background: '#151b23' }"><StackMap v-bind="args" style="flex: 1" /></div>`,
    }),
} satisfies Meta<typeof StackMap>;

export default meta;

type Story = StoryObj<typeof meta>;

/** SP30: a stack of two in a panel — two rows with their state in words, `K` on the first, and what stops it. */
export const PanelTwo: Story = {};

/** SP82: a stack of ten in a panel, the sixth open — every row, none folded, `K` and `J` right after their titles. */
export const PanelTen: Story = {
    args: {
        stack: TEN,
        currentId: SYNC_ENGINE_STACK[5]?.id ?? '',
        neighbours: { previous: SYNC_ENGINE_STACK[4]?.id ?? null, next: SYNC_ENGINE_STACK[6]?.id ?? null },
    },
};

/** SP82 in a wide panel: the keys and the states follow the titles, the end of the row left empty. */
export const PanelTenWide: Story = {
    args: PanelTen.args,
    render: args => ({
        components: { StackMap },
        setup: () => ({ args }),
        template: `<div style="width: 1200px; display: flex; background: #151b23"><StackMap v-bind="args" style="flex: 1" /></div>`,
    }),
};

/** SP35: a stack of two in a page's left column, as tall as the page. */
export const PageTwo: Story = { args: { arrangement: 'page' } };

/** SP36: a stack of ten in a page's left column, whole. */
export const PageTen: Story = { args: { ...PanelTen.args, arrangement: 'page' } };

/** Partly merged: the last pull request open and ready — "Ready". */
export const PanelLastOpen: Story = {
    args: {
        stack: sampleStackDescription(LAST_OPEN),
        currentId: LAST_OPEN[1]?.id ?? '',
        neighbours: { previous: LAST_OPEN[0]?.id ?? null, next: null },
    },
};

/** While the copy is incomplete, a merged row keeps its own icon; the pips stay pale (D7). */
export const PagePartlyRead: Story = {
    args: {
        stack: sampleStackDescription(PARTLY_READ),
        currentId: PARTLY_READ[1]?.id ?? '',
        neighbours: null,
        arrangement: 'page',
    },
};

/** Someone else's stack with the viewer's review asked: the map still says what stops it. */
export const PanelReviewRequested: Story = {
    args: {
        stack: sampleStackDescription(REVIEW_ASKED),
        currentId: REVIEW_ASKED[2]?.id ?? '',
        neighbours: { previous: REVIEW_ASKED[1]?.id ?? null, next: REVIEW_ASKED[3]?.id ?? null },
    },
};

/** SP7: the merge of both is on its way — each row reads being merged, none merged, and the line that stacks take longer. */
export const PanelBeingMerged: Story = {
    args: { stack: sampleStackDescription(GLYPHS_STACK.map(pr => ({ ...pr, merging: 'SQUASH' as const }))) },
};

/** D25: an amber dot on the row of a pull request with the viewer's draft review. */
const WITH_DRAFT = sampleStackDescription(
    GLYPHS_STACK.map((pr, index) =>
        index === 1
            ? { ...pr, pendingReview: { id: 'PRR_1', commentCount: 3, createdAt: '2026-11-01T10:00:00Z' } }
            : pr,
    ),
);

export const WithDraft: Story = { args: { stack: WITH_DRAFT } };

/** A stack named by the title convention: each row shows its pull request's own part, the one without a stack part its full title. */
export const PanelConvention: Story = {
    args: {
        stack: sampleStackDescription(CONVENTION_STACK),
        currentId: CONVENTION_STACK[1]!.id,
        neighbours: { previous: CONVENTION_STACK[0]!.id, next: CONVENTION_STACK[2]!.id },
    },
};

import { assertValue } from '@nzyme/utils/assert.js';
import type { Decorator, Meta, StoryObj } from '@storybook/vue3-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { defineComponent, h, shallowRef } from 'vue';

import { getItemReference } from '@/item/itemRoutes.js';
import type { PullRequestItem } from '@/store/ItemTypes.js';
import type { StackDescription } from '@/store/stacks/describeStack.js';
import { samplePullRequest } from '@/testing/sampleItems.js';
import { sampleStack, sampleStackDescription } from '@/testing/sampleStacks.js';

import ReviewHeader from './ReviewHeader.vue';

const REFERENCE = { owner: 'fitloop', name: 'webapp', number: 1202 };

const meta = {
    component: ReviewHeader,
    decorators: [withWidth(1440)],
    args: {
        reference: REFERENCE,
        item: { ...samplePullRequest('PR_1'), title: 'Sync: queue edits made offline' },
        githubUrl: 'https://github.com/fitloop/webapp/pull/1202/files',
        layout: 'split',
        hideWhitespace: false,
        threadsInCollapsed: true,
        fileListHidden: false,
        conversationShown: false,
        position: null,
        stack: null,
        onBack: fn(),
        onPrevious: fn(),
        onNext: fn(),
        onOpenStack: fn(),
    },
} satisfies Meta<typeof ReviewHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Split with whitespace shown: the button says just the layout. The state reaches a screen reader as its name. */
export const Split: Story = {
    play: async ({ canvas }) => {
        await expect(canvas.getByRole('img', { name: 'Open pull request' })).toBeVisible();
    },
};

/** CR4: "Split · whitespace hidden". */
export const WhitespaceHidden: Story = { args: { hideWhitespace: true } };

/** CR5: unified. */
export const Unified: Story = { args: { layout: 'unified', hideWhitespace: true } };

/** The view options open: layout, hide whitespace and that they are kept for every pull request. */
export const ViewOptionsOpen: Story = {
    play: async ({ canvas, canvasElement }) => {
        await userEvent.click(canvas.getByRole('button', { name: 'Split' }));
        const panel = await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'View options' });
        await expect(within(panel).getByRole('switch', { name: 'Hide whitespace changes' })).toBeVisible();
        await expect(within(panel).getByRole('switch', { name: 'File list' })).toBeChecked();
        await expect(within(panel).getByRole('switch', { name: 'Conversation' })).not.toBeChecked();
    },
};

/** CR5: both columns on, each toggle a filled square. */
export const ColumnsOn: Story = { args: { conversationShown: true } };

/** Opened at an address, before the pull request's row is known: it says no state it doesn't know. */
export const NotKnownYet: Story = {
    args: { item: null },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole('img', { name: 'Pull request' })).toBeVisible();
    },
};

/** A draft pull request. */
export const Draft: Story = {
    args: { item: { ...samplePullRequest('PR_1'), title: 'Sync: queue edits made offline', isDraft: true } },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole('img', { name: 'Draft pull request' })).toBeVisible();
    },
};

/** A pull request closed without merging. */
export const Closed: Story = {
    args: { item: { ...samplePullRequest('PR_1'), title: 'Sync: queue edits made offline', state: 'CLOSED' } },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole('img', { name: 'Closed pull request' })).toBeVisible();
    },
};

/** A merged pull request. */
export const Merged: Story = {
    args: { item: { ...samplePullRequest('PR_1'), title: 'Sync: queue edits made offline', merged: true } },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole('img', { name: 'Merged pull request' })).toBeVisible();
    },
};

/** CR162: outside a stack, one line of the repository over the pull request; opened from a list, "3 / 12". */
export const OutsideAStack: Story = {
    args: { position: { index: 3, count: 12 } },
    play: async ({ canvas }) => {
        await expect(canvas.getByText('3 / 12')).toBeVisible();
        await expect(canvas.queryByRole('list', { name: 'Places in the stack' })).toBeNull();
    },
};

/** CR25: opened from a list: `K`, `J` and how far along, a click stepping as the key does. */
export const InAList: Story = {
    args: { position: { index: 2, count: 4 } },
    play: async ({ args, canvas }) => {
        await expect(canvas.getByText('2 / 4')).toBeVisible();
        await userEvent.click(canvas.getByRole('button', { name: 'Next pull request' }));
        await expect(args.onNext).toHaveBeenCalledOnce();
        await userEvent.click(canvas.getByRole('button', { name: 'Previous pull request' }));
        await expect(args.onPrevious).toHaveBeenCalledOnce();
    },
};

/** At the top of the list: `K` has nowhere to go. */
export const FirstInAList: Story = {
    args: { position: { index: 1, count: 4 } },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole('button', { name: 'Previous pull request' })).toBeDisabled();
        await expect(canvas.getByRole('button', { name: 'Next pull request' })).toBeEnabled();
    },
};

/** At the end of the list: `J` has nowhere to go. */
export const LastInAList: Story = {
    args: { position: { index: 4, count: 4 } },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole('button', { name: 'Previous pull request' })).toBeEnabled();
        await expect(canvas.getByRole('button', { name: 'Next pull request' })).toBeDisabled();
    },
};

const DEV_516 = '[DEV-516] Remove patient-linkable identifiers from production Sentry [Drata compliance]';
const RUNNING = {
    mergeStateStatus: 'BLOCKED',
    checks: { state: 'PENDING', passing: 4, failing: 0, pending: 3 },
} as const;
const FAILING = {
    mergeStateStatus: 'BLOCKED',
    checks: { state: 'FAILURE', passing: 11, failing: 1, pending: 0 },
} as const;
const WAITING = { reviewDecision: 'REVIEW_REQUIRED', mergeStateStatus: 'BLOCKED' } as const;
const DRAFT_REVIEW = { id: 'PRR_1', commentCount: 3, createdAt: '2026-11-01T10:00:00Z' };

/** CR188's stack of six: 1 merged, 2 ready, 3 running, 4 a draft with the viewer's draft review, 5 failing, 6 waiting. */
const SIX = sampleStack({
    id: 'S_dev_516',
    number: 699,
    members: [
        { title: `${DEV_516} — Flat log payloads and log lint rules`, state: 'MERGED', merged: true },
        { title: `${DEV_516} — Telemetry id engine and its docs` },
        { title: `${DEV_516} — telemetry_id column and insert helpers`, ...RUNNING },
        { title: `${DEV_516} — Scrub ids from breadcrumbs`, isDraft: true, pendingReview: DRAFT_REVIEW },
        { title: `${DEV_516} — Rotate ids in the workers`, ...FAILING },
        { title: `${DEV_516} — Drop the old identifiers`, ...WAITING },
    ],
});

const DEV_540 = '[DEV-540] Rotate telemetry ids across the API, the workers and the docs';

/** CR192's stack of ten, on the fifth: 2 a draft with the viewer's review, 7 running, 9 failing. */
const TEN = sampleStack({
    id: 'S_dev_540',
    number: 811,
    members: [
        { title: `${DEV_540} — Telemetry id type`, state: 'MERGED', merged: true },
        { title: `${DEV_540} — Id column`, isDraft: true, pendingReview: DRAFT_REVIEW },
        { title: `${DEV_540} — Insert helpers` },
        { title: `${DEV_540} — Read helpers` },
        { title: `${DEV_540} — Telemetry id engine, its docs and the rotation of the ids across the API gateway` },
        { title: `${DEV_540} — Rotation job` },
        { title: `${DEV_540} — Worker rotation`, ...RUNNING },
        { title: `${DEV_540} — Gateway rotation`, ...WAITING },
        { title: `${DEV_540} — Docs`, ...FAILING },
        { title: `${DEV_540} — Cleanup`, ...WAITING },
    ],
});

/**
 * CR188: in a stack of six, on its second. Line 1 the repository and the stack's name, a button to the Stack tab; line 2
 * the pull request's own part of the title, then its place: the squares in their states' colours, the open one at full
 * strength, ⌘J. Opened from a list, `K` and `J` stay, without "2 / 6": the squares say it.
 */
export const InAStack: Story = {
    args: {
        reference: referenceOf(SIX[1]),
        item: SIX[1],
        stack: sampleStackDescription(SIX),
        position: { index: 2, count: 6 },
    },
    play: async ({ args, canvas }) => {
        await expect(canvas.getByRole('heading', { level: 1, name: 'Telemetry id engine and its docs' })).toBeVisible();
        await expect(canvas.getAllByText(DEV_516)).toHaveLength(1);
        await expect(canvas.queryByText('2 / 6')).toBeNull();
        await expect(canvas.getByRole('button', { name: 'Next pull request' })).toBeEnabled();
        await userEvent.click(canvas.getByRole('button', { name: DEV_516 }));
        await expect(args.onOpenStack).toHaveBeenCalledOnce();
        // Its name glues the short words with no-break spaces.
        await userEvent.click(canvas.getByRole('button', { name: /^Go\sto\sa\spull request of\sthe stack$/u }));
        await expect(args.onOpenStack).toHaveBeenCalledTimes(2);
    },
};

/** CR195: the open one failing, next to another failing; each at its state's full strength. */
export const CurrentFailing: Story = {
    args: { reference: referenceOf(SIX[4]), item: SIX[4], stack: sampleStackDescription(SIX) },
};

/** CR195: the open one a draft, with the viewer's draft review: neutral at full strength, the amber dot. */
export const CurrentDraft: Story = {
    args: { reference: referenceOf(SIX[3]), item: SIX[3], stack: sampleStackDescription(SIX) },
};

/** CR195: the open one running its checks. */
export const CurrentRunning: Story = {
    args: { reference: referenceOf(SIX[2]), item: SIX[2], stack: sampleStackDescription(SIX) },
};

/**
 * CR192: a stack of ten on its fifth, opened from a list, the whole stack shown. A spec narrows its frame
 * (`tid="header-frame"`) through every window down to the fifth alone and the title cut.
 */
export const TenWide: Story = {
    args: {
        reference: referenceOf(TEN[4]),
        item: TEN[4],
        stack: sampleStackDescription(TEN),
        position: { index: 5, count: 10 },
        hideWhitespace: true,
    },
};

/** CR193: narrower, a window of three around the fifth, a chevron at each edge, the right one red (#9 fails). */
export const TenWindowOfThree: Story = { ...TenWide, decorators: [withWidth(1240)] };

/** CR194: narrower still, the fifth alone between its chevrons, and only then the title cut. */
export const TenAlone: Story = { ...TenWide, decorators: [withWidth(760)] };

/**
 * A pull request whose stack the copy learns of only after it opened (`tid="load-stack"` loads it): the header keeps its
 * height, its second line gaining the place.
 */
export const StackArrivesLate: Story = {
    args: { reference: referenceOf(SIX[1]), item: SIX[1], stack: null },
    render: args => ({
        components: { ReviewHeader },
        setup: () => {
            const stack = shallowRef<StackDescription | null>(null);
            return { args, stack, load: () => (stack.value = sampleStackDescription(SIX)) };
        },
        template: `<div><ReviewHeader v-bind="args" :stack="stack" /><button type="button" tid="load-stack" @click="load">Load the stack</button></div>`,
    }),
};

/** A stack the copy holds part of: the places it doesn't hold are hollow squares going nowhere. */
export const PartlyHeld: Story = {
    args: (() => {
        const members = sampleStack({
            id: 'S_partly',
            number: 40,
            size: 4,
            positions: [1, 3],
            members: [
                { title: 'Offline queue — Store edits locally' },
                { title: 'Offline queue — Show the sync state' },
            ],
        });
        return { reference: referenceOf(members[1]), item: members[1], stack: sampleStackDescription(members) };
    })(),
};

/** The address of a sample pull request's review. */
function referenceOf(pullRequest: PullRequestItem | undefined) {
    return getItemReference(assertValue(pullRequest));
}

/** The story inside a frame of that width (`tid="header-frame"`), which a spec narrows. */
function withWidth(width: number): Decorator {
    return story => {
        const Story = story();
        return defineComponent({
            setup: () => () => h('div', { tid: 'header-frame', style: { width: `${width}px` } }, h(Story)),
        });
    };
}

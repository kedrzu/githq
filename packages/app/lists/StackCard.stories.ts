import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { expect, fn, within } from 'storybook/test';

import type { PullRequestItem } from '@/store/ItemTypes.js';
import { describeStackShare } from '@/store/stacks/describeStackShare.js';
import { SAMPLE_NOW } from '@/testing/sampleMyWork.js';
import { CONVENTION_STACK, SAMPLE_STACKS, sampleListStack } from '@/testing/sampleStacks.js';

import { ITEM_PROPERTIES } from './ItemProperty.js';
import type { ListStack } from './ListTypes.js';
import StackCard from './StackCard.vue';

/** The first two of SP26's stack of four, alone in a column: both ready, "#1206" blocking further on. */
const SHARE = sampleShare(SAMPLE_STACKS.held, 2);

const meta = {
    component: StackCard,
    args: {
        stack: SHARE,
        properties: ITEM_PROPERTIES,
        now: SAMPLE_NOW,
        onToggle: fn(),
        onOpen: fn(),
    },
    // As wide as a board's column, in a card as the board draws it.
    render: args => ({
        components: { StackCard },
        setup: () => ({ args }),
        template: `<div style="width: 268px; background: #1c2128; border: 1px solid #2f353d; border-radius: 8px">
            <StackCard v-bind="args" />
        </div>`,
    }),
} satisfies Meta<typeof StackCard>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * SP27: a share of a stack on a board — the stack icon, the repository and "2 of 4", the people and the chevron; the
 * name; the share's pips filled, the others hollow, and how it stands.
 */
export const Share: Story = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText(/2 of 4/)).toBeVisible();
        await expect(canvas.getByText('Both ready')).toBeVisible();
        await expect(canvas.getByRole('button', { name: 'Expand the stack' })).toBeVisible();
    },
};

/** The whole stack in one column: its count and the stack's sentence. */
export const WholeStack: Story = { args: { stack: sampleListStack(SAMPLE_STACKS.held) } };

/**
 * SP26's "In review" card: expanded, its pull requests listed inside it, each in its own state, the one selected in it
 * highlighted; a click on one opens it.
 */
export const Expanded: Story = {
    args: { expanded: true, selectedMember: SAMPLE_STACKS.held[1]?.id ?? null },
    play: async ({ args, canvasElement, userEvent }) => {
        const canvas = within(canvasElement);
        const second = canvas.getByRole('button', { name: /#1205/ });
        await expect(second).toHaveAttribute('aria-current', 'true');
        await userEvent.click(canvas.getByRole('button', { name: /#1204/ }));
        await expect(args.onOpen).toHaveBeenCalledWith(SAMPLE_STACKS.held[0]?.id);
    },
};

/** A stack titled "Stack — Part": the card is named by the stack, each pull request inside shows its own part. */
export const ConventionTitles: Story = {
    args: { stack: sampleListStack(CONVENTION_STACK), expanded: true },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('Offline queue')).toBeVisible();
        await expect(canvas.getByText('Store edits locally')).toBeVisible();
        // No part of its own: the full title.
        await expect(canvas.getByText('Fix a typo in the queue docs')).toBeVisible();
        await expect(canvas.queryByText('Offline queue — Store edits locally')).toBeNull();
    },
};

/** All its pull requests are among the items edited together (`x`, D20). */
export const Checked: Story = { args: { checked: true } };

/** In a repository's board: the repository is the list's, so the card leaves it out. */
export const InItsRepository: Story = { args: { repository: 'fitloop/webapp' } };

/** The entry a board's column folds of the first `count` pull requests of a stack: a share of its open ones (D16). */
function sampleShare(members: readonly PullRequestItem[], count: number): ListStack {
    const whole = sampleListStack(members);
    const pullRequests = members.slice(0, count);
    return { ...whole, pullRequests, share: describeStackShare(whole.description, pullRequests) };
}

/** The stack's summed size sits beside its state; "Size" off in Display hides it. */
export const Size: Story = {
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByText(/^\+\d/)).toBeVisible();
    },
};

export const SizeOff: Story = {
    args: { properties: ITEM_PROPERTIES.filter(property => property !== 'size') },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).queryByText(/^\+\d/)).toBeNull();
    },
};

/** The viewer's draft review on one of its pull requests: collapsed, the card says so itself, as the row does (code review D28). */
export const DraftReview: Story = {
    args: {
        stack: sampleShare(
            SAMPLE_STACKS.held.map((pr, index) =>
                index === 1
                    ? { ...pr, pendingReview: { id: 'PRR_1', commentCount: 3, createdAt: '2026-11-01T10:00:00Z' } }
                    : pr,
            ),
            2,
        ),
    },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByText('Your draft review · 3 comments unsent')).toBeVisible();
    },
};

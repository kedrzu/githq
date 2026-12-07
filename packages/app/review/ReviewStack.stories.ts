import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { expect, within } from 'storybook/test';

import { CONVENTION_STACK, GLYPHS_STACK, sampleStackDescription, SYNC_ENGINE_STACK } from '@/testing/sampleStacks.js';

import ReviewStack from './ReviewStack.vue';

const meta = {
    component: ReviewStack,
    render: args => ({
        components: { ReviewStack },
        setup: () => ({ args }),
        template: `<div style="width: 300px"><ReviewStack v-bind="args" /></div>`,
    }),
} satisfies Meta<typeof ReviewStack>;

export default meta;

type Story = StoryObj<typeof meta>;

/** CR47: a stack of two, the second open. */
export const OfTwo: Story = {
    args: { stack: sampleStackDescription(GLYPHS_STACK), currentId: GLYPHS_STACK[1]!.id },
};

/** A long stack: every row, merged ones too; they scroll away with the column. */
export const OfTen: Story = {
    args: { stack: sampleStackDescription(SYNC_ENGINE_STACK), currentId: SYNC_ENGINE_STACK[5]!.id },
};

/** CR35: an amber dot on the row of the pull request with the viewer's draft review. */
export const WithDraft: Story = {
    args: {
        stack: sampleStackDescription(
            GLYPHS_STACK.map((pr, index) =>
                index === 1
                    ? { ...pr, pendingReview: { id: 'PRR_1', commentCount: 3, createdAt: '2026-11-01T10:00:00Z' } }
                    : pr,
            ),
        ),
        currentId: GLYPHS_STACK[1]!.id,
    },
};

/** A stack named by the title convention: a row shows its pull request's own part, the one without a stack part its full title. */
export const Convention: Story = {
    args: { stack: sampleStackDescription(CONVENTION_STACK), currentId: CONVENTION_STACK[1]!.id },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('Store edits locally')).toBeVisible();
        await expect(canvas.getByText('Fix a typo in the queue docs')).toBeVisible();
        await expect(canvas.queryByText(/Offline queue —/u)).toBeNull();
    },
};

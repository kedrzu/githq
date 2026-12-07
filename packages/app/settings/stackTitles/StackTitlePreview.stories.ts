import type { Meta, StoryObj } from '@storybook/vue3-vite';

import { DEFAULT_STACK_TITLE_CONVENTION } from '@/store/stacks/StackTitleConvention.js';
import { withPhoneLayout } from '@/testing/withPhoneLayout.js';

import StackTitlePreview from './StackTitlePreview.vue';

const meta = {
    component: StackTitlePreview,
    args: { convention: DEFAULT_STACK_TITLE_CONVENTION },
    decorators: [
        withPhoneLayout(false),
        () => ({ template: '<div style="max-width: 900px; padding: 24px"><story /></div>' }),
    ],
} satisfies Meta<typeof StackTitlePreview>;

export default meta;

type Story = StoryObj<typeof meta>;

/** `Stack titles / Preview`: the Offline queue example, named by the part its titles share. */
export const Default: Story = {};

/** `· off`: full titles, the stack named by the first. */
export const Off: Story = { args: { convention: { enabled: false, separators: ['—', '–'] } } };

/** `· phone` (MB278): the phone's own rows, at 390 px. */
export const Phone: Story = {
    args: { phone: true },
    decorators: [withPhoneLayout(true), () => ({ template: '<div style="width: 390px"><story /></div>' })],
};

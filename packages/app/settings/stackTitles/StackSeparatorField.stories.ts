import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn, userEvent } from 'storybook/test';

import StackSeparatorField from './StackSeparatorField.vue';

const meta = {
    component: StackSeparatorField,
    args: {
        existing: ['—', '–'],
        onAdd: fn(),
        onCancel: fn(),
    },
    decorators: [() => ({ template: '<div style="max-width: 900px; padding: 24px"><story /></div>' })],
} satisfies Meta<typeof StackSeparatorField>;

export default meta;

type Story = StoryObj<typeof meta>;

/** `Stack titles / Add field`: focused, its keys and the hint under it. */
export const Empty: Story = {};

/** A hyphen with spaces typed: each space shown as `·`. */
export const Typed: Story = {
    play: async () => {
        await userEvent.keyboard(' - ');
    },
};

/** `Stack titles / Add field · error` (T36): spaces alone, refused in red with the reason in place of the hint. */
export const Refused: Story = {
    play: async () => {
        await userEvent.keyboard('   {Enter}');
    },
};

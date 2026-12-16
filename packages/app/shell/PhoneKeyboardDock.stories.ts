import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';
import { h } from 'vue';

import PhoneKeyboardDock from './PhoneKeyboardDock.vue';

const meta = {
    component: PhoneKeyboardDock,
    args: { onClose: fn(), 'onUpdate:cover': fn() },
    // What an item's composer docks: one block, here a field and its line of buttons' height.
    render: args => ({
        setup: () => () =>
            h(PhoneKeyboardDock, args, {
                default: () =>
                    h('textarea', { 'aria-label': 'Comment', rows: 2, style: { margin: '12px', fontSize: '16px' } }),
            }),
    }),
} satisfies Meta<typeof PhoneKeyboardDock>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Docked on a phone's screen, the keyboard down: clear of the home indicator. */
export const Docked: Story = {};

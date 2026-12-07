import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import StackSeparators from './StackSeparators.vue';

const meta = {
    component: StackSeparators,
    args: {
        modelValue: ['—', '–'],
        'onUpdate:modelValue': fn(),
    },
    decorators: [() => ({ template: '<div style="max-width: 900px; padding: 24px"><story /></div>' })],
} satisfies Meta<typeof StackSeparators>;

export default meta;

type Story = StoryObj<typeof meta>;

/** `Stack titles / Separators`: the defaults, each with its name; no Restore. */
export const Defaults: Story = {};

/** T33: a colon and a hyphen with spaces, shown as `·-·`, and one with no name; Restore — and – shows. */
export const Custom: Story = { args: { modelValue: [':', ' - ', '»'] } };

/** `Stack titles / Separator · last` (T36): the one left, its × dimmed. */
export const LastOne: Story = { args: { modelValue: ['—'] } };

/** MB278: rows at a phone's 390 px, each with its red minus; Add a separator and Restore as rows. */
export const Phone: Story = {
    args: { phone: true, modelValue: [':', ' - '] },
    decorators: [() => ({ template: '<div style="width: 390px"><story /></div>' })],
};

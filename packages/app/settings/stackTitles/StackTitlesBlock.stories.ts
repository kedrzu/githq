import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn, userEvent, within } from 'storybook/test';
import { ref } from 'vue';

import { DEFAULT_STACK_TITLE_CONVENTION } from '@/store/stacks/StackTitleConvention.js';
import { withPhoneLayout } from '@/testing/withPhoneLayout.js';

import StackTitlesBlock from './StackTitlesBlock.vue';

const meta = {
    component: StackTitlesBlock,
    args: {
        modelValue: DEFAULT_STACK_TITLE_CONVENTION,
        'onUpdate:modelValue': fn(),
    },
    decorators: [withPhoneLayout(false)],
    // The convention kept as it is edited, as Settings keeps it; as wide as Settings' column, or a phone's 390 px.
    render: args => ({
        components: { StackTitlesBlock },
        setup() {
            const convention = ref(args.modelValue);
            function update(value: typeof args.modelValue) {
                convention.value = value;
                args['onUpdate:modelValue']?.(value);
            }

            return { args, convention, update };
        },
        template: `<div :style="args.phone ? 'width: 390px' : 'max-width: 900px; padding: 28px 20px'">
            <StackTitlesBlock :phone="args.phone" :model-value="convention" @update:model-value="update" />
        </div>`,
    }),
} satisfies Meta<typeof StackTitlesBlock>;

export default meta;

type Story = StoryObj<typeof meta>;

/** T32: on, the defaults — and – , the preview's Offline queue named by the part its titles share. */
export const Default: Story = {};

/** T33: `:` and `·-·`; the titles use the colon, so the stack is named Billing. Restore — and – shows. */
export const CustomSeparators: Story = {
    args: { modelValue: { enabled: true, separators: [':', ' - '] } },
    play: async ({ canvasElement }) => {
        await retype(canvasElement, 'Pull request 1', 'Billing: Retry failed charges');
        await retype(canvasElement, 'Pull request 2', 'Billing: Email the receipt');
    },
};

/** T34: the second title holds no separator: its row shows it whole, the stack keeps the first one's name. */
export const NoSplit: Story = {
    play: async ({ canvasElement }) => {
        await retype(canvasElement, 'Pull request 2', 'Retry on reconnect');
    },
};

/** T35: off; only the separators are dimmed, the preview shows full titles, the stack named by the first. */
export const Off: Story = { args: { modelValue: { enabled: false, separators: ['—', '–'] } } };

/** T36: the one separator left can't be removed, and a separator of spaces alone is refused, the field saying why. */
export const RejectedAdd: Story = {
    args: { modelValue: { enabled: true, separators: ['—'] } },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'Add separator' }));
        await userEvent.keyboard('   {Enter}');
    },
};

/** MB278: one column at an iPhone's 390 px; the switch row, the preview under it, the separators as rows. */
export const Phone: Story = {
    args: { phone: true },
    decorators: [withPhoneLayout(true)],
};

async function retype(canvasElement: HTMLElement, label: string, title: string) {
    const field = within(canvasElement).getByRole('textbox', { name: label });
    await userEvent.clear(field);
    await userEvent.type(field, title);
}

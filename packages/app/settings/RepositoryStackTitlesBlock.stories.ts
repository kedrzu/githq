import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';
import { ref } from 'vue';

import type { StackTitleConvention } from '@/store/stacks/StackTitleConvention.js';
import { DEFAULT_STACK_TITLE_CONVENTION } from '@/store/stacks/StackTitleConvention.js';
import { withPhoneLayout } from '@/testing/withPhoneLayout.js';

import RepositoryStackTitlesBlock from './RepositoryStackTitlesBlock.vue';

/** acme-corp/billing's team writes "Billing: Retry failed charges": the colon beside the defaults. */
const BILLING: StackTitleConvention = { enabled: true, separators: [':', '—', '–'] };

const meta = {
    component: RepositoryStackTitlesBlock,
    args: {
        nameWithOwner: 'acme-corp/billing',
        own: undefined,
        global: DEFAULT_STACK_TITLE_CONVENTION,
        onChange: fn(),
    },
    decorators: [withPhoneLayout(false)],
    // Its own kept as it changes, as the repository's settings keep it; as wide as Settings' column, or a phone's.
    render: args => ({
        components: { RepositoryStackTitlesBlock },
        setup() {
            const own = ref(args.own);
            function change(value: StackTitleConvention | undefined) {
                own.value = value;
                args.onChange?.(value);
            }

            return { args, own, change };
        },
        template: `<div :style="args.phone ? 'width: 390px' : 'max-width: 1100px; padding: 0 32px'">
            <RepositoryStackTitlesBlock
                :name-with-owner="args.nameWithOwner"
                :own="own"
                :global="args.global"
                :phone="args.phone"
                @change="change"
            />
        </div>`,
    }),
} satisfies Meta<typeof RepositoryStackTitlesBlock>;

export default meta;

type Story = StoryObj<typeof meta>;

/** T37: following Settings, whose defaults name stacks before — or –. */
export const SameAsSettings: Story = {};

/** T37 with the switch in Settings off: titles aren't split. */
export const SettingsOff: Story = { args: { global: { enabled: false, separators: ['—', '–'] } } };

/** T38: its own, the colon added: the switch, the separators and the preview, for acme-corp/billing only. */
export const Own: Story = { args: { own: BILLING } };

/** MB279: on a phone, the two choices as rows, Same as in Settings chosen. */
export const Phone: Story = {
    args: { phone: true, nameWithOwner: 'fitloop/webapp' },
    decorators: [withPhoneLayout(true)],
};

/** MB279 with its own: the same switch, preview and separators as MB278 below the choices. */
export const PhoneOwn: Story = {
    args: { phone: true, nameWithOwner: 'fitloop/webapp', own: BILLING },
    decorators: [withPhoneLayout(true)],
};

import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { FileText, Layers, Search } from 'lucide-vue-next';

import CommandTabs from './CommandTabs.vue';
import type { CommandMenuTab } from './CommandTabs.vue';

/** A review's tabs: All, its files and its stack. */
const REVIEW_TABS: readonly CommandMenuTab[] = [
    { id: null, title: 'All', icon: Search, keys: 'Mod+K' },
    { id: 'review.goToFile', title: 'Files', icon: FileText, keys: 'Mod+P' },
    { id: 'review.goToStackPullRequest', title: 'Stack', icon: Layers, keys: 'Mod+J' },
];

const meta = {
    component: CommandTabs,
    args: { tabs: REVIEW_TABS, selected: null },
    decorators: [
        () => ({
            // The line under the row is the menu's (`FilterList`), which the selected tab's bar lies on.
            template: '<div style="border-bottom: 1px solid #2f353d"><story /></div>',
        }),
    ],
} satisfies Meta<typeof CommandTabs>;

export default meta;

type Story = StoryObj<typeof meta>;

/** At the menu's top: All selected. */
export const AllSelected: Story = {};

/** On the Stack tab. */
export const StackSelected: Story = { args: { selected: 'review.goToStackPullRequest' } };

/** On a phone: a finger's height, no key chips. */
export const Phone: Story = {
    args: { tabs: REVIEW_TABS.filter(tab => tab.id !== 'review.goToFile'), selected: null, phone: true },
};

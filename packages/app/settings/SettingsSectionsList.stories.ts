import type { Meta, StoryObj } from '@storybook/vue3-vite';

import { DEFAULT_STACK_TITLE_CONVENTION } from '@/store/stacks/StackTitleConvention.js';

import SettingsSectionsList from './SettingsSectionsList.vue';

const meta = {
    component: SettingsSectionsList,
    args: {
        trackedRepositories: 15,
        trackedProjects: 3,
        animations: true,
        reviewCommentChoice: 'single',
        stackTitles: DEFAULT_STACK_TITLE_CONVENTION,
        usageStatistics: true,
        saving: 'on',
        login: 'mlaine',
    },
    // A phone's screen.
    render: args => ({
        components: { SettingsSectionsList },
        setup: () => ({ args }),
        template: '<div style="width: 390px"><SettingsSectionsList v-bind="args" /></div>',
    }),
} satisfies Meta<typeof SettingsSectionsList>;

export default meta;

type Story = StoryObj<typeof meta>;

/** MB146: the sections grouped, each saying its state. */
export const Sections: Story = {};

/** Animations, statistics, stack titles and saving off, comments into a draft review. */
export const Off: Story = {
    args: {
        animations: false,
        usageStatistics: false,
        saving: 'off',
        reviewCommentChoice: 'draft',
        stackTitles: { enabled: false, separators: ['—', '–'] },
    },
};

/** Stacks named by custom separators: each space shown as `·`. */
export const CustomSeparators: Story = { args: { stackTitles: { enabled: true, separators: [':', ' - '] } } };

/** Syncing the settings stopped: its row says so in amber. */
export const SavingStopped: Story = { args: { saving: 'stopped' } };

/** Nothing tracked yet, who is signed in not known. */
export const NothingTracked: Story = { args: { trackedRepositories: 0, trackedProjects: 0, login: null } };

/** IP9: in the phone app, This app after them, with Updates valued with the version from TestFlight. */
export const InTheApp: Story = { args: { appVersion: '0.3.0 (214)' } };

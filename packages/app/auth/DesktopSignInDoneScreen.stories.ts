import type { Meta, StoryObj } from '@storybook/vue3-vite';

import DesktopSignInDoneScreen from './DesktopSignInDoneScreen.vue';

const meta = {
    component: DesktopSignInDoneScreen,
    args: { result: 'received' },
    decorators: [() => ({ template: '<div style="width: 1440px; height: 720px"><story /></div>' })],
} satisfies Meta<typeof DesktopSignInDoneScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

/** G36: GitHub came back with a code; the app takes it from here. */
export const Received: Story = {};

/** G37: the user cancelled on GitHub. */
export const Denied: Story = { args: { result: 'denied' } };

/** G38: anything else — the app says what went wrong. */
export const Failed: Story = { args: { result: 'failed' } };

/** At a phone's width the column narrows to the page (`max-width: 100%`). */
export const Phone: Story = {
    decorators: [() => ({ template: '<div style="width: 390px; height: 720px"><story /></div>' })],
};

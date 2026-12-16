import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';
import { defineComponent, h } from 'vue';

import PhoneCommandLine from './PhoneCommandLine.vue';

const meta = {
    component: PhoneCommandLine,
    args: { variant: 'list', onMenu: fn(), onComment: fn() },
    // Floating over the bottom of a phone's screen, as in the app.
    decorators: [
        story => {
            const Story = story();
            return defineComponent({
                setup: () => () => h('div', { style: { width: '366px', padding: '12px' } }, [h(Story)]),
            });
        },
    ],
} satisfies Meta<typeof PhoneCommandLine>;

export default meta;

type Story = StoryObj<typeof meta>;

/** On a list (mobile MB32, D55): ⌘ and "Do or find…", the part shown not named. */
export const List: Story = {};

/** On a list selecting several items (mobile D28, MB117): a chip counts them. */
export const ListSelecting: Story = { args: { selected: 3 } };

/** On an item's page (mobile MB33): the comment box's pill and the round ⌘. */
export const Item: Story = { args: { variant: 'item' } };

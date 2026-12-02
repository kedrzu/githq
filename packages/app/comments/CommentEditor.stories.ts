import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';
import { ref } from 'vue';

import { D1_ISSUE, D1_ISSUE_DETAIL } from '@/testing/sampleItemDetails.js';
import { transferFiles } from '@/testing/transferFiles.js';
import { withHeldUploads } from '@/testing/withHeldUploads.js';

import CommentEditor from './CommentEditor.vue';

const COMMENT = D1_ISSUE_DETAIL.comments.nodes[0]!;

const meta = {
    component: CommentEditor,
    args: {
        author: COMMENT.author,
        repository: D1_ISSUE.repository.nameWithOwner,
        itemNumber: D1_ISSUE.number,
        text: 'Fixed in #1205.\n\nThe series start is converted when it is created.',
        onSave: fn(),
        onCancel: fn(),
    },
    // In a thread at its reading width; what is typed kept as the thread keeps its editors.
    render: ({ text, ...args }) => ({
        components: { CommentEditor },
        setup: () => ({ args, typed: ref(text) }),
        template: `<div style="width: 760px; padding: 20px; background: #11161c"><CommentEditor v-bind="args" v-model:text="typed" /></div>`,
    }),
} satisfies Meta<typeof CommentEditor>;

export default meta;

type Story = StoryObj<typeof meta>;

/** `Activity / Comment · editing` (F15): Cancel and Update comment. */
export const Editing: Story = {};

/** `F41` in a comment edited in place: a screenshot pasted, still uploading — Update comment waits for it. */
export const Uploading: Story = {
    decorators: [withHeldUploads()],
    play: async ({ canvas }) => {
        transferFiles({
            target: canvas.getByRole('textbox', { name: 'Edit comment' }),
            kind: 'paste',
            files: [new File(['png'], 'screenshot.png', { type: 'image/png' })],
        });
        await canvas.findByRole('button', { name: /^Uploading 1\sfile…$/u });
    },
};

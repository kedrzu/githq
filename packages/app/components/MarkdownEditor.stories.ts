import type { ReferenceSearchQuery } from '@githq/github/generated.gen.js';
import { LanguageContext } from '@nzyme/i18n/LanguageContext.js';
import type { Fetch } from '@nzyme/types/Fetch.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { provideContainer } from '@nzyme/vue-ioc/provideContainer.js';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { FileDiff, GitPullRequestClosed } from 'lucide-vue-next';
import { userEvent, within } from 'storybook/test';
import { ref } from 'vue';

import { AttachmentUploadError } from '@/attachments/AttachmentUploadError.js';
import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import { RepositoryStore } from '@/repos/RepositoryStore.js';
import { Browser } from '@/services/Browser.js';
import { UploadAttachmentCommand } from '@/services/UploadAttachmentCommand.js';
import type { UploadAttachmentCommandShape } from '@/services/UploadAttachmentCommand.js';
import { PhoneLayout } from '@/shell/PhoneLayout.js';
import { createFixedPhoneLayout } from '@/testing/createFixedPhoneLayout.js';
import { createFixedRepositoryStore } from '@/testing/createFixedRepositoryStore.js';
import { createSignedInBrowser } from '@/testing/createSignedInBrowser.js';
import { sampleUser } from '@/testing/sampleMyWork.js';
import { setIndexedDbPersistence } from '@/testing/setIndexedDbPersistence.js';
import { transferFiles } from '@/testing/transferFiles.js';

import Button from './Button.vue';
import MarkdownEditor from './MarkdownEditor.vue';

/** What the user typed in `Activity / Composer · writing`. */
const TYPED = [
    'Thanks both. The cross-repository case is fixed in 3f2a9b1 and the e2e is green again.',
    '',
    '@sofiab could you take another look?',
    '',
    'The migration is the only part that changed since your review.',
].join('\n');

/** GitHub's rendering of {@link TYPED}. */
const RENDERED = [
    '<p dir="auto">Thanks both. The cross-repository case is fixed in <a href="https://github.com/mlaine/tasklet/commit/3f2a9b1"><tt>3f2a9b1</tt></a> and the e2e is green again.</p>',
    '<p dir="auto"><a class="user-mention notranslate" href="https://github.com/sofiab">@sofiab</a> could you take another look?</p>',
    '<p dir="auto">The migration is the only part that changed since your review.</p>',
].join('\n');

/** The people of `Activity / Mention menu`, as a thread's. */
const PEOPLE = [
    { ...sampleUser('sofiab', '#7fb3d5'), name: 'Sofia Berg' },
    { ...sampleUser('sren-dev', '#e8a87c'), name: 'Søren Holm' },
    { ...sampleUser('sophie-k', '#b39ddb'), name: 'Sophie Klein' },
    { ...sampleUser('mlaine', '#81c995'), name: 'Mikko Laine' },
];

/** What GitHub's search finds in mlaine/tasklet, which the stories' user does not track. */
const FOUND: ReferenceSearchQuery = {
    search: {
        nodes: [
            {
                __typename: 'Issue',
                number: 12,
                title: 'Sub-issue links are lost when the parent is in another repository',
                issueState: 'OPEN',
                stateReason: null,
            },
            {
                __typename: 'PullRequest',
                number: 14,
                title: 'Store project items next to issues',
                pullRequestState: 'OPEN',
                isDraft: false,
                merged: false,
            },
            {
                __typename: 'Issue',
                number: 11,
                title: 'Lists flash empty before the store opens',
                issueState: 'CLOSED',
                stateReason: 'COMPLETED',
            },
            {
                __typename: 'Issue',
                number: 10,
                title: 'Rebuild links on every sync',
                issueState: 'OPEN',
                stateReason: null,
            },
        ],
    },
};

/** GitHub answering `POST /markdown` with {@link RENDERED} and the search for issues with {@link FOUND}, nothing else. */
const RENDERING: Fetch = (input, init) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input);
    if (pathname === '/markdown') {
        return Promise.resolve(new Response(RENDERED, { headers: { 'Content-Type': 'text/html' } }));
    }

    if (pathname === '/graphql' && typeof init?.body === 'string' && init.body.includes('query ReferenceSearch')) {
        return Promise.resolve(Response.json({ data: FOUND }));
    }

    return Promise.resolve(Response.json({ message: 'Server Error' }, { status: 502 }));
};

/** GitHub taking its time over every upload: they run until the editor goes, which cancels them. */
const UPLOADING: UploadAttachmentCommandShape = ({ signal }) =>
    new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(new AttachmentUploadError('aborted')));
    });

const meta = {
    component: MarkdownEditor,
    args: {
        modelValue: '',
        repository: 'mlaine/tasklet',
        label: 'Comment',
        placeholder: 'Leave a comment…',
        people: PEOPLE,
    },
    parameters: { github: RENDERING, width: 680 },
    // A composer's editor, as wide as a page's thread (`parameters.width`), with its buttons; over a GitHub answering
    // `parameters.github`, uploads answered by `parameters.upload` when given, and the user's role in the repository
    // `parameters.permission` when given (else not known, which lets them attach).
    render: ({ modelValue, ...args }, { parameters }) => ({
        components: { Button, MarkdownEditor },
        setup() {
            const container = createContainer();
            container.set(LanguageContext, () => APP_LANGUAGE);
            container.set(Browser, createSignedInBrowser(parameters.github));
            // The story frame is narrower than a phone's width: the computer's menus.
            container.set(PhoneLayout, createFixedPhoneLayout(false));
            setIndexedDbPersistence(container);
            if (parameters.upload) {
                container.set(UploadAttachmentCommand, parameters.upload);
            }
            if (parameters.permission) {
                container.set(RepositoryStore, createFixedRepositoryStore(parameters.permission));
            }
            provideContainer(container);
            const text = ref(modelValue ?? '');
            const width = `${String(parameters.width)}px`;
            return { args, text, width, GitPullRequestClosed };
        },
        template: `
          <div :style="{ width, padding: '20px', background: '#11161c' }">
            <MarkdownEditor v-bind="args" v-model="text">
              <template #footer>
                <Button size="md" :icon="GitPullRequestClosed" kbd="Shift+X">Close pull request</Button>
                <Button size="md" variant="primary" kbd="Mod+Enter" :unavailable="!text.trim()">Comment</Button>
              </template>
            </MarkdownEditor>
          </div>`,
    }),
} satisfies Meta<typeof MarkdownEditor>;

export default meta;

type Story = StoryObj<typeof meta>;

/** `Activity / Editor`: nothing typed yet, Comment dimmed. */
export const Empty: Story = {};

/** `Activity / Composer · writing`: text typed. */
export const Typed: Story = { args: { modelValue: TYPED } };

/** `· asks to discard` (D40): the caller's question and Keep in place of its buttons, Discard beside it. */
export const AsksToDiscard: Story = {
    args: { modelValue: TYPED, asking: true, question: 'Discard what you wrote?', keepLabel: 'Keep writing' },
};

/** `Activity / Editor · preview`: GitHub's rendering of the text, the tools hidden. */
export const Preview: Story = {
    args: { modelValue: TYPED },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('tab', { name: 'Preview' }));
        await canvas.findByRole('link', { name: '@sofiab' });
    },
};

/** The preview GitHub could not render: said quietly, the text kept for the Write tab. */
export const PreviewFailed: Story = {
    args: { modelValue: TYPED },
    parameters: {
        github: (() => Promise.resolve(Response.json({ message: 'Server Error' }, { status: 502 }))) satisfies Fetch,
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('tab', { name: 'Preview' }));
        await canvas.findByText("The preview couldn't be loaded.", { exact: false });
    },
};

/** `Activity / Mention menu` at the caret: `@so` typed, the thread's people found by login and name. */
export const Mentioning: Story = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.type(canvas.getByRole('textbox', { name: 'Comment' }), 'Thanks @so');
        await within(document.body).findByRole('option', { name: /sophie-k/u });
    },
};

/** `Activity / Reference menu` at the caret: `#1` typed, the issues and pull requests GitHub's search found. */
export const Referencing: Story = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.type(canvas.getByRole('textbox', { name: 'Comment' }), 'Fixed in #1');
        await within(document.body).findByRole('option', { name: /#12/u });
    },
};

/**
 * `CR117`, `F44`: a reply in a review's narrow column (about 440 px), with Suggest a change: the lists and @ # folded
 * into ⋯, the attach control to the paperclip.
 */
export const Narrow: Story = {
    args: { modelValue: TYPED, tool: { label: 'Suggest a change', icon: FileDiff, keys: 'Mod+G' } },
    parameters: { width: 490 },
};

/** `CR118`: ⋯ open, pressed, listing the folded tools by name, a separator between their groups. */
export const NarrowMenuOpen: Story = {
    args: Narrow.args,
    parameters: Narrow.parameters,
    play: async ({ canvasElement }) => {
        // Found once the head is measured, before its first frame is drawn.
        await userEvent.click(await within(canvasElement).findByRole('button', { name: 'More formatting' }));
        await within(document.body).findByRole('menuitem', { name: 'Bulleted list' });
    },
};

/** `F39`: the footer's attach control (at rest in every story above), hovered: brighter, on `bg-3`. */
export const Attaching: Story = {
    args: { modelValue: TYPED },
    play: async ({ canvasElement }) => {
        await userEvent.hover(
            within(canvasElement).getByRole('button', { name: /^Paste, drop, or\sclick\sto\sadd files$/u }),
        );
    },
};

/** `F40`: files dragged over the editor: the accent border, the tint and "Drop to attach" under the text. */
export const DraggedOver: Story = {
    args: { modelValue: TYPED },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        transferFiles({
            target: canvas.getByRole('textbox', { name: 'Comment' }),
            kind: 'dragOver',
            files: [new File(['png'], 'screenshot.png', { type: 'image/png' })],
        });
        await canvas.findByText('Drop to attach');
    },
};

/** `F41`: two files pasted, each a placeholder at the caret; the control spins with "Uploading 2 files…". */
export const Uploading: Story = {
    args: { modelValue: `${TYPED}\n\n` },
    parameters: { upload: UPLOADING },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const text = canvas.getByRole<HTMLTextAreaElement>('textbox', { name: 'Comment' });
        text.setSelectionRange(text.value.length, text.value.length);
        transferFiles({
            target: text,
            kind: 'paste',
            files: [
                new File(['png'], 'screenshot.png', { type: 'image/png' }),
                new File(['mp4'], 'demo.mp4', { type: 'video/mp4' }),
            ],
        });
        await canvas.findByRole('button', { name: /^Uploading 2\sfiles…$/u });
    },
};

/** `F42`, one file refused: a PDF dropped, the reason in the control's place, the text as it was. */
export const Refused: Story = {
    args: { modelValue: TYPED },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        transferFiles({
            target: canvas.getByRole('textbox', { name: 'Comment' }),
            kind: 'drop',
            files: [new File(['pdf'], 'notes.pdf', { type: 'application/pdf' })],
        });
        await canvas.findByText('notes.pdf: only images and videos can be attached');
    },
};

/** `F42`, two files refused: a line each, the footer taller. */
export const RefusedTwo: Story = {
    args: { modelValue: TYPED },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        transferFiles({
            target: canvas.getByRole('textbox', { name: 'Comment' }),
            kind: 'drop',
            files: [
                new File(['pdf'], 'notes.pdf', { type: 'application/pdf' }),
                // Past the 10 MB an image may be.
                new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'diagram.png', { type: 'image/png' }),
            ],
        });
        await canvas.findByText('diagram.png: larger than 10 MB');
    },
};

/** `F43`: read access only: the control off, its tooltip saying why. */
export const NoAccess: Story = {
    args: { modelValue: TYPED },
    parameters: { permission: 'READ' },
};

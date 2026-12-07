import type { ReferenceSearchQuery, RepositoryPermission } from '@githq/github/generated.gen.js';
import { LanguageContext } from '@nzyme/i18n/LanguageContext.js';
import { waitFor } from '@nzyme/utils/waitFor.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { IocPlugin } from '@nzyme/vue-ioc/IocPlugin.js';
import { composeStories } from '@storybook/vue3';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createApp, h, ref } from 'vue';

import { AttachmentUploadError } from '@/attachments/AttachmentUploadError.js';
import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import { RepositoryStore } from '@/repos/RepositoryStore.js';
import { Browser } from '@/services/Browser.js';
import type { BrowserShape } from '@/services/Browser.js';
import { RenderMarkdownCommand } from '@/services/RenderMarkdownCommand.js';
import type { RenderMarkdownCommandShape } from '@/services/RenderMarkdownCommand.js';
import { UploadAttachmentCommand } from '@/services/UploadAttachmentCommand.js';
import type {
    UploadAttachmentCommandParams,
    UploadAttachmentCommandShape,
} from '@/services/UploadAttachmentCommand.js';
import { ItemStore } from '@/store/ItemStore.js';
import type { IssueItem } from '@/store/ItemTypes.js';
import { createFixedRepositoryStore } from '@/testing/createFixedRepositoryStore.js';
import { createSignedInBrowser } from '@/testing/createSignedInBrowser.js';
import { sampleIssue } from '@/testing/sampleItems.js';
import { setIndexedDbPersistence } from '@/testing/setIndexedDbPersistence.js';
import { transferFiles } from '@/testing/transferFiles.js';
import { TrackingStore } from '@/tracking/TrackingStore.js';

import Button from './Button.vue';
import MarkdownEditor from './MarkdownEditor.vue';
import * as stories from './MarkdownEditor.stories.js';

const { AsksToDiscard, Empty, Narrow, Preview, PreviewFailed, Typed } = composeStories(stories);

/** The attach control's label, its short words glued to the next by a no-break space. */
const ATTACH = /^Paste, drop, or\sclick\sto\sadd files$/u;
/** Where GitHub keeps an uploaded file. */
const ASSET = 'https://github.com/user-attachments/assets/5c1e0b8a';

test("Preview shows GitHub's rendering without the tools; Write brings back the text as typed", async () => {
    await Empty.run();

    const text = page.getByRole('textbox', { name: 'Comment' });
    await userEvent.type(text, 'could you take another look?');
    await userEvent.click(page.getByRole('tab', { name: 'Preview' }));

    await expect.element(page.getByRole('link', { name: '@sofiab' })).toBeVisible();
    await expect.element(page.getByRole('toolbar', { name: 'Formatting' })).not.toBeInTheDocument();

    await userEvent.click(page.getByRole('tab', { name: 'Write' }));
    await expect.element(text).toHaveValue('could you take another look?');
});

test('moved to another item on Preview, it shows that item’s text rendered in its own repository, never the last one', async () => {
    const { view, ...item } = mountMovingEditor({ text: 'Fixed in #12', repository: 'acme/web' });
    await userEvent.click(view.getByRole('tab', { name: 'Preview' }));
    await expect.element(view.getByText('acme/web: Fixed in #12')).toBeVisible();

    // The same text, in another repository: its #12 is another one.
    item.repository.value = 'acme/api';
    await expect.element(view.getByText('acme/api: Fixed in #12')).toBeVisible();
    await expect.element(view.getByText('acme/web: Fixed in #12')).not.toBeInTheDocument();

    // Another text: the last item's rendering does not stay while this one's is on its way.
    item.text.value = 'Duplicate of #3';
    await expect.element(view.getByText('acme/api: Fixed in #12')).not.toBeInTheDocument();
    await expect.element(view.getByText('acme/api: Duplicate of #3')).toBeVisible();
});

test('its text and preview take the Reading size; docked on a phone they stay 16px, which iOS does not zoom into', async () => {
    const root = document.documentElement.style;
    root.setProperty('--font-size-reading', '19px');
    try {
        await Typed.run();
        expect(getComputedStyle(page.getByRole('textbox', { name: 'Comment' }).element()).fontSize).toBe('19px');

        await Typed.run({ args: { ...Typed.args, docked: true } });
        expect(getComputedStyle(page.getByRole('textbox', { name: 'Comment' }).element()).fontSize).toBe('16px');

        await Preview.run({ args: { ...Preview.args, docked: true } });
        const rendered = page.getByRole('link', { name: '@sofiab' }).element().closest('p');
        expect(rendered).toBeInstanceOf(HTMLElement);
        expect(getComputedStyle(rendered!).fontSize).toBe('16px');
    } finally {
        root.removeProperty('--font-size-reading');
    }
});

test('a preview GitHub could not render says so, and the text stays as typed', async () => {
    await PreviewFailed.run();

    await expect.element(page.getByText("The preview couldn't be loaded. What you wrote is kept.")).toBeVisible();

    await userEvent.click(page.getByRole('tab', { name: 'Write' }));
    const text = page.getByRole('textbox', { name: 'Comment' });
    await expect.element(text).toHaveValue(PreviewFailed.args.modelValue);
    // The text is still the caller's to post or edit.
    await userEvent.type(text, ' Thanks!');
    await expect.element(text).toHaveValue(`${PreviewFailed.args.modelValue} Thanks!`);
});

test('a tool wraps the selection, keeps it selected, and is one undo away', async () => {
    await Empty.run();

    const text = page.getByRole('textbox', { name: 'Comment' });
    await userEvent.type(text, 'a fix here');
    // "fix" selected, from its end.
    await userEvent.keyboard('{ArrowLeft>5/}{Shift>}{ArrowLeft>3/}{/Shift}');
    await userEvent.click(page.getByRole('button', { name: 'Bold' }));

    await expect.element(text).toHaveValue('a **fix** here');
    await expect.element(text).toHaveFocus();
    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
    await expect.element(text).toHaveValue('a fix here');
});

test('the tools are one stop for Tab, moved through by the arrow keys', async () => {
    await Empty.run();

    await userEvent.click(page.getByRole('tab', { name: 'Write' }));
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Heading' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(page.getByRole('button', { name: 'Bold' })).toHaveFocus();
    await userEvent.tab();
    await expect.element(page.getByRole('textbox', { name: 'Comment' })).toHaveFocus();
});

test('Mod+Enter and Escape inside it are reported, not acted on', async () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    await Typed.run({ args: { ...Typed.args, onSubmit, onCancel } });

    const text = page.getByRole('textbox', { name: 'Comment' });
    await userEvent.click(text);
    await userEvent.keyboard('{ControlOrMeta>}{Enter}{/ControlOrMeta}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await expect.element(text).toHaveValue(Typed.args.modelValue);

    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
});

test("@ suggests the thread's people at the caret; ↑↓ move the highlight and Enter puts the login in place of what was typed", async () => {
    const { text } = await mountSuggestingEditor({});

    await userEvent.type(text, 'Thanks @so');
    await expect.poll(suggested).toEqual(['sofiab Sofia Berg', 'sophie-k Sophie Klein']);
    await expect.poll(highlighted).toBe('sofiab Sofia Berg');

    await userEvent.keyboard('{ArrowDown}');
    await expect.poll(highlighted).toBe('sophie-k Sophie Klein');
    await userEvent.keyboard('{Enter}');

    await expect.element(text).toHaveValue('Thanks @sophie-k ');
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
    await expect.element(text).toHaveFocus();
});

test("# suggests what GitHub's search finds in a repository not tracked, by number first; Tab inserts it", async () => {
    const { text, searched } = await mountSuggestingEditor({
        found: { '12': [issue(120, 'Lists flash empty'), issue(12, 'Sub-issue links are lost')] },
    });

    await userEvent.type(text, 'Fixed in #12');
    await expect.poll(suggested).toEqual(['#12 Sub-issue links are lost', '#120 Lists flash empty']);
    expect(searched).toContain('repo:acme/web sort:updated-desc 12');

    await userEvent.keyboard('{Tab}');
    await expect.element(text).toHaveValue('Fixed in #12 ');
    await expect.element(text).toHaveFocus();
});

test('Escape closes the menu alone — the editor reports no cancel and keeps the text and the cursor — until another @ is typed', async () => {
    const onCancel = vi.fn();
    const { text } = await mountSuggestingEditor({ onCancel });

    await userEvent.type(text, '@so');
    await expect.poll(suggested).toHaveLength(2);
    await userEvent.keyboard('{Escape}');

    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
    await expect.element(text).toHaveFocus();
    await userEvent.keyboard('f');
    await expect.element(text).toHaveValue('@sof');
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();

    await userEvent.keyboard(' @ml');
    await expect.poll(suggested).toEqual(['mlaine']);
    // Without the menu, Escape is the editor's again.
    await userEvent.keyboard('{Escape}{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
});

test('a space or no match closes the menu; without it Enter types a new line and Mod+Enter submits', async () => {
    const onSubmit = vi.fn();
    const { text } = await mountSuggestingEditor({ onSubmit });

    await userEvent.type(text, '@so');
    await expect.poll(suggested).toHaveLength(2);
    await userEvent.keyboard(' ');
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();

    await userEvent.keyboard('@nobody');
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    await expect.element(text).toHaveValue('@so @nobody\n');

    await userEvent.keyboard('@so');
    await expect.poll(suggested).toHaveLength(2);
    await userEvent.keyboard('{ControlOrMeta>}{Enter}{/ControlOrMeta}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await expect.element(text).toHaveValue('@so @nobody\n@so');
});

test('an answer arriving after what is typed changed is dropped: the menu lists what the text asks now', async () => {
    let answerLate = () => {};
    const late = new Promise<void>(resolve => {
        answerLate = resolve;
    });
    const { text } = await mountSuggestingEditor({
        found: { '1': [issue(1, 'One'), issue(12, 'Twelve')], '12': [issue(12, 'Twelve')] },
        hold: query => (query === '1' ? late : null),
    });

    await userEvent.type(text, '#1');
    await userEvent.keyboard('2');
    await expect.poll(suggested).toEqual(['#12 Twelve']);

    answerLate();
    await waitFor(100);
    expect(suggested()).toEqual(['#12 Twelve']);
    await expect.element(text).toHaveValue('#12');
});

test("a tracked repository's issues and pull requests come from the local copy, without asking GitHub", async () => {
    const { text, searched } = await mountSuggestingEditor({
        tracked: [
            { ...sampleIssue('I_login'), number: 31, title: 'Sign-in loops on Safari' },
            { ...sampleIssue('I_other'), number: 32, title: 'Rebuild links' },
        ],
    });

    await userEvent.type(text, '#sign');
    await expect.poll(suggested).toEqual(['#31 Sign-in loops on Safari']);
    expect(searched).toEqual([]);
});

test("# alone lists a tracked repository's issues, the latest updated first", async () => {
    const { text } = await mountSuggestingEditor({
        tracked: [
            {
                ...sampleIssue('I_old'),
                number: 31,
                title: 'Sign-in loops on Safari',
                updatedAt: '2026-10-01T00:00:00Z',
            },
            { ...sampleIssue('I_new'), number: 32, title: 'Rebuild links', updatedAt: '2026-10-20T00:00:00Z' },
        ],
    });

    await userEvent.type(text, '#');
    await expect.poll(suggested).toEqual(['#32 Rebuild links', '#31 Sign-in loops on Safari']);
});

test('# does not offer the item the editor is written on: it would point at itself', async () => {
    const { text } = await mountSuggestingEditor({
        tracked: [
            { ...sampleIssue('I_self'), number: 31, title: 'Sign-in loops on Safari' },
            { ...sampleIssue('I_other'), number: 32, title: 'Sign-in loops on Firefox' },
        ],
        itemNumber: 31,
    });

    await userEvent.type(text, '#sign');
    await expect.poll(suggested).toEqual(['#32 Sign-in loops on Firefox']);
});

test('# alone in a repository not tracked asks GitHub nothing until a character follows', async () => {
    const { text, searched } = await mountSuggestingEditor({ found: { '': [issue(7, 'Seven')] } });

    await userEvent.type(text, '#');
    await waitFor(400);
    expect(searched).toEqual([]);
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
});

test('the @ tool types the @ starting a word and opens the menu at it', async () => {
    const { text, view } = await mountSuggestingEditor({});

    await userEvent.type(text, 'thanks');
    await userEvent.click(view.getByRole('button', { name: 'Mention someone' }));

    await expect.element(text).toHaveValue('thanks @');
    await expect.poll(suggested).toEqual(['sofiab Sofia Berg', 'sophie-k Sophie Klein', 'mlaine']);
    await expect.element(text).toHaveFocus();
});

test('in a narrow head the last groups fold into ⋯, and a tool picked there applies as its button does', async () => {
    await Narrow.run({ args: { ...Narrow.args, modelValue: '' } });

    await expect.element(page.getByRole('button', { name: 'Bold' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Bulleted list' })).not.toBeInTheDocument();

    const text = page.getByRole('textbox', { name: 'Comment' });
    await userEvent.type(text, 'steps');
    await userEvent.click(page.getByRole('button', { name: 'More formatting' }));
    await userEvent.click(page.getByRole('menuitem', { name: 'Bulleted list' }));

    await expect.element(text).toHaveValue('- steps');
    await expect.element(text).toHaveFocus();
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
});

test('⋯ is the toolbar’s last stop for the arrow keys, its menu walked by them too; @ from it opens the suggestions', async () => {
    await Narrow.run({ args: { ...Narrow.args, modelValue: '' } });

    await userEvent.click(page.getByRole('tab', { name: 'Write' }));
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Suggest a change' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    const more = page.getByRole('button', { name: 'More formatting' });
    await expect.element(more).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('menuitem', { name: 'Bulleted list' })).toHaveFocus();
    await userEvent.keyboard('{End}{ArrowUp}{Enter}');

    const text = page.getByRole('textbox', { name: 'Comment' });
    await expect.element(text).toHaveValue('@');
    await expect.element(text).toHaveFocus();
    await expect.element(page.getByRole('listbox')).toBeVisible();
});

test('a disabled editor’s ⋯ is disabled', async () => {
    await Narrow.run({ args: { ...Narrow.args, disabled: true } });

    await expect.element(page.getByRole('button', { name: 'More formatting' })).toBeDisabled();
});

test('the head is as tall as the footer, 48 px and its line, with 32 × 32 tools and 16 px icons', async () => {
    await Typed.run();

    const head = page.getByRole('tablist').element().parentElement;
    const footer = page.getByRole('button', { name: 'Comment' }).element().parentElement?.parentElement;
    expect(head?.offsetHeight).toBe(49);
    expect(footer?.offsetHeight).toBe(49);
    const bold = page.getByRole('button', { name: 'Bold' }).element();
    const { width, height } = bold.getBoundingClientRect();
    expect([width, height]).toEqual([32, 32]);
    expect(bold.querySelector('svg')?.getBoundingClientRect().width).toBe(16);
});

test('docked, the tools keep their finger-sized targets and the attach control is "Attach files" under Insert in ⋯, which opens the picker', async () => {
    const pick = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    onTestFinished(() => pick.mockRestore());
    await Typed.run({ args: { ...Typed.args, docked: true } });

    const bold = page.getByRole('button', { name: 'Bold' }).element();
    expect(bold.getBoundingClientRect().height).toBe(44);
    await expect.element(page.getByRole('button', { name: ATTACH })).not.toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'More formatting' }));
    const items = page
        .getByRole('menuitem')
        .elements()
        .map(item => item.textContent.trim().replace(/\s+/gu, ' '));
    expect(items.slice(-3)).toEqual(['Mention someone', 'Reference an issue or pull request', 'Attach files']);
    await userEvent.click(page.getByRole('menuitem', { name: 'Attach files' }));
    expect(pick).toHaveBeenCalledTimes(1);
});

test('Tab goes from the text to the attach control, then to the caller’s buttons', async () => {
    await Typed.run();

    await userEvent.click(page.getByRole('textbox', { name: 'Comment' }));
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: ATTACH })).toHaveFocus();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Close pull request' })).toHaveFocus();
});

test('while it asks to discard, the footer shows the question and no attach control', async () => {
    await AsksToDiscard.run();

    await expect.element(page.getByText('Discard what you wrote?')).toBeVisible();
    await expect.element(page.getByRole('button', { name: ATTACH })).not.toBeInTheDocument();
});

test('the attach control shows its label where it fits beside the caller’s buttons, the paperclip alone where not, and nothing where not even that', async () => {
    const wide = mountAttachingEditor({ width: 680 });
    await expect.element(wide.view.getByText(ATTACH)).toBeVisible();
    wide.unmount();

    const narrow = mountAttachingEditor({ width: 380 });
    const icon = narrow.view.getByRole('button', { name: ATTACH });
    await expect.poll(() => icon.element().textContent.trim()).toBe('');
    expect(icon.element().getBoundingClientRect().width).toBe(32);
    await userEvent.hover(icon);
    await expect.element(icon).toHaveAccessibleDescription(ATTACH);
    narrow.unmount();

    const tiny = mountAttachingEditor({ width: 200 });
    await expect.element(tiny.view.getByRole('button', { name: 'Comment' })).toBeVisible();
    await expect.element(tiny.view.getByRole('button', { name: ATTACH })).not.toBeInTheDocument();
    // Paste still attaches.
    transferFiles({ target: tiny.textarea, kind: 'paste', files: [png('shot.png')] });
    expect(tiny.uploads).toHaveLength(1);
});

test('a pasted PNG stands at the caret as a placeholder, which its Markdown replaces once uploaded; uploading is reported meanwhile and Mod+Enter still is the caller’s', async () => {
    const onSubmit = vi.fn();
    const editor = mountAttachingEditor({ text: 'Before after', onSubmit });
    editor.textarea.focus();
    editor.textarea.setSelectionRange(7, 7);

    expect(transferFiles({ target: editor.textarea, kind: 'paste', files: [png('shot.png')] })).toBe(true);

    await expect.poll(() => editor.text.value).toBe('Before ![Uploading shot.png…]()after');
    const expected: Partial<UploadAttachmentCommandParams> = {
        repository: 'acme/web',
        name: 'shot.png',
        contentType: 'image/png',
    };
    expect(editor.uploads.map(upload => upload.params)).toEqual([expect.objectContaining(expected)]);
    await expect.poll(() => editor.uploading).toEqual([true]);
    await expect.element(editor.view.getByRole('button', { name: /^Uploading 1\sfile…$/u })).toBeVisible();

    await userEvent.keyboard('{ControlOrMeta>}{Enter}{/ControlOrMeta}');
    expect(onSubmit).toHaveBeenCalledTimes(1);

    editor.uploads[0]!.answer(ASSET);
    await expect.poll(() => editor.text.value).toBe(`Before ![shot.png](${ASSET})after`);
    await expect.poll(() => editor.uploading).toEqual([true, false]);
    await expect.element(editor.view.getByRole('button', { name: ATTACH })).toBeVisible();
});

test('files dragged over the editor show the drop target; dropped anywhere on it — the footer too — an MP4 lands as its bare URL on a line of its own', async () => {
    const editor = mountAttachingEditor({ text: 'Recorded:' });
    editor.textarea.focus();
    editor.textarea.setSelectionRange(9, 9);

    transferFiles({ target: editor.textarea, kind: 'dragOver', files: [mp4('demo.mp4')] });
    await expect.element(editor.view.getByText('Drop to attach')).toBeVisible();
    editor.textarea.dispatchEvent(new DragEvent('dragleave', { bubbles: true, dataTransfer: filesOnly() }));
    await expect.element(editor.view.getByText('Drop to attach')).not.toBeInTheDocument();

    const footer = editor.view.getByRole('button', { name: 'Comment' }).element();
    expect(transferFiles({ target: footer, kind: 'drop', files: [mp4('demo.mp4')] })).toBe(true);
    await expect.element(editor.view.getByText('Drop to attach')).not.toBeInTheDocument();
    await expect.poll(() => editor.text.value).toBe('Recorded:![Uploading demo.mp4…]()');

    editor.uploads[0]!.answer(ASSET);
    await expect.poll(() => editor.text.value).toBe(`Recorded:\n${ASSET}`);
});

test('the attach control opens the file picker, and a file picked lands as a pasted one does', async () => {
    const editor = mountAttachingEditor({ text: '' });
    const picker = editor.root.querySelector('input');
    expect(picker?.type).toBe('file');
    const pick = vi.spyOn(picker!, 'click').mockImplementation(() => undefined);

    await userEvent.click(editor.view.getByRole('button', { name: ATTACH }));
    expect(pick).toHaveBeenCalledTimes(1);
    expect(picker!.accept.split(',')).toEqual(expect.arrayContaining(['.png', '.mp4', 'image/png', 'video/mp4']));

    const data = new DataTransfer();
    data.items.add(png('shot.png'));
    picker!.files = data.files;
    picker!.dispatchEvent(new Event('change', { bubbles: true }));

    await expect.poll(() => editor.text.value).toBe('![Uploading shot.png…]()');
    editor.uploads[0]!.answer(ASSET);
    await expect.poll(() => editor.text.value).toBe(`![shot.png](${ASSET})`);
});

test('a file of another type, too large or refused by GitHub leaves the text as it was and says why in the footer, until the next typing', async () => {
    const editor = mountAttachingEditor({ text: 'Notes' });
    editor.textarea.focus();
    editor.textarea.setSelectionRange(5, 5);

    transferFiles({
        target: editor.textarea,
        kind: 'paste',
        files: [
            new File(['pdf'], 'notes.pdf', { type: 'application/pdf' }),
            new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'diagram.png', { type: 'image/png' }),
            png('shot.png'),
        ],
    });
    expect(editor.uploads.map(upload => upload.params.name)).toEqual(['shot.png']);
    editor.uploads[0]!.fail(new AttachmentUploadError('refused', 'This file type is not supported.'));

    await expect.poll(() => editor.text.value).toBe('Notes');
    await expect
        .poll(errorLines)
        .toEqual([
            'notes.pdf: only images and videos can be attached',
            'diagram.png: larger than 10 MB',
            'shot.png: This file type is not supported.',
        ]);
    await expect.element(editor.view.getByRole('button', { name: ATTACH })).not.toBeInTheDocument();

    await userEvent.type(editor.view.getByRole('textbox', { name: 'Comment' }), '.');
    await expect.poll(errorLines).toEqual([]);
    await expect.element(editor.view.getByRole('button', { name: ATTACH })).toBeVisible();
});

test('without write access the control is off and says why; a pasted file sends nothing and says the same', async () => {
    const editor = mountAttachingEditor({ text: 'Notes', permission: 'READ' });

    const control = editor.view.getByRole('button', { name: ATTACH });
    await expect.element(control).toHaveAttribute('aria-disabled', 'true');
    await userEvent.hover(control);
    await expect.element(control).toHaveAccessibleDescription(/^Attaching files needs write access to\sacme\/web$/u);

    transferFiles({ target: editor.textarea, kind: 'paste', files: [png('shot.png'), png('second.png')] });
    expect(editor.uploads).toEqual([]);
    await expect.poll(errorLines).toEqual(['Attaching files needs write access to acme/web']);
    expect(editor.text.value).toBe('Notes');
});

test('a paste of files with text in it is text: nothing is uploaded', () => {
    const editor = mountAttachingEditor({ text: 'Notes' });

    const taken = transferFiles({ target: editor.textarea, kind: 'paste', files: [png('shot.png')], text: 'shot' });

    expect(taken).toBe(false);
    expect(editor.uploads).toEqual([]);
    expect(editor.text.value).toBe('Notes');
});

test('unmounted, it cancels every upload running and leaves the text as it was; reports no upload running', async () => {
    const editor = mountAttachingEditor({ text: '' });
    editor.textarea.focus();
    transferFiles({ target: editor.textarea, kind: 'paste', files: [png('one.png'), png('two.png')] });
    await expect.poll(() => editor.text.value).toBe('![Uploading one.png…]()![Uploading two.png…]()');

    editor.unmount();

    expect(editor.uploads.map(upload => upload.params.signal.aborted)).toEqual([true, true]);
    expect(editor.uploading).toEqual([true, false]);
    await waitFor(50);
    expect(editor.text.value).toBe('![Uploading one.png…]()![Uploading two.png…]()');
});

test('mounted on a text holding a placeholder no upload of its own stands for, it removes it', async () => {
    const editor = mountAttachingEditor({ text: 'Before ![Uploading shot.png…]()after' });

    await expect.poll(() => editor.text.value).toBe('Before after');
    expect(editor.uploads).toEqual([]);
});

test('moved to another item while files upload, it cancels them and reports none running; no placeholder stays in the text it then holds', async () => {
    const editor = mountAttachingEditor({ text: '', itemNumber: 12 });
    editor.textarea.focus();
    transferFiles({ target: editor.textarea, kind: 'paste', files: [png('one.png'), png('two.png')] });
    await expect.poll(() => editor.text.value).toBe('![Uploading one.png…]()![Uploading two.png…]()');

    // The item view swaps the draft and the item at once; this draft keeps a placeholder of an upload long gone.
    editor.text.value = 'Other ![Uploading old.png…]()draft';
    editor.itemNumber.value = 14;

    await expect.poll(() => editor.text.value).toBe('Other draft');
    expect(editor.uploads.map(upload => upload.params.signal.aborted)).toEqual([true, true]);
    await expect.poll(() => editor.uploading).toEqual([true, false]);
    // A result answered after the move lands nowhere.
    editor.uploads[0]!.answer(ASSET);
    await waitFor(50);
    expect(editor.text.value).toBe('Other draft');

    // The same text in another repository: as much another item.
    transferFiles({ target: editor.textarea, kind: 'paste', files: [png('three.png')] });
    await expect.poll(() => editor.text.value).toContain('![Uploading three.png…]()');
    editor.repository.value = 'acme/api';

    await expect.poll(() => editor.text.value).toBe('Other draft');
    expect(editor.uploads[2]!.params.signal.aborted).toBe(true);
    await expect.poll(() => editor.uploading).toEqual([true, false, true, false]);
});

test('a file picked or dropped on the Preview tab goes in on the Write tab, its placeholder then its Markdown', async () => {
    const editor = mountAttachingEditor({ text: '' });
    const write = editor.view.getByRole('tab', { name: 'Write' });
    const picker = editor.root.querySelector('input');
    expect(picker?.type).toBe('file');

    await userEvent.click(editor.view.getByRole('tab', { name: 'Preview' }));
    const data = new DataTransfer();
    data.items.add(png('shot.png'));
    picker!.files = data.files;
    picker!.dispatchEvent(new Event('change', { bubbles: true }));

    await expect.element(write).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => editor.text.value).toBe('![Uploading shot.png…]()');
    editor.uploads[0]!.answer(ASSET);
    await expect.poll(() => editor.text.value).toBe(`![shot.png](${ASSET})`);

    await userEvent.click(editor.view.getByRole('tab', { name: 'Preview' }));
    const preview = editor.root.querySelector('[role="tabpanel"]:not([hidden])');
    expect(preview).toBeInstanceOf(HTMLElement);
    transferFiles({ target: preview!, kind: 'drop', files: [mp4('demo.mp4')] });

    await expect.element(write).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => editor.text.value).toContain('![Uploading demo.mp4…]()');
    editor.uploads[1]!.answer(`${ASSET}/demo`);
    await expect.poll(() => editor.text.value).toContain(`${ASSET}/demo`);
    expect(editor.text.value).not.toContain('Uploading');
});

test('files GitHub refused for want of access are named, a line each', async () => {
    const editor = mountAttachingEditor({ text: 'Notes' });
    editor.textarea.focus();

    transferFiles({ target: editor.textarea, kind: 'paste', files: [png('one.png'), png('two.png')] });
    expect(editor.uploads).toHaveLength(2);
    for (const upload of editor.uploads) {
        upload.fail(new AttachmentUploadError('denied'));
    }

    await expect
        .poll(errorLines)
        .toEqual([
            'one.png: GitHub refused it, check you can write to acme/web and are still signed in',
            'two.png: GitHub refused it, check you can write to acme/web and are still signed in',
        ]);
    await expect.poll(() => editor.text.value).toBe('Notes');
});

/**
 * The editor as the item view holds it: its text and repository the opened item's, changed under it when the user
 * moves on; GitHub rendering a text as `repository: text`, a moment later.
 */
function mountMovingEditor(initial: { text: string; repository: string }) {
    const text = ref(initial.text);
    const repository = ref(initial.repository);
    const render: RenderMarkdownCommandShape = async params => {
        await waitFor(50);
        return `<p>${params.context}: ${params.text}</p>`;
    };
    const container = createContainer();
    container.set(LanguageContext, () => APP_LANGUAGE);
    container.set(RenderMarkdownCommand, render);
    container.set(RepositoryStore, createFixedRepositoryStore('WRITE'));
    const app = createApp({
        setup: () => () =>
            h(MarkdownEditor, {
                label: 'Comment',
                modelValue: text.value,
                repository: repository.value,
                'onUpdate:modelValue': (value: string | null | undefined) => {
                    text.value = value ?? '';
                },
            }),
    });
    app.use(IocPlugin, { container });
    const root = document.createElement('div');
    root.setAttribute('tid', 'moving-editor');
    document.body.append(root);
    app.mount(root);
    onTestFinished(() => {
        app.unmount();
        root.remove();
    });

    return { text, repository, view: page.getByTestId('moving-editor') };
}

/** The parameters of {@link mountAttachingEditor}. */
interface AttachingEditorParams {
    readonly text?: string;
    /** The item written on, changed under the editor through the `itemNumber` returned. */
    readonly itemNumber?: number;
    /** The user's role in acme/web; WRITE when not given. */
    readonly permission?: RepositoryPermission;
    /** The editor's width in px; 680 when not given. */
    readonly width?: number;
    readonly onSubmit?: () => void;
}

/** An upload the spec answers or fails. */
interface HeldUpload {
    readonly params: UploadAttachmentCommandParams;
    answer(url: string): void;
    fail(error: Error): void;
}

/**
 * The editor in acme/web (the `repository` returned) with Cancel and Comment in its footer; every upload held until the
 * spec answers it, whatever cancels it, and each `update:uploading` recorded.
 */
function mountAttachingEditor(params: AttachingEditorParams) {
    const uploads: HeldUpload[] = [];
    const upload: UploadAttachmentCommandShape = uploadParams =>
        new Promise((resolve, reject) => {
            uploads.push({ params: uploadParams, answer: resolve, fail: reject });
        });
    const uploading: boolean[] = [];
    const text = ref(params.text ?? '');
    const repository = ref('acme/web');
    const itemNumber = ref(params.itemNumber);
    const container = createContainer();
    container.set(LanguageContext, () => APP_LANGUAGE);
    container.set(UploadAttachmentCommand, upload);
    container.set(RepositoryStore, createFixedRepositoryStore(params.permission ?? 'WRITE'));
    const app = createApp({
        setup: () => () =>
            h(
                MarkdownEditor,
                {
                    label: 'Comment',
                    modelValue: text.value,
                    repository: repository.value,
                    itemNumber: itemNumber.value,
                    onSubmit: params.onSubmit,
                    'onUpdate:modelValue': (value: string | null | undefined) => {
                        text.value = value ?? '';
                    },
                    'onUpdate:uploading': (value: boolean) => {
                        uploading.push(value);
                    },
                },
                {
                    footer: () => [
                        h(Button, { size: 'md' }, () => 'Cancel'),
                        h(Button, { size: 'md', variant: 'primary' }, () => 'Comment'),
                    ],
                },
            ),
    });
    app.use(IocPlugin, { container });
    const root = document.createElement('div');
    root.setAttribute('tid', 'attaching-editor');
    root.style.width = `${String(params.width ?? 680)}px`;
    document.body.append(root);
    app.mount(root);
    let mounted = true;
    onTestFinished(() => {
        if (mounted) {
            app.unmount();
        }
        root.remove();
    });

    const textarea = root.querySelector('textarea');
    expect(textarea).toBeInstanceOf(HTMLTextAreaElement);
    return {
        text,
        repository,
        itemNumber,
        uploads,
        uploading,
        root,
        textarea: textarea!,
        view: page.getByTestId('attaching-editor'),
        unmount() {
            app.unmount();
            mounted = false;
        },
    };
}

/** The lines the footer says files were not attached with. */
function errorLines() {
    return page
        .getByRole('alert')
        .elements()
        .flatMap(alert => [...alert.querySelectorAll('li')].map(line => line.textContent.trim().replace(/\s+/gu, ' ')));
}

function png(name: string) {
    return new File(['png'], name, { type: 'image/png' });
}

function mp4(name: string) {
    return new File(['mp4'], name, { type: 'video/mp4' });
}

/** A drag's data as the browser shows it while dragging: files, unread. */
function filesOnly() {
    const data = new DataTransfer();
    data.items.add(png('drag.png'));
    return data;
}

/** The parameters of {@link mountSuggestingEditor}. */
interface SuggestingEditorParams {
    /** What GitHub's search finds, by what is typed after `#`. */
    readonly found?: Readonly<Record<string, readonly SearchNode[]>>;
    /** The answer to a search waits for the promise this returns for what was typed, when it returns one. */
    readonly hold?: (query: string) => Promise<void> | null;
    /** acme/web is tracked, and these are its items in the local copy. */
    readonly tracked?: readonly IssueItem[];
    /** The item the editor is written on. */
    readonly itemNumber?: number;
    readonly onSubmit?: () => void;
    readonly onCancel?: () => void;
}

type SearchNode = NonNullable<ReferenceSearchQuery['search']['nodes']>[number];

/**
 * The editor in acme/web's thread of sofiab, sophie-k and mlaine, signed in, with the local copy in IndexedDB and a
 * GitHub that answers only the search for issues (its repository's people are not read: the thread's are suggested).
 */
async function mountSuggestingEditor(params: SuggestingEditorParams) {
    const searched: string[] = [];
    const container = createContainer();
    container.set(LanguageContext, () => APP_LANGUAGE);
    container.set(Browser, createSignedInBrowser(answerSearch(params, searched)));
    setIndexedDbPersistence(container);

    if (params.tracked) {
        const tracking = container.resolve(TrackingStore);
        await tracking.ready();
        tracking.track({ repository: { nameWithOwner: 'acme/web', id: 'R_web' } });
        const items = container.resolve(ItemStore);
        await items.ready();
        items.upsertMany(params.tracked);
    }

    const text = ref('');
    const app = createApp({
        setup: () => () =>
            h(MarkdownEditor, {
                label: 'Comment',
                modelValue: text.value,
                repository: 'acme/web',
                itemNumber: params.itemNumber,
                people: [
                    { login: 'sofiab', name: 'Sofia Berg', avatarUrl: 'https://avatars.test/sofiab' },
                    { login: 'sophie-k', name: 'Sophie Klein', avatarUrl: 'https://avatars.test/sophie-k' },
                    { login: 'mlaine', avatarUrl: 'https://avatars.test/mlaine' },
                ],
                onSubmit: params.onSubmit,
                onCancel: params.onCancel,
                'onUpdate:modelValue': (value: string | null | undefined) => {
                    text.value = value ?? '';
                },
            }),
    });
    app.use(IocPlugin, { container });
    const root = document.createElement('div');
    root.setAttribute('tid', 'suggesting-editor');
    // As wide as a page's thread: every tool in the head.
    root.style.width = '680px';
    document.body.append(root);
    app.mount(root);
    onTestFinished(() => {
        app.unmount();
        root.remove();
    });

    const view = page.getByTestId('suggesting-editor');
    return { text: view.getByRole('textbox', { name: 'Comment' }), view, searched };
}

/** A GitHub answering `ReferenceSearch` from `found`, recording each search's query; anything else a 502. */
function answerSearch(params: SuggestingEditorParams, searched: string[]): BrowserShape['fetch'] {
    return async (_input, init) => {
        const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
        const query = readSearchQuery(body);
        if (query === null) {
            return Response.json({ message: 'Server Error' }, { status: 502 });
        }

        searched.push(query);
        const typed = query.replace('repo:acme/web sort:updated-desc', '').trim();
        await params.hold?.(typed);
        const answer: ReferenceSearchQuery = { search: { nodes: [...(params.found?.[typed] ?? [])] } };
        return Response.json({ data: answer });
    };
}

function readSearchQuery(body: unknown) {
    if (typeof body !== 'object' || body === null || !('query' in body) || !('variables' in body)) {
        return null;
    }

    const { query, variables } = body;
    if (typeof query !== 'string' || !query.includes('query ReferenceSearch')) {
        return null;
    }

    return typeof variables === 'object' &&
        variables !== null &&
        'query' in variables &&
        typeof variables.query === 'string'
        ? variables.query
        : null;
}

function issue(number: number, title: string): SearchNode {
    return { __typename: 'Issue', number, title, issueState: 'OPEN', stateReason: null };
}

/** The rows of the menu, as read out: their texts but the pictures'. */
function suggested() {
    return page.getByRole('option').elements().map(readRow);
}

/** The row the text area points assistive technology at. */
function highlighted() {
    const id = document.querySelector('[tid="suggesting-editor"] textarea')?.getAttribute('aria-activedescendant');
    const row = id ? document.querySelector(`#${CSS.escape(id)}`) : null;
    return row ? readRow(row) : null;
}

function readRow(row: Element) {
    return [...row.querySelectorAll(':scope > :not([aria-hidden="true"])')]
        .map(part => part.textContent.trim())
        .join(' ');
}

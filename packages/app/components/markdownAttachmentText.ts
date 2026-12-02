// The text an attachment puts in Markdown: the placeholder standing where it goes while it uploads, and the Markdown
// its URL is written as once uploaded. A placeholder is found again by its exact text, wherever typing has moved it,
// so the text around it is never touched; one edited or removed by the user no longer matches, and its result is
// dropped.

import { assertNever } from '@nzyme/utils/assertNever.js';

import type { AttachmentKind } from '@/attachments/attachmentTypes.js';

/** What an uploaded attachment is written as. */
export interface AttachmentResult {
    readonly kind: AttachmentKind;
    /** The file's name, an image's alternative text. */
    readonly name: string;
    readonly url: string;
}

/** An edit of the text: `insert` put in place of what is between `start` and `end`. */
export interface AttachmentTextEdit {
    readonly start: number;
    readonly end: number;
    readonly insert: string;
}

/**
 * Every placeholder, whatever the name: `![Uploading …]()`. The name spans no line and holds no `](`, so a match never
 * runs on from the user's own `![Uploading…](url)` to a placeholder after it.
 */
const PLACEHOLDER_PATTERN = /!\[Uploading (?:(?!\]\()[^\n])*?…\]\(\)/g;

/**
 * The placeholder standing for `name` while it uploads, `![Uploading image.png…]()`: with ` (2)`, ` (3)`… after the
 * name when `text` already holds that one, so two files of one name each have their own.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function makePlaceholder(name: string, text: string): string {
    let placeholder = `![Uploading ${name}…]()`;
    for (let copy = 2; text.includes(placeholder); copy++) {
        placeholder = `![Uploading ${name} (${copy})…]()`;
    }

    return placeholder;
}

/**
 * The edit settling `placeholder` in `text`: replaced by `result`'s Markdown, or removed for `null`. `null` when the
 * placeholder is no longer in the text — the user removed or changed it — and nothing is to be written.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function replacePlaceholder(
    text: string,
    placeholder: string,
    result: AttachmentResult | null,
): AttachmentTextEdit | null {
    const start = text.indexOf(placeholder);
    if (start < 0) {
        return null;
    }

    const end = start + placeholder.length;
    const insert = result ? getResultMarkdown(result, text.slice(0, start), text.slice(end)) : '';
    return { start, end, insert };
}

/**
 * `text` without any placeholder: left by an editor closed while uploading, they stand for no upload any more.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function removeStalePlaceholders(text: string): string {
    return text.replace(PLACEHOLDER_PATTERN, '');
}

// An image as Markdown's image; a video as its bare URL on a line of its own, as GitHub writes it and renders it as a
// player — with the line breaks it needs to stand alone between `before` and `after`.
function getResultMarkdown(result: AttachmentResult, before: string, after: string) {
    switch (result.kind) {
        case 'image':
            return `![${result.name.replace(/[[\]\\]/g, '\\$&')}](${result.url})`;
        case 'video': {
            const lineBefore = before === '' || before.endsWith('\n') ? '' : '\n';
            const lineAfter = after === '' || after.startsWith('\n') ? '' : '\n';
            return `${lineBefore}${result.url}${lineAfter}`;
        }
        default:
            return assertNever(result.kind);
    }
}

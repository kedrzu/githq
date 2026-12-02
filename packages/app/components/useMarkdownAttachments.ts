import { useLogger } from '@nzyme/vue-ioc/useLogger.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { reactive } from '@nzyme/vue-utils/reactivity/reactive.js';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, toValue, watch } from 'vue';
import type { MaybeRefOrGetter, Ref } from 'vue';

import { AttachmentUploadError } from '@/attachments/AttachmentUploadError.js';
import type { AttachmentUploadFailure } from '@/attachments/AttachmentUploadError.js';
import { checkAttachment } from '@/attachments/attachmentTypes.js';
import type { AttachmentRefusal, AttachmentType } from '@/attachments/attachmentTypes.js';
import { hasRole } from '@/edits/getEditPermissions.js';
import { RepositoryStore } from '@/repos/RepositoryStore.js';
import { UploadAttachmentCommand } from '@/services/UploadAttachmentCommand.js';

import { makePlaceholder, removeStalePlaceholders, replacePlaceholder } from './markdownAttachmentText.js';
import type { AttachmentResult, AttachmentTextEdit } from './markdownAttachmentText.js';

/** The text area files are attached in, and where they are uploaded to. */
export interface UseMarkdownAttachmentsOptions {
    readonly textarea: Readonly<Ref<HTMLTextAreaElement | undefined>>;
    /** `owner/name`: the repository the files are uploaded for, whose role the user needs to. */
    readonly repository: MaybeRefOrGetter<string>;
    /**
     * The item written on, with `repository`: when either changes the text is another item's, as when the editor
     * stays while the caller moves on.
     */
    readonly itemNumber?: MaybeRefOrGetter<number | undefined>;
    /**
     * Shows a text area that is hidden (the editor's Preview tab), resolving once it takes typing; `undefined` when it
     * is shown already, so files go in at once.
     */
    readonly showText?: () => Promise<void> | undefined;
    /** Nothing is attached: a paste goes through as the browser takes it. */
    readonly disabled?: MaybeRefOrGetter<boolean>;
    readonly readonly?: MaybeRefOrGetter<boolean>;
}

/**
 * Why a file was not attached: refused before sending (`type`, `size`), not sent because the user's role in the
 * repository is below write (`noAccess`), or what its upload failed with. A cancelled upload is no error.
 */
export type AttachmentErrorReason = AttachmentRefusal | 'noAccess' | Exclude<AttachmentUploadFailure, 'aborted'>;

/** A file that was not attached, and why. */
export interface AttachmentError {
    /** The file's name. */
    readonly name: string;
    readonly reason: AttachmentErrorReason;
    /** GitHub's own words for a `refused` upload, when it gave some. */
    readonly githubMessage?: string;
}

/** The attaching of files to a Markdown text area, and what the editor shows of it. */
export interface MarkdownAttachmentsViewModel {
    /** A file is dragged over the editor. */
    readonly dragging: boolean;
    /** An upload of this editor runs: what is written still holds its placeholder. */
    readonly uploading: boolean;
    readonly uploadingCount: number;
    /** The files of the last attach that were not attached; cleared by the next attach or {@link clearErrors}. */
    readonly errors: readonly AttachmentError[];
    /** The user may upload to the repository: WRITE and above, or a role GitHub has not told. */
    readonly canAttach: boolean;
    readonly noAccess: boolean;
    /** Uploads `files` into the text at the caret, each with its placeholder until its URL replaces it. */
    attach(files: readonly File[]): void;
    /** Takes a paste of files alone: a paste with text in it is the browser's. */
    onPaste(event: ClipboardEvent): void;
    onDragEnter(event: DragEvent): void;
    onDragOver(event: DragEvent): void;
    onDragLeave(event: DragEvent): void;
    onDrop(event: DragEvent): void;
    /** The user typed: the errors of the last attach go. Input the attaching writes itself keeps them. */
    clearErrors(): void;
}

/**
 * The images and videos attached to a Markdown text area, pasted, dropped or picked. Each accepted file stands in the
 * text as a placeholder, inserted as typed (undoable), until its upload ends: its Markdown then takes the placeholder's
 * place, wherever typing has moved it, or it goes on a failure. A placeholder the user removed or changed drops its
 * result. Leaving the text — unmounting, or the item written on changing under the editor — cancels every upload, and
 * placeholders with no upload running are removed from the text it then holds (on mount, or the other item's).
 */
export function useMarkdownAttachments(options: UseMarkdownAttachmentsOptions): MarkdownAttachmentsViewModel {
    const upload = useService(UploadAttachmentCommand);
    const repositories = useService(RepositoryStore);
    const logger = useLogger();

    const dragging = ref(false);
    const uploadingCount = ref(0);
    const errors = shallowRef<readonly AttachmentError[]>([]);
    const uploads = new Set<AbortController>();
    /** The placeholders of the uploads running, also those the user removed: a new one must not take their text. */
    const placeholders = new Set<string>();
    /** Nested elements each enter and leave: the drag is over the editor until it left as often as it entered. */
    let dragDepth = 0;
    /** Set while the attaching writes the text itself: the `input` it reports is not the user typing. */
    let writing = false;

    const canAttach = computed(() => {
        const permission = repositories.get(toValue(options.repository))?.viewerPermission;
        return permission == null || hasRole(permission, 'WRITE');
    });
    const uploading = computed(() => uploadingCount.value > 0);

    // No upload of this editor runs yet: every placeholder in the text is left by one that no longer does.
    onMounted(removeStale);
    // Unmounted, the count goes with the editor, which tells the caller no upload runs.
    onBeforeUnmount(abortUploads);
    // Moved to another item: its uploads go with the item left, at once, whenever each stops; the text the caller swapped
    // in is in the text area once rendered, after it.
    watch(
        [() => toValue(options.repository), () => toValue(options.itemNumber)],
        () => {
            abortUploads();
            uploads.clear();
            placeholders.clear();
            uploadingCount.value = 0;
            // What failed was the other item's.
            errors.value = [];
            removeStale();
        },
        { flush: 'post' },
    );

    return reactive<MarkdownAttachmentsViewModel>({
        dragging,
        uploading,
        uploadingCount,
        errors,
        canAttach,
        noAccess: computed(() => !canAttach.value),
        attach,
        onPaste,
        onDragEnter,
        onDragOver,
        onDragLeave,
        onDrop,
        clearErrors,
    });

    function attach(files: readonly File[]) {
        if (isOff()) {
            return;
        }

        const failed: AttachmentError[] = [];
        const accepted: AcceptedFile[] = [];
        for (const file of files) {
            const check = checkAttachment(file);
            if (!check.accepted) {
                failed.push({ name: file.name, reason: check.reason });
            } else if (!canAttach.value) {
                failed.push({ name: file.name, reason: 'noAccess' });
            } else {
                accepted.push({ file, type: check.type });
            }
        }

        errors.value = failed;
        if (accepted.length === 0) {
            return;
        }

        // A hidden text area takes no typing: the placeholders wait until it is shown.
        const shown = options.showText?.();
        if (shown) {
            void shown.then(() => startAll(accepted));
        } else {
            startAll(accepted);
        }
    }

    function startAll(accepted: readonly AcceptedFile[]) {
        for (const { file, type } of accepted) {
            start(file, type);
        }
    }

    function onPaste(event: ClipboardEvent) {
        const data = event.clipboardData;
        if (isOff() || !data || data.files.length === 0 || data.types.includes('text/plain')) {
            return;
        }

        event.preventDefault();
        attach([...data.files]);
    }

    function onDragEnter(event: DragEvent) {
        if (!takesDrag(event)) {
            return;
        }

        event.preventDefault();
        dragDepth++;
        dragging.value = true;
    }

    function onDragOver(event: DragEvent) {
        if (!takesDrag(event)) {
            return;
        }

        event.preventDefault();
        dragging.value = true;
    }

    function onDragLeave(event: DragEvent) {
        if (!takesDrag(event)) {
            return;
        }

        dragDepth = Math.max(dragDepth - 1, 0);
        if (dragDepth === 0) {
            dragging.value = false;
        }
    }

    function onDrop(event: DragEvent) {
        dragDepth = 0;
        dragging.value = false;
        const files = event.dataTransfer?.files;
        if (!takesDrag(event) || !files) {
            return;
        }

        event.preventDefault();
        attach([...files]);
    }

    function clearErrors() {
        if (!writing) {
            errors.value = [];
        }
    }

    // The placeholder goes in as typed, over the selection: `insertText` keeps it in the undo history and reports it
    // as input, which updates the text. Placed before the next file's is made, so two of one name differ; and unlike any
    // still uploading, so a result whose placeholder was removed never lands in a new one's place.
    function start(file: File, type: AttachmentType) {
        const element = options.textarea.value;
        if (!element) {
            return;
        }

        const placeholder = makePlaceholder(file.name, [element.value, ...placeholders].join('\n'));
        placeholders.add(placeholder);
        element.focus();
        write(() => document.execCommand('insertText', false, placeholder));

        const controller = new AbortController();
        uploads.add(controller);
        uploadingCount.value++;
        void run();

        async function run() {
            try {
                const url = await upload({
                    repository: toValue(options.repository),
                    file,
                    name: file.name,
                    contentType: type.contentType,
                    signal: controller.signal,
                });
                // Answered as it was cancelled: the text is no longer the one it was attached to.
                if (controller.signal.aborted) {
                    return;
                }
                settle(placeholder, { kind: type.kind, name: file.name, url });
            } catch (error) {
                fail(file.name, placeholder, error);
            } finally {
                // One cancelled by a move to another item stopped counting then.
                if (uploads.delete(controller)) {
                    placeholders.delete(placeholder);
                    uploadingCount.value--;
                }
            }
        }
    }

    // A cancelled upload is the editor leaving the text: it is left as it is, and the placeholder removed once the text is
    // in an editor again.
    function fail(name: string, placeholder: string, error: unknown) {
        if (!(error instanceof AttachmentUploadError)) {
            logger.error('An attachment upload failed unexpectedly', { error });
            settle(placeholder, null);
            errors.value = [...errors.value, { name, reason: 'offline' }];
            return;
        }

        if (error.reason === 'aborted') {
            return;
        }

        settle(placeholder, null);
        errors.value = [...errors.value, { name, reason: error.reason, githubMessage: error.githubMessage }];
    }

    function abortUploads() {
        for (const controller of uploads) {
            controller.abort();
        }
    }

    function removeStale() {
        const element = options.textarea.value;
        if (!element) {
            return;
        }

        const cleaned = removeStalePlaceholders(element.value);
        if (cleaned !== element.value) {
            replaceRange(element, { start: 0, end: element.value.length, insert: cleaned });
        }
    }

    // Found by its exact text where it is now: the text around it is never touched.
    function settle(placeholder: string, result: AttachmentResult | null) {
        const element = options.textarea.value;
        if (!element) {
            return;
        }

        const edit = replacePlaceholder(element.value, placeholder, result);
        if (edit) {
            replaceRange(element, edit);
        }
    }

    // `setRangeText` writes past the undo history, which a placeholder settled in the background must not be taken
    // back through; the `input` reported after it updates the text.
    function replaceRange(element: HTMLTextAreaElement, edit: AttachmentTextEdit) {
        write(() => {
            element.setRangeText(edit.insert, edit.start, edit.end, 'preserve');
            element.dispatchEvent(new Event('input', { bubbles: true }));
        });
    }

    function write(edit: () => void) {
        writing = true;
        try {
            edit();
        } finally {
            writing = false;
        }
    }

    function takesDrag(event: DragEvent) {
        return !isOff() && (event.dataTransfer?.types.includes('Files') ?? false);
    }

    function isOff() {
        return toValue(options.disabled) === true || toValue(options.readonly) === true;
    }
}

/** A file checked and taken, waiting for its placeholder. */
interface AcceptedFile {
    readonly file: File;
    readonly type: AttachmentType;
}

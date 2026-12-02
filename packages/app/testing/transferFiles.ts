/** How files reach an element: pasted, dragged over it and held there, or dragged over it and dropped. */
export type FileTransferKind = 'paste' | 'dragOver' | 'drop';

/** What {@link transferFiles} sends, and where. */
export interface TransferFilesParams {
    readonly target: Element;
    readonly kind: FileTransferKind;
    readonly files: readonly File[];
    /** Text on the clipboard or in the drag besides the files (a browser copying an image gives both). */
    readonly text?: string;
}

/**
 * Sends `files` to `target` as the browser would, for a spec or a story's play: a `paste` event, or the drag events
 * up to the `drop`. Returns whether the last event was taken (its default prevented). Events sent by a script have no
 * default action, so a paste not taken inserts nothing.
 */
export function transferFiles(params: TransferFilesParams): boolean {
    const data = new DataTransfer();
    for (const file of params.files) {
        data.items.add(file);
    }
    if (params.text !== undefined) {
        data.setData('text/plain', params.text);
    }

    if (params.kind === 'paste') {
        const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
        params.target.dispatchEvent(event);
        return event.defaultPrevented;
    }

    const types = params.kind === 'drop' ? ['dragenter', 'dragover', 'drop'] : ['dragenter', 'dragover'];
    let taken = false;
    for (const type of types) {
        const event = new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true });
        params.target.dispatchEvent(event);
        taken = event.defaultPrevented;
    }
    return taken;
}

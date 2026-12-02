// The files githq attaches to Markdown: the types GitHub's user attachments take for images and videos, and the sizes
// past which a file is refused before anything is sent. What else GitHub refuses (a 10 MB video on the Free plan) it
// says itself when the upload is answered.

/** Whether an attachment shows as an image or plays as a video. */
export type AttachmentKind = 'image' | 'video';

/** A type githq attaches. */
export interface AttachmentType {
    /** The MIME type the file is uploaded as. */
    readonly contentType: string;
    readonly kind: AttachmentKind;
}

/** What {@link checkAttachment} reads of a file; a `File` is one. */
export type AttachmentFile = Pick<File, 'name' | 'type' | 'size'>;

/** The answer of {@link checkAttachment}: the type the file is uploaded as, or why it is refused. */
export type AttachmentCheck =
    | { readonly accepted: true; readonly type: AttachmentType }
    | { readonly accepted: false; readonly reason: AttachmentRefusal };

/** Why a file is refused: a type githq does not attach, or larger than its kind's limit. */
export type AttachmentRefusal = 'type' | 'size';

/** The largest file of each kind attached, in bytes. */
export const ATTACHMENT_MAX_BYTES: Readonly<Record<AttachmentKind, number>> = {
    image: 10 * 1024 * 1024,
    video: 100 * 1024 * 1024,
};

/** The types attached, by the file name's extension (lower case). */
const TYPES_BY_EXTENSION: ReadonlyMap<string, AttachmentType> = new Map([
    ['png', { contentType: 'image/png', kind: 'image' }],
    ['jpg', { contentType: 'image/jpeg', kind: 'image' }],
    ['jpeg', { contentType: 'image/jpeg', kind: 'image' }],
    ['gif', { contentType: 'image/gif', kind: 'image' }],
    ['webp', { contentType: 'image/webp', kind: 'image' }],
    ['svg', { contentType: 'image/svg+xml', kind: 'image' }],
    ['mp4', { contentType: 'video/mp4', kind: 'video' }],
    ['mov', { contentType: 'video/quicktime', kind: 'video' }],
    ['webm', { contentType: 'video/webm', kind: 'video' }],
]);

/** The files a file picker offers: every extension and MIME type attached, as an `<input type="file">`'s `accept`. */
export const ATTACHMENT_ACCEPT = [
    ...[...TYPES_BY_EXTENSION.keys()].map(extension => `.${extension}`),
    ...new Set([...TYPES_BY_EXTENSION.values()].map(type => type.contentType)),
].join(',');

/**
 * Whether `file` is attached, and as what: refused for a type githq does not attach or a size past its kind's limit.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function checkAttachment(file: AttachmentFile): AttachmentCheck {
    const type = readAttachmentType(file);
    if (!type) {
        return { accepted: false, reason: 'type' };
    }

    if (file.size > ATTACHMENT_MAX_BYTES[type.kind]) {
        return { accepted: false, reason: 'size' };
    }

    return { accepted: true, type };
}

/**
 * The type `file` is attached as: its MIME type when it is one attached; with no type of its own (empty, or the generic
 * `application/octet-stream` — a browser's answer for a file it does not recognise) the one of its name's extension;
 * else `null`, so a file whose own type is another one is refused whatever it is named.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function readAttachmentType(file: AttachmentFile): AttachmentType | null {
    for (const type of TYPES_BY_EXTENSION.values()) {
        if (type.contentType === file.type) {
            return type;
        }
    }

    if (file.type !== '' && file.type !== 'application/octet-stream') {
        return null;
    }

    const dot = file.name.lastIndexOf('.');
    if (dot < 0) {
        return null;
    }

    return TYPES_BY_EXTENSION.get(file.name.slice(dot + 1).toLowerCase()) ?? null;
}

import { expect, test } from 'bun:test';

import type { AttachmentCheck } from './attachmentTypes.js';
import { ATTACHMENT_MAX_BYTES, checkAttachment, readAttachmentType } from './attachmentTypes.js';

test('a type githq does not attach is refused, whatever its name or MIME type says', () => {
    const refused: AttachmentCheck = { accepted: false, reason: 'type' };
    expect(checkAttachment({ name: 'spec.pdf', type: 'application/pdf', size: 1 })).toEqual(refused);
    expect(checkAttachment({ name: 'notes.txt', type: '', size: 1 })).toEqual(refused);
    expect(checkAttachment({ name: 'README', type: '', size: 1 })).toEqual(refused);
    expect(checkAttachment({ name: 'photo.heic', type: 'image/heic', size: 1 })).toEqual(refused);
});

test("a file without a MIME type is attached as its extension's type", () => {
    const expected: AttachmentCheck = { accepted: true, type: { contentType: 'video/quicktime', kind: 'video' } };
    expect(checkAttachment({ name: 'Screen Recording.MOV', type: '', size: 1 })).toEqual(expected);
});

test("a known MIME type wins over the name's extension", () => {
    const expected: AttachmentCheck = { accepted: true, type: { contentType: 'image/webp', kind: 'image' } };
    expect(checkAttachment({ name: 'screenshot.png', type: 'image/webp', size: 1 })).toEqual(expected);
});

test("a file past its kind's limit is refused, one at the limit is not", () => {
    const tooLarge: AttachmentCheck = { accepted: false, reason: 'size' };
    const image = { name: 'shot.png', type: 'image/png' };
    const video = { name: 'clip.mp4', type: 'video/mp4' };

    expect(checkAttachment({ ...image, size: ATTACHMENT_MAX_BYTES.image }).accepted).toBe(true);
    expect(checkAttachment({ ...image, size: ATTACHMENT_MAX_BYTES.image + 1 })).toEqual(tooLarge);
    // A video is allowed more than an image.
    expect(checkAttachment({ ...video, size: ATTACHMENT_MAX_BYTES.image + 1 }).accepted).toBe(true);
    expect(checkAttachment({ ...video, size: ATTACHMENT_MAX_BYTES.video }).accepted).toBe(true);
    expect(checkAttachment({ ...video, size: ATTACHMENT_MAX_BYTES.video + 1 })).toEqual(tooLarge);
    expect(ATTACHMENT_MAX_BYTES).toEqual({ image: 10 * 1024 * 1024, video: 100 * 1024 * 1024 });
});

test('a file whose own type is another one is refused, whatever it is named', () => {
    expect(readAttachmentType({ name: 'notes.png', type: 'application/pdf', size: 1 })).toBeNull();
    expect(readAttachmentType({ name: 'clip.mov', type: 'application/octet-stream', size: 1 })).toEqual({
        contentType: 'video/quicktime',
        kind: 'video',
    });
});

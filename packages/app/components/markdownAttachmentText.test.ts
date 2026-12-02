import { expect, test } from 'bun:test';

import { makePlaceholder, removeStalePlaceholders, replacePlaceholder } from './markdownAttachmentText.js';
import type { AttachmentResult, AttachmentTextEdit } from './markdownAttachmentText.js';

const IMAGE: AttachmentResult = { kind: 'image', name: 'shot.png', url: 'https://github.com/user-attachments/a1' };
const VIDEO: AttachmentResult = { kind: 'video', name: 'demo.mp4', url: 'https://github.com/user-attachments/v1' };

test('two files of one name each get their own placeholder, and each its own result', () => {
    const first = makePlaceholder('image.png', 'Look: ');
    expect(first).toBe('![Uploading image.png…]()');
    const second = makePlaceholder('image.png', `Look: ${first} and `);
    expect(second).toBe('![Uploading image.png (2)…]()');
    const third = makePlaceholder('image.png', `${first}${second}`);
    expect(third).toBe('![Uploading image.png (3)…]()');

    // The second finishing first takes its own place, not the first's.
    const text = `a ${first} b ${second} c`;
    const afterSecond = apply(text, second, { ...IMAGE, name: 'image.png', url: 'https://x/2' });
    expect(afterSecond).toBe(`a ${first} b ![image.png](https://x/2) c`);
    expect(apply(afterSecond, first, { ...IMAGE, name: 'image.png', url: 'https://x/1' })).toBe(
        'a ![image.png](https://x/1) b ![image.png](https://x/2) c',
    );
});

test('a result replaces only its placeholder, wherever typing has moved it', () => {
    const placeholder = makePlaceholder('shot.png', '');
    const edit = replacePlaceholder(`Typed before\n${placeholder}\nand after`, placeholder, IMAGE);
    const expected: AttachmentTextEdit = {
        start: 13,
        end: 13 + placeholder.length,
        insert: `![shot.png](${IMAGE.url})`,
    };
    expect(edit).toEqual(expected);

    expect(apply(`Typed before\n${placeholder}\nand after`, placeholder, IMAGE)).toBe(
        `Typed before\n![shot.png](${IMAGE.url})\nand after`,
    );
    expect(apply(placeholder, placeholder, null)).toBe('');
    expect(apply(`one ${placeholder} two`, placeholder, null)).toBe('one  two');
});

test('a removed or edited placeholder drops its result', () => {
    const placeholder = makePlaceholder('shot.png', '');
    expect(replacePlaceholder('the user deleted it', placeholder, IMAGE)).toBeNull();
    expect(replacePlaceholder('![Uploading shot.pn…]()', placeholder, IMAGE)).toBeNull();
    expect(replacePlaceholder('![Uploading shot.png…]', placeholder, null)).toBeNull();
});

test('a video is its bare URL on a line of its own', () => {
    const placeholder = makePlaceholder('demo.mp4', '');
    expect(apply(placeholder, placeholder, VIDEO)).toBe(VIDEO.url);
    expect(apply(`See ${placeholder} here`, placeholder, VIDEO)).toBe(`See \n${VIDEO.url}\n here`);
    expect(apply(`See\n${placeholder}\nhere`, placeholder, VIDEO)).toBe(`See\n${VIDEO.url}\nhere`);
});

test("an image's name is its alternative text, brackets escaped so the Markdown holds", () => {
    const placeholder = makePlaceholder('a [draft].png', '');
    expect(apply(placeholder, placeholder, { ...IMAGE, name: 'a [draft].png' })).toBe(
        `![a \\[draft\\].png](${IMAGE.url})`,
    );
});

test('stale placeholders go, the rest of the text stays', () => {
    const text = `Intro ${makePlaceholder('a.png', '')}\n![Uploading a.png (2)…]() ![Uploading weird ] name.mov…]()\nEnd`;
    expect(removeStalePlaceholders(text)).toBe('Intro \n \nEnd');
    const untouched = '![shot](https://x/1) ![Uploading but not a placeholder](https://x) ![Uploading x…](y)';
    expect(removeStalePlaceholders(untouched)).toBe(untouched);
    expect(removeStalePlaceholders(`![Uploading mine…](https://x) ${makePlaceholder('b.png', '')}`)).toBe(
        '![Uploading mine…](https://x) ',
    );
});

/** `text` with `placeholder` settled as `result`, as the editor applies the edit. */
function apply(text: string, placeholder: string, result: AttachmentResult | null) {
    const edit = replacePlaceholder(text, placeholder, result);
    expect(edit).not.toBeNull();
    return text.slice(0, edit!.start) + edit!.insert + text.slice(edit!.end);
}

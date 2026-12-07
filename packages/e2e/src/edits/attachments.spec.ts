import { expect, test } from '../fixtures.js';
import { SAMPLE_TOKEN } from '../github/sampleViewer.js';
import { ItemViewHarness } from '../harnesses/ItemView.harness.js';
import { openMyWork } from '../myWork/openMyWork.js';

import { createSampleEditableWork } from './sampleEditableWork.js';

const ISSUE = 'Sign-in loops after the token expires';

/** A 1×1 PNG. */
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/cfMJ6QAAAABJRU5ErkJggg==',
    'base64',
);

test('an image pasted into a comment uploads to GitHub for its repository and posts as its Markdown', async ({
    page,
    github,
}) => {
    const sample = createSampleEditableWork();
    const { myWork } = await openMyWork(page, github, sample.world);
    const item = new ItemViewHarness(page);
    await myWork.row(ISSUE).click();
    await expect(item.root).toContainText('No description provided.');

    await page.keyboard.press('r');
    await item.commentBox.fill('Looks like this: ');
    const release = sample.world.holdEdits();
    // A paste as the browser sends it, as `transferFiles` in `packages/app/testing` does.
    await item.commentBox.evaluate(
        (target, bytes) => {
            const data = new DataTransfer();
            data.items.add(new File([new Uint8Array(bytes)], 'screenshot.png', { type: 'image/png' }));
            target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
        },
        [...PNG],
    );

    await expect(item.commentBox).toHaveValue('Looks like this: ![Uploading screenshot.png…]()');

    release();
    await expect.poll(() => sample.world.attachments.length).toBe(1);
    const [attachment] = sample.world.attachments;
    expect(attachment).toEqual({
        repository: 'acme/web',
        name: 'screenshot.png',
        contentType: 'image/png',
        token: SAMPLE_TOKEN,
        size: PNG.length,
        url: expect.stringMatching(/^https:\/\/github\.com\/user-attachments\/assets\//),
    });
    const body = `Looks like this: ![screenshot.png](${attachment!.url})`;
    await expect(item.commentBox).toHaveValue(body);

    await item.composerButton('Comment').click();
    await expect.poll(() => sample.world.stateOf(sample.issue).comments).toEqual([body]);
});

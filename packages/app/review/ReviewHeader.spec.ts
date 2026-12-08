import { composeStories } from '@storybook/vue3';
import { assertValue } from '@nzyme/utils/assert.js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './ReviewHeader.stories.js';
import { getStackWindows } from './utils/getStackWindows.js';

const { InAStack, OutsideAStack, StackArrivesLate, TenWide } = composeStories(stories);

/** How the header's second line fitted at one width. */
interface LineFit {
    readonly width: number;
    /** The places shown, by number. */
    readonly shown: readonly number[];
    readonly before: boolean;
    readonly after: boolean;
    readonly titleCut: boolean;
    /** From the place's end to the stepper's start. */
    readonly room: number;
}

test('as it narrows, the place shows a window of the stack one place fewer at a time, down to the open one alone, and only then is the title cut; it keeps 24 px before the controls', async () => {
    await TenWide.run();
    const frame = assertValue(document.querySelector<HTMLElement>('[tid="header-frame"]'));

    // In 2 px steps: hiding a place for a chevron saves only a square less the chevron, under 10 px with some fonts.
    const fits: LineFit[] = [];
    for (let width = 1440; width >= 700; width -= 2) {
        fits.push(await fitAt(frame, width));
    }

    const windows = getStackWindows(10, 4).map(({ start, end, before, after }) => ({
        shown: Array.from({ length: end - start }, (_, index) => start + index + 1),
        before,
        after,
    }));
    // Every step, in order, none skipped.
    const steps = fits.map(({ shown, before, after }) => ({ shown, before, after }));
    expect(steps.filter((step, index) => JSON.stringify(step) !== JSON.stringify(steps[index - 1]))).toEqual(windows);
    for (const fit of fits) {
        expect(fit.titleCut && fit.shown.length > 1, `cut at ${fit.width} with ${fit.shown.length} shown`).toBe(false);
        expect(fit.room, `room at ${fit.width}`).toBeGreaterThanOrEqual(23.5);
    }
    expect(fits.at(-1)?.titleCut).toBe(true);
});

test('a chevron is red where a hidden pull request fails, and opens the Stack tab', async () => {
    await TenWide.run();
    const frame = assertValue(document.querySelector<HTMLElement>('[tid="header-frame"]'));
    let fit = await fitAt(frame, 1440);
    for (let width = 1440; fit.shown.length > 3; width -= 10) {
        fit = await fitAt(frame, width);
    }

    // #9 fails, after the window; #2 a draft, before it.
    expect(fit.shown).toEqual([4, 5, 6]);
    // Those of the place shown, not of the places measured.
    const segments = assertValue(page.getByRole('list', { name: 'Places in the stack' }).element().parentElement);
    const before = assertValue(segments.querySelector('[tid="review-stack-before"]'));
    const after = assertValue(segments.querySelector('[tid="review-stack-after"]'));
    expect(getComputedStyle(after).color).toBe('rgb(248, 81, 73)');
    expect(getComputedStyle(before).color).toBe('rgb(101, 108, 118)');

    await userEvent.click(after);
    await userEvent.click(before);
    expect(TenWide.args.onOpenStack).toHaveBeenCalledTimes(2);
});

test('in a stack the title is its own part and the stack is named once, on line 1; outside one the stepper says where in the list', async () => {
    await InAStack.run();
    const header = page.getByRole('banner');
    await expect.element(header).toHaveTextContent(/Remove patient-linkable identifiers/);
    expect(header.element().textContent.match(/Remove patient-linkable identifiers/gu)).toHaveLength(1);
    await expect.element(header.getByText('2 / 6')).not.toBeInTheDocument();
    const current = page.getByRole('link', { name: /^2: #700 / });
    await expect.element(current).toHaveAttribute('aria-current', 'true');
    await expect.element(current).toHaveAttribute('href', '/fitloop/webapp/pull/700/files');

    await OutsideAStack.run();
    await expect.element(page.getByText('3 / 12')).toBeVisible();
});

test('a stack known only after the review opened adds its place to line 2 and moves nothing: the header keeps its height', async () => {
    await StackArrivesLate.run();
    const header = page.getByRole('banner').element();
    const title = page.getByRole('heading', { level: 1 }).element();
    const before = { header: header.getBoundingClientRect(), title: title.getBoundingClientRect() };
    await expect.element(page.getByRole('list', { name: 'Places in the stack' })).not.toBeInTheDocument();

    await userEvent.click(page.getByTestId('load-stack'));

    await expect.element(page.getByRole('list', { name: 'Places in the stack' })).toBeVisible();
    expect(header.getBoundingClientRect().height).toBe(before.header.height);
    expect(header.getBoundingClientRect().bottom).toBe(before.header.bottom);
    // Its own part now, which starts where the full title did.
    expect(title.getBoundingClientRect().left).toBe(before.title.left);
});

/** Sets the frame's width, waits for the header to measure itself, and reads its second line. */
async function fitAt(frame: HTMLElement, width: number): Promise<LineFit> {
    frame.style.width = `${width}px`;
    // The observer, the frame `fit` waits for, the render, and once more for what the render resized.
    for (let turn = 0; turn < 4; turn++) {
        await new Promise(resolve => {
            requestAnimationFrame(resolve);
        });
    }

    const list = page.getByRole('list', { name: 'Places in the stack' }).element();
    const place = assertValue(list.parentElement?.parentElement);
    const title = assertValue(frame.querySelector('h1'));
    const stepper = page.getByRole('button', { name: 'Previous pull request' }).element();
    return {
        width,
        shown: [...list.querySelectorAll(':scope > li > *')].map(square => Number(square.textContent.trim())),
        before: place.querySelector('[tid="review-stack-before"]') !== null,
        after: place.querySelector('[tid="review-stack-after"]') !== null,
        titleCut: title.scrollWidth > title.clientWidth,
        room: stepper.getBoundingClientRect().left - place.getBoundingClientRect().right,
    };
}

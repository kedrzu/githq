import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { Locator } from 'vitest/browser';

import { assert } from '@nzyme/utils/assert.js';

import * as stories from './FilterList.stories.jsx';

const { Filtered, Levels } = composeStories(stories);

test('typed text narrows the rows and Enter picks the best match at once', async () => {
    await Filtered.run();

    await expect.element(page.getByRole('textbox', { name: 'Filter fruit…' })).toHaveFocus();
    await userEvent.keyboard('ap{Enter}');
    await expect.element(page.getByTestId('picked')).toHaveTextContent('Picked: apple');
});

test('↓ moves the highlight past a disabled row, and nothing matching says so', async () => {
    await Filtered.run();

    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await expect.element(page.getByTestId('picked')).toHaveTextContent('Picked: cherry');

    await userEvent.keyboard('zzz');
    await expect.element(page.getByText('Nothing matches')).toBeVisible();
});

test('↑ on the first row lands on the last, ↓ on the last on the first, skipping a disabled last row', async () => {
    await Filtered.run();

    await userEvent.keyboard('{ArrowUp}');
    await expect.element(page.getByRole('option', { name: /Cherry/u })).toHaveAttribute('data-highlighted');
    await expect.element(page.getByRole('textbox', { name: 'Filter fruit…' })).toHaveFocus();

    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect.element(page.getByTestId('picked')).toHaveTextContent('Picked: apple');

    await userEvent.keyboard('{ArrowUp}{Enter}');
    await expect.element(page.getByTestId('picked')).toHaveTextContent('Picked: cherry');
});

test('rows shrinking out from under a resting pointer keep the best match highlighted', async () => {
    await Filtered.run();

    // The pointer rests on the last row; typing narrows the list so that it no longer reaches the pointer.
    await userEvent.hover(page.getByRole('option', { name: /Date/u }));
    await userEvent.keyboard('ap');
    await expect.element(page.getByRole('option', { name: /Apple/u })).toHaveAttribute('data-highlighted');
});

test('a finger moving over the rows highlights none of them; a mouse does', async () => {
    await Filtered.run();
    const apple = page.getByRole('option', { name: /Apple/u });
    const cherry = page.getByRole('option', { name: /Cherry/u });
    await expect.element(apple).toHaveAttribute('data-highlighted');

    cherry.element().dispatchEvent(new PointerEvent('pointermove', { pointerType: 'touch', bubbles: true }));
    await expect.element(apple).toHaveAttribute('data-highlighted');
    await expect.element(cherry).not.toHaveAttribute('data-highlighted');

    cherry.element().dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
    await expect.element(cherry).toHaveAttribute('data-highlighted');
});

test('a finger lifting off a scrolled list leaves the highlight and the scroll as they were', async () => {
    await Filtered.run();
    const apple = page.getByRole('option', { name: /Apple/u });
    await expect.element(apple).toHaveAttribute('data-highlighted');

    // A list too short for its rows, scrolled past the highlighted first row.
    const list = page.getByRole('listbox', { name: 'Fruit' }).element();
    assert(list instanceof HTMLElement);
    list.style.maxHeight = '60px';
    list.scrollTop = list.scrollHeight;
    const scrolled = list.scrollTop;
    expect(scrolled).toBeGreaterThan(0);

    // The list's root, around the filter's line and the scrolling box: where reka-ui listens for the pointer leaving.
    list.parentElement!.parentElement!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'touch' }));

    await expect.element(apple).toHaveAttribute('data-highlighted');
    expect(list.scrollTop).toBe(scrolled);
});

test.each([
    { name: 'stays on the page', remount: false, fromBelow: false },
    { name: 'mounts again', remount: true, fromBelow: false },
    { name: 'stays on the page, from below', remount: false, fromBelow: true },
    { name: 'mounts again, from below', remount: true, fromBelow: true },
])('a list coming back as it $name shows the row and the scroll it was left at', async ({ remount, fromBelow }) => {
    await Levels.run({ args: { ...Levels.args, remount, fromBelow } });
    const fruit27 = page.getByRole('option', { name: 'Fruit 27' });

    // Fruit 27 highlighted with the list scrolled to its end, past where highlighting the row from the top scrolls it.
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}');
    await expect.element(fruit27).toHaveAttribute('data-highlighted');
    const listbox = page.getByRole('listbox', { name: 'Fruit' });
    getElement(listbox).scrollTop = getElement(listbox).scrollHeight;
    const left = getElement(listbox).scrollTop;
    getElement(listbox).scrollTop = 0;
    fruit27.element().scrollIntoView({ block: 'nearest' });
    expect(getElement(listbox).scrollTop).toBeLessThan(left);
    getElement(listbox).scrollTop = left;

    await userEvent.keyboard('{Tab}');
    await expect.element(page.getByRole('listbox', { name: 'Fruit' })).not.toBeInTheDocument();
    if (remount) {
        await userEvent.click(page.getByRole('button', { name: 'Back' }));
    } else {
        await expect.element(page.getByRole('option', { name: 'Carrot' })).toBeVisible();
        await userEvent.keyboard('{Backspace}');
    }

    // Past reka-ui's own highlight of the first row.
    await expect.element(fruit27).toHaveAttribute('data-highlighted');
    await settle();
    await expect.element(fruit27).toHaveAttribute('data-highlighted');
    expect(getElement(page.getByRole('listbox', { name: 'Fruit' })).scrollTop).toBe(left);

    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByTestId('picked')).toHaveTextContent('Picked: fruit-27');

    // Typing goes back to the best match.
    await userEvent.keyboard('2');
    const best = page.getByRole('option').first();
    await expect.element(best).toHaveAttribute('data-highlighted');
    await settle();
    await expect.element(best).toHaveAttribute('data-highlighted');
    await expect.element(fruit27).not.toHaveAttribute('data-highlighted');
});

test('mobile D54: from below, a row pressed is picked and the focus stays in the filter, keeping the keyboard up', async () => {
    await Levels.run({ args: { ...Levels.args, fromBelow: true } });
    const filter = page.getByRole('textbox', { name: 'Filter fruit…' });
    await expect.element(filter).toHaveFocus();

    await userEvent.click(page.getByRole('option', { name: 'Fruit 3', exact: true }));

    await expect.element(page.getByTestId('picked')).toHaveTextContent('Picked: fruit-3');
    await expect.element(filter).toHaveFocus();
});

function getElement(locator: Locator) {
    const element = locator.element();
    assert(element instanceof HTMLElement);
    return element;
}

/** Lets every highlight the list or reka-ui schedules (ticks, timeouts, a frame) run. */
async function settle() {
    await new Promise(requestAnimationFrame);
    await new Promise(resolve => {
        setTimeout(resolve, 50);
    });
}

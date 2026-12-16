import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import * as stories from './PhoneKeyboardDock.stories.js';

const { Docked } = composeStories(stories);

test('mobile D55: with the keyboard up the dock runs on under it, what it holds right on it, and covers all of it', async () => {
    const keyboard = 300;
    const viewport = Object.assign(new EventTarget(), { height: window.innerHeight - keyboard, offsetTop: 0 });
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
    try {
        await Docked.run();
        viewport.dispatchEvent(new Event('resize'));

        const field = page.getByRole('textbox', { name: 'Comment' });
        const dock = field.element().parentElement;
        await expect.poll(() => dock && getComputedStyle(dock).paddingBottom).toBe(`${keyboard}px`);
        expect(dock?.getBoundingClientRect().bottom).toBe(window.innerHeight);
        // The field's margin under it, then the keyboard's top.
        expect(field.element().getBoundingClientRect().bottom).toBeCloseTo(window.innerHeight - keyboard - 12, 0);
        // The cover it reports: its whole height, the keyboard's part included.
        await expect
            .poll(() => Docked.args['onUpdate:cover'])
            .toHaveBeenLastCalledWith(Math.round(dock?.getBoundingClientRect().height ?? 0));
    } finally {
        Reflect.deleteProperty(window, 'visualViewport');
    }
});

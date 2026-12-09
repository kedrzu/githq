import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import * as stories from './MobileUpdatesView.stories.js';

const { AppStore } = composeStories(stories);

test("a Stable change's trailing `#N · by @login` goes on a line of its own, a `#N` in its title stays in the title", async () => {
    await AppStore.run();
    await expect.element(page.getByRole('link', { name: '#418' })).toBeVisible();

    const item = Array.from(document.querySelectorAll('li')).find(li =>
        li.textContent.startsWith('Restore the filter lost in'),
    );
    const [title, inline, trailing] = [
        item?.firstChild,
        item?.querySelector('a[href$="/412"]'),
        item?.querySelector('a[href$="/418"]'),
    ];
    const titleRange = document.createRange();
    titleRange.selectNodeContents(title!);

    const inlineBox = inline!.getBoundingClientRect();
    // On the title's line: the link, a size smaller, starts above where that line ends.
    expect(inlineBox.top).toBeLessThan(titleRange.getBoundingClientRect().bottom);
    expect(trailing!.getBoundingClientRect().top).toBeGreaterThanOrEqual(inlineBox.bottom);
});

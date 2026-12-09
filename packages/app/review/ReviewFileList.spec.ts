import { composeStories } from '@storybook/vue3-vite';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import * as stories from './ReviewFileList.stories.js';

const { Files, FindMatches, Submodules } = composeStories(stories);

test('lists the folders, then the root, then the submodules under their header, a nested one followed by its folder', async () => {
    await Submodules.run();
    const list = page.getByRole('region', { name: 'Files' }).element();

    // The rows and the labels over them, top to bottom.
    const shown = [...list.querySelectorAll('button[title], li > div')].map(element =>
        element instanceof HTMLButtonElement ? element.title : `[${element.textContent.trim()}]`,
    );
    expect(shown).toEqual(['[src/api]', 'src/api/client.ts', 'README.md', '[Submodules]', 'nzyme', 'vendor/tokens']);

    await expect.element(page.getByTitle('vendor/tokens')).toHaveTextContent(/tokens.*vendor/u);
});

test('while find has a result, the files and folders without matches are dimmed, a viewed file with matches is not, and the count comes before the threads', async () => {
    await FindMatches.run();
    const row = (path: string) => page.getByTitle(path, { exact: true }).element();
    const label = (folder: string) =>
        [...document.querySelectorAll('li > div')].find(element => element.textContent.trim() === folder)!;

    expect(getComputedStyle(row('src/api/workouts.ts')).opacity).toBe('0.5');
    expect(getComputedStyle(row('.github/workflows/e2e.yml')).opacity).toBe('0.5');
    expect(getComputedStyle(label('.github/workflows')).opacity).toBe('0.5');
    expect(getComputedStyle(label('docs')).opacity).toBe('1');

    // Viewed, with a match: not dimmed, its name in the colour of a file not viewed, its eye kept.
    const viewed = row('docs/architecture.md');
    expect(getComputedStyle(viewed).opacity).toBe('1');
    const name = (element: Element, text: string) =>
        getComputedStyle([...element.querySelectorAll('span')].find(span => span.textContent === text)!).color;
    expect(name(viewed, 'architecture.md')).toBe(name(row('docs/sync.md'), 'sync.md'));
    expect(viewed.querySelector('[aria-label="Viewed"]')).not.toBeNull();

    const counts = [...row('src/api/client.ts').querySelectorAll('[data-find], [data-threads]')];
    expect(counts.map(count => count.hasAttribute('data-find'))).toEqual([true, false]);
});

test('without a result from find nothing is dimmed and no file counts matches', async () => {
    await Files.run();

    expect(document.querySelector('[data-find]')).toBeNull();
    const opacities = [...document.querySelectorAll('button[title], li > div')].map(
        element => getComputedStyle(element).opacity,
    );
    expect(new Set(opacities)).toEqual(new Set(['1']));
});

import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './WorkflowAnnotations.stories.js';

const { Capped, FailureAndWarning, None } = composeStories(stories);

const annotations = page.getByTestId('workflow-annotation');

test('W58: a failure and a warning, each said as what it is', async () => {
    await FailureAndWarning.run();

    await expect.element(annotations.nth(0)).toHaveTextContent(/^Failure:\s*Process completed with exit code 1\.$/u);
    await expect.element(annotations.nth(1)).toHaveTextContent(/^Warning:\s*Node\.js 16 actions are deprecated/u);
    expect(annotations.elements().map(element => element.dataset.level)).toEqual(['failure', 'warning']);
});

test('W65: more than three show three and "Show 4 more", which lists them all', async () => {
    await Capped.run();

    expect(annotations.elements()).toHaveLength(3);
    await expect.element(annotations.nth(0)).toHaveTextContent(/Run summary › opens the run at its failed job/u);

    await userEvent.click(page.getByRole('button', { name: 'Show 4 more' }));

    await expect.poll(() => annotations.elements()).toHaveLength(7);
    await expect.element(page.getByRole('button', { name: /Show \d+ more/u })).not.toBeInTheDocument();
    await expect.element(annotations.nth(6)).toHaveTextContent(/Failed to save/u);
});

test('none: nothing is drawn', async () => {
    await None.run();

    await expect.element(page.getByTestId('workflow-annotations')).not.toBeInTheDocument();
});

import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import * as stories from './ItemThreadEvent.stories.js';

const { NoPerson, IssueThread, OneKindMerged, IssueEvents, OnAPhone, TheirOwnReviewRequest, Wide } =
    composeStories(stories);

test("a line no person made shows no avatar: a workflow's Status change names no one, failed checks name CI", async () => {
    await NoPerson.run();

    const status = page.getByText(/Status set to\sDone in\stasklet Roadmap by\sa\sproject workflow/u).element();
    const checks = page.getByText(/2\sof\s9\schecks failed on\se81f0a3: e2e, typecheck/u).element();
    for (const line of [status, checks]) {
        expect(line.closest('p')?.querySelector('[data-initials], img')).toBeNull();
    }

    expect(status.closest('p')?.textContent?.trim()).toMatch(/^Status set to/u);
    expect(checks.closest('p')?.textContent?.trim()).toMatch(/^CI\s*2\sof\s9\schecks/u);
});

test('a burst reads as one line, and the user assigning themselves reads as such', async () => {
    await IssueThread.run();

    await expect.element(page.getByText(/and set the type to\sBug/u)).toBeVisible();
    await expect.element(page.getByText('self-assigned this')).toBeVisible();
});

test('the person asking for their own review, or taking the request back, reads as such', async () => {
    await TheirOwnReviewRequest.run();

    await expect.element(page.getByText('requested their own review', { exact: true })).toBeVisible();
    await expect.element(page.getByText('removed their review request', { exact: true })).toBeVisible();
});

test('events of one kind in a burst merge their objects, named by their references alone', async () => {
    await OneKindMerged.run();

    const what = page.getByText(/^mentioned this in/u).element();
    expect(what.textContent?.replace(/\s+/gu, ' ')).toBe(
        'mentioned this in #14, #15, and #16 and added sub-issues #14, #15, and #16 and referenced this in commits 4a1c9e2 and 7d3b0f5',
    );
});

test('an issue closed as a duplicate of one GitHub does not name says it is a duplicate all the same', async () => {
    await IssueEvents.run();

    await expect.element(page.getByText(/^closed this as\sa\sduplicate$/u)).toBeVisible();
});

test("at the thread's widest the time follows what was done, a space after it, and the line pins nothing to its far edge", async () => {
    await Wide.run();

    const times = [...document.querySelectorAll('time')];
    expect(times.length).toBeGreaterThan(0);
    for (const time of times) {
        const what = time.previousElementSibling?.getBoundingClientRect();
        const line = time.closest('p')?.getBoundingClientRect();
        if (!what || !line) {
            throw new Error('The time is not in a line after what was done.');
        }

        // A space after it, on the same line: the line is one sentence.
        expect(time.getBoundingClientRect().left - what.right).toBeGreaterThan(0);
        expect(time.getBoundingClientRect().left - what.right).toBeLessThan(6);
        expect(time.getBoundingClientRect().top).toBeCloseTo(what.top, 0);
        expect(time.getBoundingClientRect().right).toBeLessThan(line.right - 300);
    }
});

test("on a phone a long title change wraps back to the line's start, the old title struck through, the badge at the cards' edge", async () => {
    await OnAPhone.run();
    const frame = page.getByTestId('frame').element().getBoundingClientRect();

    const from = page.getByRole('deletion').element();
    expect(from.textContent).toMatch(/^\[HLD-807\]/u);

    const line = from.closest('p');
    const avatar = line?.querySelector('[data-initials], img')?.getBoundingClientRect();
    if (!line || !avatar) {
        throw new Error('The title change is not a line with an avatar.');
    }

    // Its wrapped lines start where the avatar does, not under what was done.
    const starts = [...from.getClientRects()].map(rect => rect.left);
    expect(starts.length).toBeGreaterThan(1);
    expect(Math.min(...starts)).toBeCloseTo(avatar.left, 0);

    const badge = line.previousElementSibling?.getBoundingClientRect();
    expect(badge && badge.left - frame.left).toBeCloseTo(2, 0);
});

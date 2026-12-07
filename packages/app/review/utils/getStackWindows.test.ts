import { expect, test } from 'bun:test';

import { getStackWindows } from './getStackWindows.js';
import type { StackWindow } from './getStackWindows.js';

test('six on the second: the windows lean to the start, down to the second alone (CR190, CR191)', () => {
    expect(format(getStackWindows(6, 1))).toEqual(['1–6', '1–5›', '1–4›', '1–3›', '1–2›', '‹2›']);
});

test('ten on the fifth: odd windows centred on it, even ones leaning to the nearer start (CR192–CR194)', () => {
    expect(format(getStackWindows(10, 4))).toEqual([
        '1–10',
        '1–9›',
        '1–8›',
        '‹2–8›',
        '‹2–7›',
        '‹3–7›',
        '‹3–6›',
        '‹4–6›',
        '‹4–5›',
        '‹5›',
    ]);
});

test('nearer the end, an even window leans to the end', () => {
    expect(format(getStackWindows(10, 6))).toEqual([
        '1–10',
        '‹2–10',
        '‹3–10',
        '‹4–10',
        '‹5–10',
        '‹5–9›',
        '‹6–9›',
        '‹6–8›',
        '‹7–8›',
        '‹7›',
    ]);
});

test('on the last: every window keeps it, a chevron only before', () => {
    expect(format(getStackWindows(4, 3))).toEqual(['1–4', '‹2–4', '‹3–4', '‹4']);
});

test('a stack of one: the place alone, nothing hidden', () => {
    const only: StackWindow = { start: 0, end: 1, before: false, after: false };
    expect(getStackWindows(1, 0)).toEqual([only]);
});

/** "‹2–7›": places 2 to 7 shown (from 1), with a chevron on each side where places are hidden. */
function format(windows: readonly StackWindow[]) {
    return windows.map(({ start, end, before, after }) => {
        const shown = end - start === 1 ? `${end}` : `${start + 1}–${end}`;
        return `${before ? '‹' : ''}${shown}${after ? '›' : ''}`;
    });
}

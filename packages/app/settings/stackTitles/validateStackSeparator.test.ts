/// <reference types="bun" />
import { expect, test } from 'bun:test';

import type { StackSeparatorError } from './validateStackSeparator.js';
import { validateStackSeparator } from './validateStackSeparator.js';

const EIGHT = ['—', '–', ':', '|', '/', '>', '::', '->'];

test.each<[string, readonly string[], StackSeparatorError | null]>([
    ['-', ['—'], null],
    [' - ', ['-'], null],
    ['', [], 'empty'],
    ['   ', [], 'empty'],
    ['a\nb', [], 'lineBreak'],
    ['a\r', [], 'lineBreak'],
    ['0123456789', [], null],
    ['01234567890', [], 'tooLong'],
    ['—', ['—', '–'], 'duplicate'],
    [' — ', ['—'], null],
    ['+', EIGHT, 'tooMany'],
    ['+', EIGHT.slice(1), null],
])('%j beside %j is %j', (value, existing, error) => {
    expect(validateStackSeparator(value, existing)).toBe(error);
});

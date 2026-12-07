/// <reference types="bun" />
import { expect, test } from 'bun:test';

import { splitStackTitle } from './splitStackTitle.js';
import { DEFAULT_STACK_TITLE_CONVENTION } from './StackTitleConvention.js';

const DASHES = DEFAULT_STACK_TITLE_CONVENTION.separators;

test.each([
    ['Offline queue — Store edits locally', 'Offline queue', 'Store edits locally'],
    ['Offline queue – Store edits locally', 'Offline queue', 'Store edits locally'],
    ['Offline queue—Store edits locally', 'Offline queue', 'Store edits locally'],
    ['A — B — C', 'A', 'B — C'],
    ['A – B — C', 'A', 'B — C'],
])('"%s" splits at the default dashes into stack "%s" and own "%s"', (title, stack, own) => {
    expect(splitStackTitle(title, DASHES)).toEqual({ stack, own });
});

test.each([
    'Store edits locally',
    'Offline-queue - Store edits',
    ' — Store edits',
    'Offline queue — ',
    'Offline queue —',
])('"%s" does not split at the default dashes', title => {
    expect(splitStackTitle(title, DASHES)).toBeNull();
});

test('a separator with spaces matches only with them, case-sensitively', () => {
    expect(splitStackTitle('Queue - Replay', [' - '])).toEqual({ stack: 'Queue', own: 'Replay' });
    expect(splitStackTitle('Pre-commit hook', [' - '])).toBeNull();
    expect(splitStackTitle('Queue x Replay', [' X '])).toBeNull();
});

test('the earliest separator wins, and the longest of those starting at one place is taken whole', () => {
    expect(splitStackTitle('Queue - Replay-it', ['-', ' - '])).toEqual({ stack: 'Queue', own: 'Replay-it' });
    expect(splitStackTitle('Pre-commit - fix', [' - ', '-'])).toEqual({ stack: 'Pre', own: 'commit - fix' });
    expect(splitStackTitle('Queue :: Replay', [':', '::'])).toEqual({ stack: 'Queue', own: 'Replay' });
});

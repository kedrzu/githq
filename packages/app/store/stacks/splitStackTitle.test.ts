/// <reference types="bun" />
import { expect, test } from 'bun:test';

import { splitStackTitle } from './splitStackTitle.js';

test.each([
    ['Offline queue — Store edits locally', 'Offline queue', 'Store edits locally'],
    ['Offline queue – Store edits locally', 'Offline queue', 'Store edits locally'],
    ['Offline queue—Store edits locally', 'Offline queue', 'Store edits locally'],
    ['A — B — C', 'A', 'B — C'],
])('"%s" splits into stack "%s" and own "%s"', (title, stack, own) => {
    expect(splitStackTitle(title)).toEqual({ stack, own });
});

test.each([
    'Store edits locally',
    'Offline-queue - Store edits',
    ' — Store edits',
    'Offline queue — ',
    'Offline queue —',
])('"%s" does not split', title => {
    expect(splitStackTitle(title)).toBeNull();
});

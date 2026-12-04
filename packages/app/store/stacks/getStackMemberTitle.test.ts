/// <reference types="bun" />
import { expect, test } from 'bun:test';

import { samplePullRequest } from '@/testing/sampleItems.js';

import { getStackMemberTitle } from './getStackMemberTitle.js';

const named = { title: 'Offline queue', issueId: null, convention: true };

function titled(title: string) {
    return { ...samplePullRequest('PR_1'), title };
}

test('a pull request with the stack part shows its own part', () => {
    expect(getStackMemberTitle(named, titled('Offline queue — Store edits locally'))).toBe('Store edits locally');
});

test('a different stack part or a dash-less title stays full', () => {
    expect(getStackMemberTitle(named, titled('Sync — Retry'))).toBe('Sync — Retry');
    expect(getStackMemberTitle(named, titled('Retry on reconnect'))).toBe('Retry on reconnect');
});

test('a name not from the convention leaves every title full', () => {
    const title = 'Offline queue — Store edits locally';
    expect(getStackMemberTitle({ ...named, convention: false }, titled(title))).toBe(title);
});

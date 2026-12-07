/// <reference types="bun" />
import { expect, test } from 'bun:test';

import type { Item, ItemReviewRequest, PullRequestItem } from '@/store/ItemTypes.js';
import { sampleIssue, samplePullRequest } from '@/testing/sampleItems.js';

import type { StackDescription, StackPip, StackPullRequestPip } from './describeStack.js';
import { describeStack } from './describeStack.js';
import { findStackHolder } from './findStackHolder.js';
import { groupStacks } from './groupStacks.js';
import { DEFAULT_STACK_TITLE_CONVENTION } from './StackTitleConvention.js';
import type { StackTitleConvention } from './StackTitleConvention.js';

const DASHES = ['—', '–'];

const QUEUE_ENTRY = {
    position: 1,
    state: 'AWAITING_CHECKS',
    estimatedTimeToMerge: 720,
    enqueuedAt: '2026-11-03T00:00:00Z',
    enqueuer: 'mlaine',
} as const;

test('the name is the title of the first issue in the copy that the stack closes, by position then by order', () => {
    const issue = { ...sampleIssue('I_named'), title: 'Offline queue for booking edits' };
    const later = { ...sampleIssue('I_later'), title: 'Later issue' };
    const otherPr = samplePullRequest('PR_closed_by_mistake');

    const description = describeMembers(
        [
            pr(1, { closingIssueIds: ['I_not_in_copy', otherPr.id] }),
            pr(2, { closingIssueIds: ['I_named', 'I_later'] }),
            pr(3, { closingIssueIds: ['I_later'] }),
        ],
        { items: [issue, later, otherPr] },
    );

    expect(description.name).toEqual({
        title: 'Offline queue for booking edits',
        issueId: 'I_named',
        separators: null,
    });
});

test('with no closed issue in the copy, the name is the first pull request title, a merged one included', () => {
    const description = describeMembers(
        [
            pr(1, { title: 'Draw the key glyphs', state: 'MERGED', merged: true }),
            pr(2, { closingIssueIds: ['I_gone'] }),
        ],
        { size: 2 },
    );

    expect(description.name).toEqual({ title: 'Draw the key glyphs', issueId: null, separators: null });
});

test('the name is the stack part of the titles "Stack — Part", em or en dash, with or without spaces', () => {
    const description = describeMembers([
        pr(1, { title: 'Offline queue — Store edits locally' }),
        pr(2, { title: 'Offline queue – Replay on reconnect' }),
        pr(3, { title: 'Offline queue—Drop stale edits' }),
    ]);

    expect(description.name).toEqual({ title: 'Offline queue', issueId: null, separators: DASHES });
});

test('the convention beats the title of the issue the stack closes', () => {
    const issue = { ...sampleIssue('I_named'), title: 'Offline queue for booking edits' };

    const description = describeMembers(
        [pr(1, { title: 'Offline queue — Store', closingIssueIds: ['I_named'] }), pr(2)],
        { items: [issue] },
    );

    expect(description.name).toEqual({ title: 'Offline queue', issueId: null, separators: DASHES });
});

test('the most frequent stack part names the stack, a tie going to the earliest member', () => {
    const majority = describeMembers([
        pr(1, { title: 'Sync — One' }),
        pr(2, { title: 'Queue — Two' }),
        pr(3, { title: 'Queue — Three' }),
    ]);
    const tie = describeMembers([
        pr(1, { title: 'No convention here' }),
        pr(2, { title: 'Queue — Two' }),
        pr(3, { title: 'Sync — Three' }),
        pr(4, { title: 'Sync — Four' }),
        pr(5, { title: 'Queue — Five' }),
    ]);

    expect(majority.name.title).toBe('Queue');
    expect(tie.name.title).toBe('Queue');
});

test('the user’s separators name the stack in place of the dashes, which then no longer split', () => {
    const colon = { titleConvention: { enabled: true, separators: [':'] } };

    const named = describeMembers(
        [pr(1, { title: 'Offline queue: Store edits' }), pr(2, { title: 'Offline queue: Replay' })],
        colon,
    );
    const dashed = describeMembers(
        [pr(1, { title: 'Pre-commit — fix' }), pr(2, { title: 'Pre-commit — lint' })],
        colon,
    );

    expect(named.name).toEqual({ title: 'Offline queue', issueId: null, separators: [':'] });
    expect(dashed.name).toEqual({ title: 'Pre-commit — fix', issueId: null, separators: null });
});

test('with the convention off the issue names the stack, else the first pull request, whatever the titles', () => {
    const off = { enabled: false, separators: DASHES };
    const issue = { ...sampleIssue('I_named'), title: 'Offline queue for booking edits' };
    const members = [
        pr(1, { title: 'Offline queue — Store', closingIssueIds: ['I_named'] }),
        pr(2, { title: 'Offline queue — Replay' }),
    ];

    const byIssue = describeMembers(members, { items: [issue], titleConvention: off });
    const byTitle = describeMembers(members, { titleConvention: off });

    expect(byIssue.name).toEqual({ title: 'Offline queue for booking edits', issueId: 'I_named', separators: null });
    expect(byTitle.name).toEqual({ title: 'Offline queue — Store', issueId: null, separators: null });
});

test('every open pull request able to merge reads ready', () => {
    const description = describeMembers([
        pr(1),
        pr(2, { mergeStateStatus: 'HAS_HOOKS' }),
        pr(3, { mergeStateStatus: 'UNSTABLE' }),
    ]);

    expect(description.state).toEqual({ kind: 'ready', openCount: 3 });
    expect(pipKinds(description)).toEqual(['ready', 'ready', 'ready']);
    expect(description).toMatchObject({ size: 3, held: 3, landed: 0 });
});

test('the blocker is the first open one from the bottom that cannot merge; the ready count stops there', () => {
    const description = describeMembers(
        [
            pr(1),
            pr(2, { mergeStateStatus: 'BLOCKED', checks: { state: 'FAILURE', passing: 3, failing: 1, pending: 0 } }),
            pr(3),
            pr(4, { mergeStateStatus: 'BLOCKED' }),
        ],
        { size: 4 },
    );

    expect(description.state).toEqual({
        kind: 'held',
        readyCount: 1,
        openCount: 4,
        blocker: { number: 102, kind: 'broken', waitingForReview: false },
    });
    // A later one stays green on its own pip (D5).
    expect(pipKinds(description)).toEqual(['ready', 'broken', 'ready', 'waiting']);
});

test('a lowest open one that cannot merge blocks the whole stack, and is named', () => {
    const description = describeMembers([pr(1, { mergeStateStatus: 'BLOCKED' }), pr(2), pr(3)]);

    expect(description.state).toEqual({
        kind: 'held',
        readyCount: 0,
        openCount: 3,
        blocker: { number: 101, kind: 'waiting', waitingForReview: false },
    });
});

test('a blocker waiting for a review says so', () => {
    const description = describeMembers(
        [pr(1), pr(2, { mergeStateStatus: 'BLOCKED', reviewDecision: 'REVIEW_REQUIRED' })],
        {
            size: 2,
        },
    );

    expect(description.state).toEqual({
        kind: 'held',
        readyCount: 1,
        openCount: 2,
        blocker: { number: 102, kind: 'waiting', waitingForReview: true },
    });
});

test('a draft blocks what comes after it, and the blocker says it is a draft', () => {
    const description = describeMembers([pr(1), pr(2, { isDraft: true, mergeStateStatus: 'DRAFT' }), pr(3)]);

    expect(description.state).toEqual({
        kind: 'held',
        readyCount: 1,
        openCount: 3,
        blocker: { number: 102, kind: 'draft', waitingForReview: false },
    });
    expect(pipKinds(description)).toEqual(['ready', 'draft', 'ready']);
});

test('SP14: its first open pull request in a merge queue reads as the group’s place, past what landed, never ready', () => {
    const first = { ...QUEUE_ENTRY, position: 2 };
    const description = describeMembers([
        pr(1, { state: 'MERGED', merged: true }),
        pr(2, { mergeQueueEntry: first }),
        pr(3, { mergeQueueEntry: { ...QUEUE_ENTRY, position: 3 } }),
    ]);

    expect(description.state).toEqual({ kind: 'queued', entry: first });
    expect(description.landed).toBe(1);
});

test('a partly merged stack counts what landed and is ready from the lowest open one', () => {
    const description = describeMembers([
        pr(1, { state: 'MERGED', merged: true }),
        pr(2, { mergeStateStatus: 'BLOCKED', checks: { state: 'PENDING', passing: 1, failing: 0, pending: 2 } }),
        pr(3),
    ]);

    expect(description.landed).toBe(1);
    expect(description.state).toEqual({
        kind: 'held',
        readyCount: 0,
        openCount: 2,
        blocker: { number: 102, kind: 'moving', waitingForReview: false },
    });
    expect(pipKinds(description)).toEqual(['merged', 'moving', 'ready']);
});

test('fewer pull requests in the copy than the size never reads ready, and the missing places are pips', () => {
    const description = describeMembers([pr(1), pr(3)], { size: 4 });

    expect(description.state).toEqual({ kind: 'incomplete' });
    expect(description).toMatchObject({ size: 4, held: 2 });
    // Pale, no green (D7, SP14).
    expect(description.pips.map(pipLabel)).toEqual(['waiting', 'missing 2', 'waiting', 'missing 4']);
});

test('an incomplete copy draws every pip it holds pale, whatever their own states', () => {
    const description = describeMembers(
        [
            pr(1, { state: 'MERGED', merged: true }),
            pr(2, { checks: { state: 'FAILURE', passing: 0, failing: 1, pending: 0 } }),
        ],
        { size: 3 },
    );

    expect(description.pips.map(pipLabel)).toEqual(['waiting', 'waiting', 'missing 3']);
});

test('an incomplete copy goes before needing a rebase or being merged', () => {
    expect(describeMembers([pr(1), pr(2, { behindBase: true })], { size: 3 }).state).toEqual({ kind: 'incomplete' });
    expect(describeMembers([pr(1, { state: 'MERGED', merged: true })], { size: 2 }).state).toEqual({
        kind: 'incomplete',
    });

    const merged = describeMembers(
        [pr(1, { state: 'MERGED', merged: true }), pr(2, { state: 'MERGED', merged: true })],
        {
            size: 2,
        },
    );
    expect(merged.state).toEqual({ kind: 'merged', count: 2 });
    expect(merged.landed).toBe(2);
    expect(pipKinds(merged)).toEqual(['merged', 'merged']);
});

test('pull requests being merged read being merged on their pips and the state, never merged (D3, SP7)', () => {
    const description = describeMembers([pr(1, { merging: 'SQUASH' }), pr(2, { merging: 'SQUASH' }), pr(3)]);

    expect(description.state).toEqual({ kind: 'merging', goingCount: 2 });
    expect(pipKinds(description)).toEqual(['merging', 'merging', 'ready']);
    expect(description.landed).toBe(0);
});

test('being merged goes before needing a rebase, and its pips stay being merged', () => {
    const description = describeMembers([pr(1, { merging: 'MERGE' }), pr(2, { merging: 'MERGE', behindBase: true })], {
        size: 2,
    });

    expect(description.state).toEqual({ kind: 'merging', goingCount: 2 });
    expect(pipKinds(description)).toEqual(['merging', 'merging']);
});

test('once GitHub confirms, the pips are merged and the stack reads merged with how many landed (SP8)', () => {
    const merged = { state: 'MERGED', merged: true } as const;
    const description = describeMembers([pr(1, merged), pr(2, merged), pr(3, merged)]);

    expect(description.state).toEqual({ kind: 'merged', count: 3 });
    expect(pipKinds(description)).toEqual(['merged', 'merged', 'merged']);
});

test('an open one above the lowest open one behind its base needs a rebase, and every open pip is amber (D21)', () => {
    const description = describeMembers([
        pr(1, { state: 'MERGED', merged: true }),
        pr(2),
        pr(3, { behindBase: true }),
        pr(4, { behindBase: true }),
    ]);

    expect(description.state).toEqual({ kind: 'needsRebase', behindNumber: 103 });
    expect(pipKinds(description)).toEqual(['merged', 'moving', 'moving', 'moving']);
});

test('the lowest open one behind its base alone does not need a rebase', () => {
    const description = describeMembers([pr(1, { state: 'MERGED', merged: true }), pr(2, { behindBase: true }), pr(3)]);

    expect(description.state).toEqual({ kind: 'ready', openCount: 2 });
    expect(pipKinds(description)).toEqual(['merged', 'ready', 'ready']);
});

test('a closed one with open ones after it names itself and how many are stuck', () => {
    const description = describeMembers(
        [pr(1, { state: 'MERGED', merged: true }), pr(2, { state: 'CLOSED' }), pr(3), pr(4)],
        { size: 4 },
    );

    expect(description.state).toEqual({ kind: 'closedInside', closedNumber: 102, stuckCount: 2 });
    expect(pipKinds(description)).toEqual(['merged', 'closed', 'ready', 'ready']);
});

test('a closed one at the top does not hold the open ones before it', () => {
    const description = describeMembers([pr(1), pr(2), pr(3, { state: 'CLOSED' })]);

    expect(description.state).toEqual({ kind: 'ready', openCount: 2 });
});

test('SK2: the entry and the merge panel read the same holder: a closed last one holds nothing, a closed one before open ones does, wherever it is', () => {
    const held = (...members: PullRequestItem[]) => {
        const { pips } = describeMembers(members);
        return findStackHolder(pips.filter((pip): pip is StackPullRequestPip => pip.kind !== 'missing'));
    };

    expect(held(pr(1), pr(2), pr(3, { state: 'CLOSED' }))).toEqual({ canLand: 2, holder: null });
    expect(held(pr(1), pr(2, { state: 'CLOSED' }), pr(3))).toMatchObject({
        canLand: 1,
        holder: { kind: 'closed', pullRequest: { number: 102 } },
    });
    expect(held(pr(1, { state: 'CLOSED' }), pr(2), pr(3))).toMatchObject({
        canLand: 0,
        holder: { kind: 'closed', pullRequest: { number: 101 } },
    });
    expect(held(pr(1, { state: 'MERGED', merged: true }), pr(2, { isDraft: true }), pr(3))).toMatchObject({
        canLand: 0,
        holder: { kind: 'draft', pullRequest: { number: 102 } },
    });
});

test('a stack with nothing open and not all merged reads closed', () => {
    const description = describeMembers([pr(1, { state: 'MERGED', merged: true }), pr(2, { state: 'CLOSED' })], {
        size: 2,
    });

    expect(description.state).toEqual({ kind: 'closed' });
});

test("someone else's stack says on how many open ones the viewer's review is asked, how many are ready and what stops it", () => {
    const asked: ItemReviewRequest[] = [{ kind: 'user', login: 'me' }];
    const team: ItemReviewRequest[] = [{ kind: 'team', slug: 'web', name: 'Web' }];
    const description = describeMembers(
        [
            pr(1, { reviewRequests: asked }),
            pr(2, { isDraft: true, mergeStateStatus: 'DRAFT', reviewRequests: team }),
            pr(3, { mergeStateStatus: 'BLOCKED', reviewRequests: asked }),
            pr(4, { mergeStateStatus: 'BLOCKED' }),
        ],
        { size: 4, viewer: 'me' },
    );

    expect(description.state).toEqual({
        kind: 'reviewRequested',
        requestedCount: 2,
        openCount: 4,
        readyCount: 1,
        blocker: { number: 102, kind: 'draft', waitingForReview: false },
    });
});

test("the viewer's own stack never reads as asking for their review", () => {
    const description = describeMembers(
        [pr(1, { author: { login: 'me', avatarUrl: '' } }), pr(2, { reviewRequests: [{ kind: 'user', login: 'me' }] })],
        { size: 2, viewer: 'me' },
    );

    expect(description.state).toEqual({ kind: 'ready', openCount: 2 });
});

test('a review request yields to a stack that needs a rebase', () => {
    const description = describeMembers(
        [pr(1), pr(2, { behindBase: true, reviewRequests: [{ kind: 'user', login: 'me' }] })],
        { size: 2, viewer: 'me' },
    );

    expect(description.state).toEqual({ kind: 'needsRebase', behindNumber: 102 });
});

test('the updated time is the latest of its pull requests', () => {
    const description = describeMembers([
        pr(1, { updatedAt: '2026-10-20T10:00:00Z' }),
        pr(2, { updatedAt: '2026-10-29T08:00:00Z' }),
        pr(3, { updatedAt: '2026-10-25T10:00:00Z' }),
    ]);

    expect(description.updatedAt).toBe('2026-10-29T08:00:00Z');
});

/** What a test describes a stack with. */
interface DescribeOptions {
    readonly size?: number;
    readonly viewer?: string;
    readonly items?: readonly Item[];
    readonly titleConvention?: StackTitleConvention;
}

function describeMembers(members: readonly PullRequestItem[], options: DescribeOptions = {}): StackDescription {
    const size = options.size ?? 3;
    const sized = members.map(member => ({
        ...member,
        stack: { id: 'S_1', number: 7, size, position: member.number - 100 },
    }));
    const stack = groupStacks(sized).get('S_1');
    if (!stack) {
        throw new Error('No stack');
    }

    const items = new Map((options.items ?? []).map(item => [item.id, item]));
    return describeStack({
        stack,
        viewerLogin: options.viewer ?? 'octocat',
        getItem: id => items.get(id),
        titleConvention: options.titleConvention ?? DEFAULT_STACK_TITLE_CONVENTION,
    });
}

/** The pull request at a position of the stack: #101 is first. */
function pr(position: number, overrides: Partial<PullRequestItem> = {}): PullRequestItem {
    return { ...samplePullRequest(`PR_${position}`), number: 100 + position, ...overrides };
}

function pipKinds(description: StackDescription): string[] {
    return description.pips.map(pip => pip.kind);
}

function pipLabel(pip: StackPip): string {
    return pip.kind === 'missing' ? `missing ${pip.position}` : pip.kind;
}

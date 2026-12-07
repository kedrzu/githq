import { useContainer } from '@nzyme/vue-ioc/useContainer.js';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { defineComponent, h } from 'vue';

import { DEFAULT_STACK_TITLE_CONVENTION } from '@/store/stacks/StackTitleConvention.js';
import { D1_ITEMS, D1_MEMBERSHIP, sampleMembership, SAMPLE_NOW, sampleMyWork } from '@/testing/sampleMyWork.js';
import {
    STACK_UNDER_ISSUE_ITEMS,
    STACK_UNDER_ISSUE_MEMBERSHIP,
    STACKED_MY_WORK_ITEMS,
    STACKED_MY_WORK_MEMBERSHIP,
    TWO_STACKS_UNDER_ISSUE_ITEMS,
    TWO_STACKS_UNDER_ISSUE_MEMBERSHIP,
} from '@/testing/sampleStacks.js';
import { SAMPLE_VIEWER } from '@/testing/sampleViewer.js';
import { setIndexedDbPersistence } from '@/testing/setIndexedDbPersistence.js';
import { withPhoneLayout } from '@/testing/withPhoneLayout.js';

import MyWorkView from './MyWorkView.vue';
import { MY_WORK_VIEW_DEFAULTS } from './myWorkViewOptions.js';

const meta = {
    component: MyWorkView,
    // The desktop's, whatever the width; the phone's stories say so.
    decorators: [withPhoneLayout(false)],
    args: {
        work: sampleMyWork(D1_ITEMS, D1_MEMBERSHIP, 'all'),
        group: null,
        viewerLogin: SAMPLE_VIEWER.login,
        getStackTitleConvention: () => DEFAULT_STACK_TITLE_CONVENTION,
        now: SAMPLE_NOW,
        waitingCount: 0,
        filter: 'all',
        selectedId: null,
        'onUpdate:filter': fn(),
        'onUpdate:selectedId': fn(),
    },
    // As tall as the window, like in the app.
    render: args => ({
        components: { MyWorkView },
        setup: () => ({ args }),
        template: '<div style="display: flex; height: 100vh"><MyWorkView v-bind="args" /></div>',
    }),
} satisfies Meta<typeof MyWorkView>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * D1: every group, every kind of row — a review asked, checks running, failing and sent back, approved and ready
 * ("Open on GitHub"), waiting for review, a draft; the project "Status" with "+1"; labels; a pull request nested
 * under the issue it closes, which is selected.
 */
export const AllGroups: Story = { args: { selectedId: 'I_1187' } };

/** "Needs me": reviews asked, my pull requests that need me, assigned issues; no mentions. */
export const NeedsMe: Story = { args: { filter: 'needsMe', work: sampleMyWork(D1_ITEMS, D1_MEMBERSHIP, 'needsMe') } };

/** Narrowed to one group from the sidebar. */
export const OneGroup: Story = { args: { group: 'authored' } };

/** K4: nothing on the user's plate, across the repositories they track — a good state. */
export const NothingOnYourPlate: Story = {
    args: {
        work: sampleMyWork([], sampleMembership({}), 'all'),
        trackedRepositories: ['kedrzu/githq', 'kedrzu/skills', 'skyline-labs/api', 'skyline-labs/portal'],
    },
};

/** K5: nothing needs the user, but two of their pull requests wait on others; the empty state points there. */
export const NothingNeedsYou: Story = {
    args: { filter: 'needsMe', work: sampleMyWork([], sampleMembership({}), 'needsMe'), waitingCount: 2 },
};

/** Nothing waits on others. */
export const NothingWaiting: Story = {
    args: { filter: 'waitingOnOthers', work: sampleMyWork([], sampleMembership({}), 'waitingOnOthers') },
};

/** ES12, D15: narrowed to a group in and empty: names the group and offers the rest of My work, counting nothing. */
export const GroupEmpty: Story = {
    args: {
        group: 'mentioned',
        work: sampleMyWork(D1_ITEMS, { ...D1_MEMBERSHIP, mentioned: new Set() }, 'all'),
        onShowAll: fn(),
    },
    play: async ({ args, canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('heading', { name: /^Nothing\sin\sMentioned,\sfor\snow$/u })).toBeVisible();
        await expect(canvas.queryByText('Nothing here.')).toBeNull();
        await userEvent.click(canvas.getByRole('button', { name: /^Show\sall\sof\sMy\swork$/u }));
        await expect(args.onShowAll).toHaveBeenCalledOnce();
    },
};

/** The same on the board: no column standing for a group that says nothing else. */
export const GroupEmptyOnBoard: Story = {
    args: {
        ...GroupEmpty.args,
        options: { ...MY_WORK_VIEW_DEFAULTS, layout: 'board' },
    },
    play: async ({ canvasElement }) => {
        await expect(
            within(canvasElement).getByRole('heading', { name: /^Nothing\sin\sMentioned,\sfor\snow$/u }),
        ).toBeVisible();
    },
};

/** ES11: under a filter the narrowed group shows nothing: clearing the filter keeps the group. */
export const GroupHiddenByFilter: Story = {
    args: {
        group: 'mentioned',
        filter: 'needsMe',
        work: sampleMyWork([], sampleMembership({}), 'needsMe'),
    },
    play: async ({ args, canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('heading', { name: /^Nothing\sin\sMentioned,\sfor\snow$/u })).toBeVisible();
        await expect(canvas.queryByRole('button', { name: /^Show\sall\sof\sMy\swork$/u })).toBeNull();
        await userEvent.click(canvas.getByRole('button', { name: /^Clear\sfilter$/u }));
        await expect(args['onUpdate:filter']).toHaveBeenCalledWith('all');
    },
};

/** ES13: offline before anything arrived: why, instead of ghosts that would spin forever (D6). */
export const OfflineNothingArrived: Story = {
    args: { work: sampleMyWork([], {}, 'all'), cantBeRead: { kind: 'offline' } },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('heading', { name: "You're offline" })).toBeVisible();
        await expect(canvas.getByText(/your\swork\shasn't\sarrived\syet/u)).toBeVisible();
    },
};

/** D12: the allowance ran out before anything arrived: it says until when. */
export const PausedNothingArrived: Story = {
    args: { work: sampleMyWork([], {}, 'all'), cantBeRead: { kind: 'paused', until: SAMPLE_NOW + 600_000 } },
};

/** D12: GitHub fails before anything arrived: "Try again" asks at once. */
export const FailingNothingArrived: Story = {
    args: {
        work: sampleMyWork([], {}, 'all'),
        cantBeRead: { kind: 'failing', retry: fn(() => Promise.resolve()) },
    },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByRole('heading', { name: "GitHub isn't answering" })).toBeVisible();
    },
};

/** D6, G: with rows on screen, a group that can't arrive now says why in a short note instead of ghosts that would spin forever. */
export const OfflineSomeArrived: Story = {
    args: {
        work: sampleMyWork(D1_ITEMS, { authored: D1_MEMBERSHIP.authored }, 'all'),
        cantBeRead: { kind: 'offline' },
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.queryByRole('heading', { name: "You're offline" })).toBeNull();
        await expect(canvas.getByRole('region', { name: /^My\spull\srequests$/u })).toBeVisible();
        const assigned = canvas.getByRole('region', { name: /^Assigned\sto\sme$/u });
        await expect(within(assigned).getByText("Offline. Fills in when you're back.")).toBeVisible();
        await expect(within(assigned).queryByText('Still arriving from GitHub')).toBeNull();
    },
};

/** D6, G: on the board, a column that can't arrive now says why under its head, instead of ghost cards. */
export const PausedSomeArrivedOnBoard: Story = {
    args: {
        work: sampleMyWork(D1_ITEMS, { authored: D1_MEMBERSHIP.authored }, 'all'),
        cantBeRead: { kind: 'paused', until: SAMPLE_NOW + 600_000 },
        options: { ...MY_WORK_VIEW_DEFAULTS, layout: 'board' },
    },
    play: async ({ canvasElement }) => {
        const assigned = within(canvasElement).getByRole('region', { name: /^Assigned\sto\sme$/u });
        await expect(within(assigned).getByText(/^Refresh\spaused\./u)).toBeVisible();
        await expect(within(assigned).queryByText('Still arriving from GitHub')).toBeNull();
    },
};

/** D6: nothing shown and offline with a group still on its way: the note, though another group is in and empty. */
export const OfflineArrivedEmpty: Story = {
    args: { work: sampleMyWork([], { authored: new Set() }, 'all'), cantBeRead: { kind: 'offline' } },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByRole('heading', { name: "You're offline" })).toBeVisible();
    },
};

/** D6: everything in, nothing there: a cause doesn't change what is known. */
export const OfflineNothingOnYourPlate: Story = {
    args: { work: sampleMyWork([], sampleMembership({}), 'all'), cantBeRead: { kind: 'offline' } },
    play: async ({ canvasElement }) => {
        await expect(
            within(canvasElement).getByRole('heading', { name: /^Inbox\szero\.\sSavour\sit\.$/u }),
        ).toBeVisible();
    },
};

/** G16: the first download is under way and no search has answered: a full screen of ghosts. */
export const StillArriving: Story = { args: { work: sampleMyWork([], {}, 'all') } };

/** G17: two searches have answered — their groups are listed and usable — and the other two show their ghosts. */
export const PartlyArrived: Story = {
    args: {
        work: sampleMyWork(
            D1_ITEMS,
            { reviewRequested: D1_MEMBERSHIP.reviewRequested, authored: D1_MEMBERSHIP.authored },
            'all',
        ),
    },
};

/** E2: three items selected together (`x`); an edit GitHub refused is said in its row for a moment. */
export const Selection: Story = {
    args: {
        selectedId: 'PR_15',
        checkedIds: ['PR_482', 'PR_1203', 'PR_15'],
        undone: new Map([['I_1187', '“regression” label undone']]),
    },
};

/** D9: my work as a board — a column per group, the pull request closing an assigned issue a smaller card under it. */
export const Board: Story = {
    args: { selectedId: 'I_1187', options: { ...MY_WORK_VIEW_DEFAULTS, layout: 'board' } },
};

/** D6: grouped by repository — the tracked ones in the sidebar's order, rows named by number, then the others. */
export const ByRepository: Story = {
    args: {
        selectedId: 'I_1187',
        trackedRepositories: ['kedrzu/githq', 'kedrzu/skills', 'skyline-labs/portal', 'skyline-labs/api'],
        options: { ...MY_WORK_VIEW_DEFAULTS, grouping: 'repository' },
    },
};

/** Grouped by status: "Needs me" and "Waiting on others" as their filters keep them, rows named in full. */
export const ByStatus: Story = {
    args: { selectedId: 'I_1187', options: { ...MY_WORK_VIEW_DEFAULTS, grouping: 'status' } },
};

/** Grouped by who opened each row, by login, the pull request closing an assigned issue still under it. */
export const ByAuthor: Story = {
    args: { selectedId: 'I_1187', options: { ...MY_WORK_VIEW_DEFAULTS, grouping: 'author' } },
};

/**
 * SP1: stacks, each one entry in the first reason any of its pull requests has — someone else's asking the user's review
 * on two of its four ("Your review on 2 of 4"), the user's own with its third failing.
 */
export const Stacks: Story = {
    args: { work: sampleMyWork(STACKED_MY_WORK_ITEMS, STACKED_MY_WORK_MEMBERSHIP, 'all') },
};

/** SP26 in my work: each stack one card, whole, in the first reason any of its pull requests has (D3). */
export const StacksOnBoard: Story = {
    args: {
        work: sampleMyWork(STACKED_MY_WORK_ITEMS, STACKED_MY_WORK_MEMBERSHIP, 'all'),
        options: { ...MY_WORK_VIEW_DEFAULTS, layout: 'board' },
    },
};

/** Stacks grouped by repository: each entry whole in its repository's group. */
export const StacksByRepository: Story = {
    args: {
        work: sampleMyWork(STACKED_MY_WORK_ITEMS, STACKED_MY_WORK_MEMBERSHIP, 'all'),
        trackedRepositories: ['fitloop/webapp', 'fitloop/api'],
        options: { ...MY_WORK_VIEW_DEFAULTS, grouping: 'repository' },
    },
};

/**
 * SP21: the user's stack closing an assigned issue sits under it, whole, folded — the issue reads as any other with the
 * stack's chevron, pips and state added (stacked PRs D12). Enter on it opens the issue.
 */
export const StackUnderIssueFolded: Story = {
    args: { selectedId: 'I_12', work: sampleMyWork(STACK_UNDER_ISSUE_ITEMS, STACK_UNDER_ISSUE_MEMBERSHIP, 'all') },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('Background sync with conditional requests')).toBeVisible();
        await expect(canvas.getByRole('button', { name: 'Expand the stack' })).toBeVisible();
        await expect(canvas.queryByText('Sync: move the loop into a worker')).toBeNull();
    },
};

/** SP20: the same, expanded — the stack's pull requests are the issue's rows, on a rail; there is no third level. */
export const StackUnderIssue: Story = {
    args: StackUnderIssueFolded.args,
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'Expand the stack' }));
        await expect(canvas.getByText('Sync: move the loop into a worker')).toBeVisible();
        await expect(canvas.getByText('Sync: pause when the allowance runs out')).toBeVisible();
    },
};

/**
 * SP22: two stacks under one issue — each gets a header of its own one step in, its rows on a rail below it; the first
 * expanded, the second folded (D23).
 */
export const TwoStacksUnderIssue: Story = {
    args: {
        selectedId: 'I_12',
        work: sampleMyWork(TWO_STACKS_UNDER_ISSUE_ITEMS, TWO_STACKS_UNDER_ISSUE_MEMBERSHIP, 'all'),
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const [first] = canvas.getAllByRole('button', { name: 'Expand the stack' });
        await userEvent.click(first ?? canvasElement);
        await expect(canvas.getByText('Sync: read conditional requests first')).toBeVisible();
        await expect(canvas.getByText('Fail over to the second provider')).toBeVisible();
        await expect(canvas.queryByText('Part 2 of S_failover')).toBeNull();
    },
};

/** D12 on the board: the stack's card a smaller card under the issue's, as a pull request closing it. */
export const StackUnderIssueOnBoard: Story = {
    args: {
        selectedId: 'I_12',
        work: sampleMyWork(STACK_UNDER_ISSUE_ITEMS, STACK_UNDER_ISSUE_MEMBERSHIP, 'all'),
        options: { ...MY_WORK_VIEW_DEFAULTS, layout: 'board' },
    },
};

/** CR33: the viewer's draft review in the row's second line, in place of its other state. */
export const DraftReview: Story = {
    args: {
        work: sampleMyWork(
            D1_ITEMS.map(item =>
                item.kind === 'pullRequest' && item.id === 'PR_477'
                    ? { ...item, pendingReview: { id: 'PRR_1', commentCount: 3, createdAt: '2026-11-01T10:00:00Z' } }
                    : item,
            ),
            D1_MEMBERSHIP,
            'all',
        ),
    },
};

/**
 * On a phone (mobile MB32): the phone's top bar — places, "My work" and the display options — and under it the filters
 * in a strip, each with how many rows it shows (mobile D23).
 */
export const Phone: Story = { decorators: [withPhoneLayout(true)] };

/**
 * Mobile D28, MB117: selecting several on a phone — the top bar "× 3 selected" and the options, a checkbox at each row's
 * left, the three checked a rounded surface in the accent's outline. The rows have actions (a context menu), and the
 * selection's are the command menu's (nothing drawn).
 */
export const PhoneSelecting: Story = {
    args: { checkedIds: ['I_1187', 'PR_1203', 'PR_15'] },
    decorators: [
        withPhoneLayout(true),
        // The rows' actions read the local copy.
        story => {
            const Story = story();
            return defineComponent({
                setup() {
                    setIndexedDbPersistence(useContainer());
                    return () => h(Story);
                },
            });
        },
    ],
    render: args => ({
        components: { MyWorkView },
        setup: () => ({ args }),
        template: `<div style="display: flex; height: 100vh">
            <MyWorkView v-bind="args">
                <template #selection />
                <template #contextMenu />
            </MyWorkView>
        </div>`,
    }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(await canvas.findByRole('heading', { name: '3 selected' })).toBeVisible();
        await expect(canvas.getAllByRole('checkbox', { checked: true })).toHaveLength(3);
    },
};

/** MB89: on a phone, filtered to "Needs me". */
export const PhoneNeedsMe: Story = { ...NeedsMe, decorators: [withPhoneLayout(true)] };

/** A board kept in the options is drawn on a phone as the list, the groups as they would be its columns (mobile D9). */
export const PhoneBoardAsList: Story = {
    args: { options: { ...MY_WORK_VIEW_DEFAULTS, layout: 'board' } },
    decorators: [withPhoneLayout(true)],
    play: async ({ canvasElement }) => {
        // A list's group heads collapse their group; a board's column heads don't.
        await expect(within(canvasElement).getByRole('button', { name: /^Review\srequested\s\d+$/u })).toHaveAttribute(
            'aria-expanded',
            'true',
        );
    },
};

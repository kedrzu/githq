import type { ListStack } from '@/lists/ListTypes.js';
import type { ItemRepository, PullRequestItem } from '@/store/ItemTypes.js';
import { describeStack } from '@/store/stacks/describeStack.js';
import type { StackTitleConvention } from '@/store/stacks/StackTitleConvention.js';

/** The preview's author, who is also its viewer: no row shows a face, and nothing asks for their review. */
export const PREVIEW_LOGIN = 'preview';

const STACK_ID = 'stack-title-preview';
const AGE = 5 * 60_000;

const REPOSITORY: ItemRepository = {
    nameWithOwner: 'fitloop/mobile',
    owner: 'fitloop',
    isPrivate: false,
    viewerPermission: 'WRITE',
};

/** What the preview of stack titles is built from. */
export interface BuildPreviewStackParams {
    /** The titles of its two pull requests, first to last. */
    readonly titles: readonly [string, string];
    readonly convention: StackTitleConvention;
    /** Epoch ms its pull requests' age is counted to: they changed 5 minutes before. */
    readonly now: number;
}

/**
 * The stack Settings' preview shows (T32): two open pull requests of `fitloop/mobile`, the first approved and ready to
 * merge, the second waiting for review, named as a list would name them under `convention`.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function buildPreviewStack(params: BuildPreviewStackParams): ListStack {
    const updatedAt = new Date(params.now - AGE).toISOString();
    const [firstTitle, secondTitle] = params.titles;
    const first: PullRequestItem = {
        ...buildPullRequest({ number: 1286, position: 1, title: firstTitle, updatedAt }),
        reviewDecision: 'APPROVED',
        mergeStateStatus: 'CLEAN',
        additions: 142,
        deletions: 20,
    };
    const second: PullRequestItem = {
        ...buildPullRequest({ number: 1287, position: 2, title: secondTitle, updatedAt }),
        reviewDecision: 'REVIEW_REQUIRED',
        mergeStateStatus: 'BLOCKED',
        additions: 72,
        deletions: 18,
    };
    const members = [first, second];

    return {
        id: STACK_ID,
        description: describeStack({
            stack: { id: STACK_ID, number: 1, size: members.length, members },
            viewerLogin: PREVIEW_LOGIN,
            getItem: () => undefined,
            titleConvention: params.convention,
        }),
        open: second.id,
        pullRequests: members,
    };
}

interface BuildPullRequestParams {
    readonly number: number;
    readonly position: number;
    readonly title: string;
    readonly updatedAt: string;
}

function buildPullRequest(params: BuildPullRequestParams): PullRequestItem {
    const id = `${STACK_ID}-${params.position}`;
    return {
        kind: 'pullRequest',
        id,
        url: `https://github.com/${REPOSITORY.nameWithOwner}/pull/${params.number}`,
        number: params.number,
        title: params.title,
        state: 'OPEN',
        isDraft: false,
        merged: false,
        createdAt: params.updatedAt,
        updatedAt: params.updatedAt,
        closedAt: null,
        author: { login: PREVIEW_LOGIN, avatarUrl: '' },
        assignees: [],
        labels: [],
        milestone: null,
        commentCount: 0,
        repository: REPOSITORY,
        projects: [],
        additions: 0,
        deletions: 0,
        changedFiles: 1,
        headRefName: `offline-queue-${params.position}`,
        baseRefName: params.position === 1 ? 'main' : `offline-queue-${params.position - 1}`,
        closingIssueIds: [],
        reviewDecision: null,
        mergeable: 'MERGEABLE',
        mergeStateStatus: 'CLEAN',
        headRefOid: `${id}-head`,
        checks: null,
        reviewRequests: [],
        latestReviews: [],
        pendingReview: null,
        stack: { id: STACK_ID, number: 1, size: 2, position: params.position },
        behindBase: false,
        headRefId: `${id}-ref`,
        isCrossRepository: false,
        viewerCanDeleteHeadRef: false,
        isMergeQueueEnabled: false,
        mergeQueueEntry: null,
        autoMerge: null,
    };
}

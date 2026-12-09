import type { PullRequestCheckFieldsFragment } from '@githq/github/generated.gen.js';

import type { ItemCheck } from './ItemDetailTypes.js';
import { latestChecks } from './latestChecks.js';
import { toItemCheck } from './toItemCheck.js';

/** A rollup's page of checks, as a pull request's details and a commit's checks read it. */
export interface CheckPage {
    readonly totalCount: number;
    readonly nodes?: readonly (PullRequestCheckFieldsFragment | null)[] | null;
}

/** The checks a commit's list shows, and how many there are past the page. */
export interface CheckList {
    readonly checks: ItemCheck[];
    readonly checkCount: number;
}

/**
 * A rollup's page as a list shows it, each check once (`latestChecks`). The count leaves out the older runs dropped, so
 * they are not taken for more checks past the page.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function toCheckList(page: CheckPage | null | undefined): CheckList {
    const nodes = page?.nodes ?? [];
    const contexts = latestChecks(nodes);
    return {
        checks: contexts.map(toItemCheck),
        // A `null` node is a check GitHub has but did not give: it still counts.
        checkCount: (page?.totalCount ?? 0) - (nodes.filter(node => node !== null).length - contexts.length),
    };
}

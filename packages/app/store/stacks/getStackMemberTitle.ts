import type { PullRequestItem } from '@/store/ItemTypes.js';

import type { StackName } from './describeStack.js';
import { splitStackTitle } from './splitStackTitle.js';

/**
 * The title a pull request shows inside its stack (D4): its own part when the stack is named by the convention and
 * the title, split with the same separators, carries that stack part; otherwise the full title.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function getStackMemberTitle(name: StackName, pullRequest: PullRequestItem): string {
    if (name.separators === null) {
        return pullRequest.title;
    }

    const split = splitStackTitle(pullRequest.title, name.separators);
    return split?.stack === name.title ? split.own : pullRequest.title;
}

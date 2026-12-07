import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { makeRef } from '@nzyme/vue-utils/reactivity/makeRef.js';
import { Layers } from 'lucide-vue-next';
import type { MaybeRefOrGetter } from 'vue';

import { bindCommand } from '@/commands/bindCommand.js';
import type { BoundCommand, CommandOption, CommandOptions } from '@/commands/CommandTypes.js';
import { goToStackPullRequest } from '@/commands/definitions/index.js';
import { PhoneLayout } from '@/shell/PhoneLayout.js';
import type { PullRequestItem } from '@/store/ItemTypes.js';
import type { StackDescription } from '@/store/stacks/describeStack.js';
import { getStackMembers } from '@/store/stacks/getStackMembers.js';
import { getStackMemberTitle } from '@/store/stacks/getStackMemberTitle.js';
import { getStackPlace } from '@/store/stacks/getStackPlace.js';

import { formatShortReference } from './itemRoutes.js';
import { place as placeText } from './StackMap.loc.js';
import * as l from './useStackTabCommand.loc.js';

/** Options of `useStackTabCommand()`. */
export interface UseStackTabCommandOptions {
    /** Where it is offered: a review, or an opened pull request (a panel over the review too, whose tab then wins). */
    readonly place: 'review' | 'item';
    /** The stack the pull request is in (`useItemStack`); `null` outside one, and the command can't run. */
    readonly stack: MaybeRefOrGetter<StackDescription | null>;
    /** The pull request reviewed or opened: checked. */
    readonly currentId: MaybeRefOrGetter<string | null>;
    /** Shows another pull request of the stack in this one's place. */
    readonly open: (pullRequest: PullRequestItem) => void;
}

/**
 * "Go to a pull request of the stack" (⌘J), the command menu's Stack tab: the stack's pull requests the copy holds, in
 * its order, each a two-line row of the menu's found items with its place ("2 of 6"), the one shown checked and the next
 * one highlighted (the previous one after the last). Picking one opens it; picking the one shown only closes the menu.
 */
export function useStackTabCommand(options: UseStackTabCommandOptions): () => BoundCommand {
    const t = useTranslate();
    const phone = useService(PhoneLayout);
    const stack = makeRef(options.stack);
    const currentId = makeRef(options.currentId);

    return () =>
        bindCommand(
            goToStackPullRequest,
            {
                place: options.place,
                // In a review it sits with Go to file; on an opened item, with the item's own ways through.
                section: options.place === 'review' ? 'view' : 'item',
                tab: { title: t(l.tab), icon: Layers },
                when: () => stack.value !== null,
                options: getOptions,
            },
            t,
        );

    function getOptions(): CommandOptions {
        const shown = stack.value;
        if (!shown) {
            return { options: [] };
        }

        const members = getStackMembers(shown.pips);
        const index = members.findIndex(pip => pip.pullRequest.id === currentId.value);
        const highlighted = index === -1 ? undefined : (members[index + 1] ?? members[index - 1]);
        return {
            options: members.map(({ pullRequest }): CommandOption => {
                const current = pullRequest.id === currentId.value;
                return {
                    value: pullRequest.id,
                    label: getStackMemberTitle(shown.name, pullRequest),
                    detail: formatShortReference(pullRequest),
                    item: pullRequest,
                    place: t(placeText, { position: getStackPlace(members, pullRequest.id), size: shown.size }),
                    chosen: current,
                    // The one shown: the menu closes, and that is all.
                    pick: () => {
                        if (!current) {
                            options.open(pullRequest);
                        }
                    },
                };
            }),
            placeholder: phone.active ? t(l.phonePlaceholder) : t(l.placeholder),
            highlighted: highlighted?.pullRequest.id,
        };
    }
}

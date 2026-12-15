import type { Resolved } from '@nzyme/ioc/Injectable.js';
import { defineService } from '@nzyme/ioc/Service.js';
import { computed, shallowRef } from 'vue';

import { PhoneLayout } from '@/shell/PhoneLayout.js';
import { isActivatableTarget } from '@/utils/isActivatableTarget.js';
import { isEditableTarget } from '@/utils/isEditableTarget.js';
import { isLayerOpen } from '@/utils/isLayerOpen.js';
import { isScreenCovered } from '@/utils/isScreenCovered.js';

import type { BoundCommand, Command, CommandKeySheet, CommandParts, CommandSubject } from './CommandTypes.js';
import type { AnyAppCommand } from './defineAppCommand.js';
import { couldBeTyped } from './couldBeTyped.js';
import { commandMenu } from './definitions/index.js';
import { keyOf } from './keyOf.js';
import { matchesCommandKey } from './matchesCommandKey.js';
import { orderByKeyPrecedence } from './orderByKeyPrecedence.js';

/** What a component registers while it is shown: its actions, and what they act on. */
export interface CommandSource {
    readonly commands: readonly BoundCommand[];
    readonly subject: CommandSubject | null;
}

/** The command menu as asked to open: at the top, or in an action's submenu. */
export interface CommandMenuRequest {
    /** The action whose submenu it opens in. */
    readonly commandId: string | null;
    /**
     * The place's parts it lists first (the phone's command line on a list, mobile D17); read as the menu draws, so a
     * part's count is worked out only while it is open. `null` for ⌘K's own menu.
     */
    readonly parts: (() => CommandParts) | null;
}

/** What the command menu names in its chips and the user may take out of it (⌫). */
export type CommandContextPart = 'subject' | 'repository';

/**
 * The app's actions (D9): every component registers the ones it offers while it is shown (`useCommands`), and
 * this one registry feeds the command menu (⌘K), the keys and the help sheet (`?`). It runs an action's key
 * itself, in a field too unless the key could be the field's ({@link couldBeTyped}, commands D15); never while the help
 * is open. With the menu open its key asks for the top, an action with a level of its own asks for that level — the
 * menu closes when that is the level shown (`CommandMenu`) — and any other closes the menu and runs. Two actions on one key: the first by
 * {@link orderByKeyPrecedence} runs — the one whose place has the keyboard, else whose section comes first.
 */
export type CommandRegistry = Resolved<typeof CommandRegistry>;
export const CommandRegistry = defineService({
    name: 'CommandRegistry',
    deps: {
        phone: PhoneLayout,
    },
    setup({ phone }) {
        const sourcesRef = shallowRef<readonly CommandSource[]>([]);
        const menuRef = shallowRef<CommandMenuRequest | null>(null);
        const helpRef = shallowRef(false);
        // The screens' own sheets as they came, the last one shown: an item's page over a review shows the item's, and the
        // review's again once the item goes.
        const keySheetsRef = shallowRef<readonly (() => CommandKeySheet)[]>([]);
        const removedRef = shallowRef<ReadonlySet<CommandContextPart>>(new Set());

        const commands = computed(() => sourcesRef.value.flatMap(source => source.commands));
        const byPrecedence = computed(() => orderByKeyPrecedence(commands.value));
        const tabs = computed(() => {
            const definitions = new Set<AnyAppCommand>();
            const winners: BoundCommand[] = [];
            for (const command of byPrecedence.value) {
                if (
                    command.tab &&
                    command.options &&
                    command.unavailable === undefined &&
                    isEnabled(command) &&
                    !definitions.has(command.definition)
                ) {
                    definitions.add(command.definition);
                    winners.push(command);
                }
            }

            const registered = commands.value;
            return winners.toSorted(
                (a, b) => (b.priority ?? 0) - (a.priority ?? 0) || registered.indexOf(a) - registered.indexOf(b),
            );
        });
        const subject = computed(() => {
            const subjects = sourcesRef.value.flatMap(source => (source.subject ? [source.subject] : []));
            return subjects.find(candidate => candidate.kind === 'selection') ?? subjects[0] ?? null;
        });

        return {
            /** Every action registered now; reactive. */
            get commands(): readonly BoundCommand[] {
                return commands.value;
            },
            /**
             * The command menu's tabs after "All": the actions that can run now with a `tab`, one per definition — the one
             * whose key wins (a panel's over the review's beside it) —, by priority, then as registered; reactive.
             */
            get tabs(): readonly BoundCommand[] {
                return tabs.value;
            },
            /** What the actions act on: the selection, else the opened item; reactive. */
            get subject(): CommandSubject | null {
                return subject.value;
            },
            /**
             * The subject taken out of the command menu (⌫): the actions the menu runs then act on no subject. Back with
             * the next menu, and for a key or a button, which act on the screen; reactive.
             */
            get subjectRemoved() {
                return removedRef.value.has('subject');
            },
            /** The repository taken out of the command menu (⌫), as {@link subjectRemoved}; reactive. */
            get repositoryRemoved() {
                return removedRef.value.has('repository');
            },
            /** The command menu while it is open; reactive. */
            get menu() {
                return menuRef.value;
            },
            /** Whether the help sheet is open; reactive. */
            get helpOpen() {
                return helpRef.value;
            },
            /** The screen's own help sheet, `null` for the list of what can run now; reactive. */
            get keySheet(): CommandKeySheet | null {
                return keySheetsRef.value.at(-1)?.() ?? null;
            },
            register,
            showKeySheet,
            isEnabled,
            findByDefinition,
            run,
            openMenu,
            openTab,
            openParts,
            closeMenu,
            setRemoved,
            setHelpOpen,
        };

        /** Registers a component's actions; returns what takes them away again. */
        function register(source: CommandSource) {
            // The keys are listened to while anything offers an action.
            if (sourcesRef.value.length === 0) {
                window.addEventListener('keydown', onKeydown);
            }

            sourcesRef.value = [...sourcesRef.value, source];
            return () => {
                sourcesRef.value = sourcesRef.value.filter(candidate => candidate !== source);
                if (sourcesRef.value.length === 0) {
                    window.removeEventListener('keydown', onKeydown);
                }
            };
        }

        /** Has the help sheet show this while the screen is shown; returns what takes it away again. */
        function showKeySheet(sheet: () => CommandKeySheet) {
            keySheetsRef.value = [...keySheetsRef.value, sheet];
            return () => {
                keySheetsRef.value = keySheetsRef.value.filter(candidate => candidate !== sheet);
            };
        }

        function isEnabled(command: Command) {
            return command.when?.() ?? true;
        }

        /**
         * The action bound from `definition` if it can run now, for a button that runs it (the phone's New issue, My
         * work's); of several places binding it, the first by {@link orderByKeyPrecedence}.
         */
        function findByDefinition(definition: AnyAppCommand) {
            return findCommand(command => command.definition === definition);
        }

        /** Runs the action by its key — or, where it does not run itself, opens the menu at its submenu. */
        function run(command: Command) {
            if (command.unavailable !== undefined) {
                return;
            }

            // A key or a button acts on the screen, whatever the last menu took out.
            removedRef.value = new Set();
            const ran = command.run ? command.run() !== false : false;
            if (!ran && command.options) {
                openMenu(command.id);
            }
        }

        /** Opens the menu, or moves the open one to the action's level: a fresh request each time, which the menu watches. */
        function openMenu(commandId: string | null = null) {
            holdKeyboard();
            helpRef.value = false;
            menuRef.value = { commandId, parts: null };
        }

        /**
         * Opens the menu on the tab of `definition` (a button of the screen), or switches the open menu to it — and closes
         * it when that tab is shown, as the tab's key does (`CommandMenu`). Nothing while no tab of it can run.
         */
        function openTab(definition: AnyAppCommand) {
            const tab = tabs.value.find(candidate => candidate.definition === definition);
            if (tab) {
                // A button acts on the screen, whatever the last menu took out.
                removedRef.value = new Set();
                openMenu(tab.id);
            }
        }

        /** Opens the menu at the top with the place's parts first (mobile D17). */
        function openParts(parts: () => CommandParts) {
            holdKeyboard();
            helpRef.value = false;
            menuRef.value = { commandId: null, parts };
        }

        /**
         * On a phone the menu opens with its field focused and the keyboard up (mobile D54): a tap that opens it raises
         * the keyboard at once ({@link PhoneLayout.holdKeyboard}). The menu already open keeps the focus in its field.
         */
        function holdKeyboard() {
            if (menuRef.value === null) {
                phone.holdKeyboard();
            }
        }

        function closeMenu() {
            menuRef.value = null;
        }

        /** Takes a part of the menu's context out (⌫), or puts it back (the menu opening again). */
        function setRemoved(part: CommandContextPart, removed: boolean) {
            const parts = new Set(removedRef.value);
            if (removed) {
                parts.add(part);
            } else {
                parts.delete(part);
            }

            removedRef.value = parts;
        }

        function setHelpOpen(open: boolean) {
            helpRef.value = open;
        }

        function onKeydown(event: KeyboardEvent) {
            if (event.defaultPrevented) {
                return;
            }

            if (menuRef.value && matchesCommandKey(event, keyOf(commandMenu))) {
                event.preventDefault();
                // The menu closes at its top and starts over from a level (`CommandMenu`).
                if (!event.repeat) {
                    menuRef.value = { commandId: null, parts: menuRef.value.parts };
                }

                return;
            }

            if (helpRef.value) {
                return;
            }

            const menuOpen = menuRef.value !== null;
            const command = findCommand(candidate =>
                [...(candidate.key === undefined ? [] : [candidate.key]), ...(candidate.otherKeys ?? [])].some(
                    key =>
                        matchesCommandKey(event, key) &&
                        isFreeTarget({ target: event.target, command: candidate, key, menuOpen }),
                ),
            );
            if (!command) {
                return;
            }

            event.preventDefault();
            // Held down, a level's key with the menu open would close it and open it again (`CommandMenu`).
            if (event.repeat && (command.once || (menuOpen && !command.run))) {
                return;
            }

            // An action with a level and nothing to run moves the open menu there (`openMenu`); any other leaves it.
            if (menuOpen && command.run) {
                closeMenu();
            }

            run(command);
        }

        /** The first action, by {@link orderByKeyPrecedence}, that can run and `matches`. */
        function findCommand(matches: (command: BoundCommand) => boolean) {
            return (
                byPrecedence.value.find(
                    command =>
                        command.unavailable === undefined &&
                        (command.run !== undefined || command.options !== undefined) &&
                        matches(command) &&
                        isEnabled(command),
                ) ?? null
            );
        }
    },
});

/** What {@link isFreeTarget} decides on: a key event's target, a command matching its key, and the menu. */
interface IsFreeTargetParams {
    readonly target: EventTarget | null;
    readonly command: BoundCommand;
    readonly key: string;
    /** The command menu is open: its field has the keys, wherever the focus is in it. */
    readonly menuOpen: boolean;
}

/**
 * In a field — a one-line field, a text area, rich text, the open command menu — a key is the field's whenever it could
 * be typing or editing ({@link couldBeTyped}, commands D15); any other `Mod` key runs from there. Nothing runs from
 * inside a layer that keeps the keys to itself (`data-no-commands`: the new issue's capture, over a list whose keys
 * would act on the items behind it), nor from an open dropdown menu, which would stay open over wherever the key went.
 * Enter and Space are a focused button's, link's or summary's own (commands D4). A single key acting on a subject
 * doesn't run from what Tab focused outside the list (`data-tab-focus`): the keyboard isn't on the subject. A screen's
 * key (one with a place but `app`) doesn't run while a layer covers the screen (`isScreenCovered`; the command menu
 * closes as the key runs, so it does not count), and its Escape not while a picker, menu or tooltip is open
 * (`isLayerOpen`): that Escape closes it.
 */
function isFreeTarget({ target, command, key, menuOpen }: IsFreeTargetParams) {
    if (target instanceof Element && target.closest('[data-no-commands], [role="menu"]') !== null) {
        return false;
    }

    const screen = command.place !== 'app';
    if (screen && (isScreenCovered({ exceptCommandMenu: true }) || (key === 'Escape' && isLayerOpen()))) {
        return false;
    }

    if ((key === 'Enter' || key === 'Space') && isActivatableTarget(target)) {
        return false;
    }

    if (menuOpen || isEditableTarget(target)) {
        return !couldBeTyped(key);
    }

    if (key.includes('Mod+')) {
        return true;
    }

    return !(target instanceof Element && target.closest('[data-tab-focus]') !== null && actsOnSubject(command));
}

/** On the selection, the opened item or a list's selected row; other actions of a view are about the view. */
function actsOnSubject(command: Command) {
    return command.section === 'selection' || command.section === 'item' || command.actsOnRow === true;
}

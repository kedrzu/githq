import { LanguageContext } from '@nzyme/i18n/LanguageContext.js';
import { Translator } from '@nzyme/i18n/Translator.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { FileText } from 'lucide-vue-next';
import { expect, onTestFinished, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';

import { bindCommand } from './bindCommand.js';
import { CommandRegistry } from './CommandRegistry.js';
import type { BoundCommand } from './CommandTypes.js';
import { defineAppCommand } from './defineAppCommand.js';

// The registry's own rules for whose a key is, with no screen: a screen's command (one with a place but `app`) against
// the app's.

const container = createContainer();
container.set(LanguageContext, () => APP_LANGUAGE);
const t = container.resolve(Translator);

test("a screen's command runs by its other keys too", async () => {
    const ran: string[] = [];
    register([listCommand('J', ran, ['ArrowDown'])]);

    await userEvent.keyboard('j{ArrowDown}');
    expect(ran).toEqual(['list:J', 'list:J']);
});

test("a screen's keys yield to a layer over the screen, its Escape to an open picker; the app's run as before", async () => {
    const ran: string[] = [];
    register([listCommand('J', ran), listCommand('Escape', ran), appCommand('Alt+G', ran), appCommand('Escape', ran)]);

    const layer = prepend('div', element => {
        element.dataset.layer = '';
    });
    await userEvent.keyboard('j{Alt>}g{/Alt}');
    expect(ran).toEqual(['app:Alt+G']);
    layer.remove();

    // A picker's Escape closes it: the screen's yields, to the app's that runs as it did.
    const picker = prepend('div', element => element.setAttribute('data-reka-popper-content-wrapper', ''));
    await userEvent.keyboard('{Escape}j');
    expect(ran).toEqual(['app:Alt+G', 'app:Escape', 'list:J']);
    picker.remove();

    await userEvent.keyboard('{Escape}');
    expect(ran).toEqual(['app:Alt+G', 'app:Escape', 'list:J', 'list:Escape']);
});

test("Enter and Space are a focused button's own, whoever's command they are", async () => {
    const ran: string[] = [];
    register([listCommand('Enter', ran), listCommand('Space', ran), appCommand('Enter', ran)]);
    const clicked = vi.fn();
    const button = prepend('button', element => element.addEventListener('click', clicked));

    button.focus();
    await userEvent.keyboard('{Enter} ');
    expect(ran).toEqual([]);
    expect(clicked).toHaveBeenCalledTimes(2);

    button.blur();
    await userEvent.keyboard('{Enter} ');
    expect(ran).toEqual(['list:Enter', 'list:Space']);
});

test('a key held down runs a `once` command on its first keydown only, any other on each repeat', () => {
    const ran: string[] = [];
    const definition = defineAppCommand({ id: 'signIn.Enter', title: () => 'Enter', key: 'Enter', places: ['signIn'] });
    register([
        bindCommand(definition, { section: 'view', once: true, run: () => void ran.push('signIn:Enter') }, t),
        listCommand('J', ran),
    ]);

    for (const key of ['Enter', 'j']) {
        for (const repeat of [false, true, true]) {
            document.body.dispatchEvent(new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true }));
        }
    }

    expect(ran).toEqual(['signIn:Enter', 'list:J', 'list:J', 'list:J']);
});

test('D15: in a one-line field, a text area or rich text, a Mod key runs unless it edits text; no single key runs', async () => {
    const ran: string[] = [];
    register([
        listCommand('Mod+P', ran),
        listCommand('Shift+Mod+G', ran),
        appCommand('Mod+Z', ran),
        listCommand('Mod+A', ran),
        listCommand('J', ran),
        listCommand('Shift+A', ran),
        listCommand('Alt+A', ran),
    ]);

    for (const tag of ['input', 'textarea', 'div']) {
        const field = prepend(tag, element => {
            element.textContent = '';
            if (tag === 'div') {
                element.contentEditable = 'true';
            }
        });
        field.focus();
        ran.length = 0;

        await userEvent.keyboard('j{Shift>}a{/Shift}{Alt>}a{/Alt}');
        await userEvent.keyboard('{ControlOrMeta>}a{/ControlOrMeta}{ControlOrMeta>}z{/ControlOrMeta}');
        await userEvent.keyboard('{ControlOrMeta>}p{/ControlOrMeta}{Shift>}{ControlOrMeta>}g{/ControlOrMeta}{/Shift}');
        expect({ tag, ran }).toEqual({ tag, ran: ['list:Mod+P', 'list:Shift+Mod+G'] });
        field.remove();
    }

    // Outside a field ⌘Z and ⌘A are the commands', and single keys too.
    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}{ControlOrMeta>}a{/ControlOrMeta}j');
    expect(ran).toEqual(['list:Mod+P', 'list:Shift+Mod+G', 'app:Mod+Z', 'list:Mod+A', 'list:J']);
});

test("D15: with the menu open a screen's Mod key closes it and runs, one with a level moves the menu there; another layer still covers", async () => {
    const ran: string[] = [];
    const levelDefinition = defineAppCommand({ id: 'goTo', title: () => 'Go to', key: 'Mod+P', places: ['review'] });
    const level = bindCommand(levelDefinition, { section: 'view', options: () => ({ options: [] }) }, t);
    const registry = register([
        level,
        listCommand('Mod+F', ran),
        listCommand('J', ran),
        listCommand('Mod+Z', ran),
        listCommand('Enter', ran),
        listCommand('ArrowDown', ran),
    ]);
    const menu = prepend('div', element => {
        element.dataset.layer = 'command-menu';
        element.append(document.createElement('input'));
    });
    const field = menu.querySelector('input')!;

    registry.openMenu();
    const opened = registry.menu;
    field.focus();
    await userEvent.keyboard('j{ArrowDown}{Enter}{ControlOrMeta>}z{/ControlOrMeta}');
    expect(ran).toEqual([]);

    await userEvent.keyboard('{ControlOrMeta>}p{/ControlOrMeta}');
    expect(registry.menu?.commandId).toBe('review.goTo');
    expect(registry.menu).not.toBe(opened);

    await userEvent.keyboard('{ControlOrMeta>}f{/ControlOrMeta}');
    expect(ran).toEqual(['list:Mod+F']);
    expect(registry.menu).toBeNull();

    // The help sheet, or any other layer, covers the screen: its key does not run.
    const sheet = prepend('div', element => {
        element.dataset.layer = '';
    });
    registry.openMenu();
    field.focus();
    await userEvent.keyboard('{ControlOrMeta>}f{/ControlOrMeta}');
    expect(ran).toEqual(['list:Mod+F']);
    expect(registry.menu).not.toBeNull();
    sheet.remove();
});

test("the tabs: one per definition, the panel's over the review's, by priority; `openTab` opens the menu on the winner's", () => {
    const icon = FileText;
    const files = defineAppCommand({ id: 'files', title: () => 'Files', key: 'Mod+P', places: ['review', 'item'] });
    const stack = defineAppCommand({
        id: 'stack',
        title: () => 'Stack',
        key: 'Mod+J',
        places: ['review'],
        priority: 1,
    });
    const hidden = defineAppCommand({ id: 'hidden', title: () => 'Hidden', key: 'Mod+H', places: ['review'] });
    const plain = defineAppCommand({ id: 'plain', title: () => 'Plain', key: 'Mod+L', places: ['review'] });
    const options = () => ({ options: [] });
    const registry = register([
        bindCommand(files, { place: 'review', section: 'view', options, tab: { title: 'Files', icon } }, t),
        bindCommand(stack, { section: 'view', options, tab: { title: 'Stack', icon } }, t),
        bindCommand(files, { place: 'item', section: 'item', options, tab: { title: 'Files', icon } }, t),
        bindCommand(hidden, { section: 'view', options, when: () => false, tab: { title: 'Hidden', icon } }, t),
        bindCommand(plain, { section: 'view', options }, t),
    ]);

    expect(registry.tabs.map(tab => tab.id)).toEqual(['review.stack', 'item.files']);

    registry.openTab(files);
    expect(registry.menu?.commandId).toBe('item.files');
    registry.closeMenu();
    registry.openTab(plain);
    expect(registry.menu).toBeNull();
});

/** The registry of a fresh container, with these commands registered for the test. */
function register(commands: readonly BoundCommand[]) {
    const registry = createContainer().resolve(CommandRegistry);
    onTestFinished(registry.register({ commands, subject: null }));
    return registry;
}

/** A list's command on a test definition, noting `list:<its key>`. */
function listCommand(key: string, ran: string[], otherKeys?: readonly string[]) {
    const definition = defineAppCommand({ id: `list.${key}`, title: () => key, key, otherKeys, places: ['list'] });
    return bindCommand(definition, { section: 'view', run: () => void ran.push(`list:${key}`) }, t);
}

/** The app's command on a test definition, noting `app:<its key>`. */
function appCommand(key: string, ran: string[]) {
    const definition = defineAppCommand({ id: `app.${key}`, title: () => key, key, places: ['app'] });
    return bindCommand(definition, { section: 'app', run: () => void ran.push(`app:${key}`) }, t);
}

/** An element put first in the page for the test, `prepare`d once it is there. */
function prepend(tag: string, prepare: (element: HTMLElement) => void) {
    const element = document.createElement(tag);
    element.textContent = tag;
    document.body.prepend(element);
    onTestFinished(() => element.remove());
    prepare(element);
    return element;
}

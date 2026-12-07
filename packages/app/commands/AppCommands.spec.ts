import type { RepositoryBrowseSearchQuery } from '@githq/github/generated.gen.js';
import { LanguageContext } from '@nzyme/i18n/LanguageContext.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import type { VueContainer } from '@nzyme/vue-ioc/createContainer.js';
import { IocPlugin } from '@nzyme/vue-ioc/IocPlugin.js';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createApp, defineComponent, h, shallowRef } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { AuthStore } from '@/auth/AuthStore.js';
import Toaster from '@/components/Toaster.vue';
import UpdateReadyToast from '@/desktop/UpdateReadyToast.vue';
import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import { NewIssueComposer } from '@/newIssue/NewIssueComposer.js';
import type { AppUpdateShape, UpdateNotice, UpdateOffer, UpdateState } from '@/services/AppUpdate.js';
import { AppUpdate } from '@/services/AppUpdate.js';
import { Browser } from '@/services/Browser.js';
import type { BrowserShape } from '@/services/Browser.js';
import { ProjectStore } from '@/projects/ProjectStore.js';
import type { Project } from '@/projects/ProjectTypes.js';
import type * as settingsRoutes from '@/settings/settingsRoutes.js';
import { CONFIRM_STABLE_PATH } from '@/settings/settingsRoutes.js';
import { PhoneLayout } from '@/shell/PhoneLayout.js';
import { createFixedPhoneLayout } from '@/testing/createFixedPhoneLayout.js';
import { createSignedInBrowser } from '@/testing/createSignedInBrowser.js';
import { SAMPLE_PROJECT, SAMPLE_VIEW_BOARD } from '@/testing/sampleProject.js';
import { setIndexedDbPersistence } from '@/testing/setIndexedDbPersistence.js';
import { getProjectPath, PROJECT_PATHS, REPOSITORY_PATH, WORKFLOW_RUN_PATH } from '@/tracking/trackingRoutes.js';
import { TrackingStore } from '@/tracking/TrackingStore.js';

import AppCommands from './AppCommands.vue';

// The desktop app's sections too: the update commands hang under Updates. On the web they are not, whatever the state.
vi.mock('@/settings/settingsRoutes.js', async importOriginal => ({
    ...(await importOriginal<typeof settingsRoutes>()),
    SETTINGS_SECTIONS: ['repositories', 'projects', 'display', 'review', 'pullRequests', 'sync', 'account', 'updates'],
}));

test('`,` opens Settings; with nothing typed the menu offers it once, with its key, and nothing that hangs under it', async () => {
    const router = mount(createFakeUpdate({ canChoose: true }));

    await userEvent.keyboard(',');
    await expect.poll(() => router.currentRoute.value.path).toBe('/settings');

    await router.push('/');
    await openMenu();
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    const settings = menu.getByRole('option', { name: 'Settings', exact: true });
    await expect.element(settings).toBeInTheDocument();
    expect(settings.elements()).toHaveLength(1);
    await expect.element(settings).toHaveTextContent(',');
    for (const section of [
        'Repositories',
        'Projects',
        'Display',
        'Code review',
        'Pull requests',
        'Sync settings',
        'Account',
        'Updates',
    ]) {
        await expect.element(menu.getByRole('option', { name: section, exact: true })).not.toBeInTheDocument();
    }

    await expect.element(menu.getByRole('option', { name: /Check for updates/ })).not.toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /Switch to/ })).not.toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /Sign out/ })).not.toBeInTheDocument();
});

test('"settings sync" and Enter opens that section', async () => {
    const router = mount();

    await openMenu();
    await userEvent.keyboard('settings sync');
    await expect.element(page.getByRole('option', { name: /^Settings\s*→\s*Sync settings/u })).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');

    await expect.poll(() => router.currentRoute.value.fullPath).toBe('/settings?tab=sync');
});

test('"sign out" and Enter signs out', async () => {
    const { container } = mountSigned(() => Promise.resolve(Response.json({ message: 'Bad' }, { status: 502 })));
    const auth = container.resolve(AuthStore);
    expect(auth.signedIn).toBe(true);

    await openMenu();
    await userEvent.keyboard('sign out');
    await expect
        .element(page.getByRole('option', { name: /^Settings\s*→\s*Account\s*→\s*Sign out/u }))
        .toBeInTheDocument();
    await userEvent.keyboard('{Enter}');

    await expect.poll(() => auth.signedIn).toBe(false);
});

test('"Documentation" is among the app\'s own, after "Keyboard shortcuts", is found by "docs", and opens the docs in a new tab', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    onTestFinished(() => open.mockRestore());
    const router = mount();

    // The empty menu leaves the app's own out (E13): `>` lists every action, in their order.
    await openMenu();
    await userEvent.keyboard('>');
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('option', { name: /^Keyboard shortcuts/ })).toBeInTheDocument();
    const titles = menu
        .getByRole('option')
        .elements()
        .map(option => option.textContent ?? '');
    const help = titles.findIndex(title => title.startsWith('Keyboard shortcuts'));
    expect(help).toBeGreaterThanOrEqual(0);
    expect(titles[help + 1]).toMatch(/^Documentation/u);

    await userEvent.keyboard('{Backspace}docs');
    await expect.element(menu.getByRole('option', { name: /^Documentation/u })).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');

    // The web build's: the docs beside the app, which stays where it is.
    expect(open).toHaveBeenCalledExactlyOnceWith('/docs/', '_blank', 'noopener,noreferrer');
    expect(router.currentRoute.value.fullPath).toBe('/');
});

test('Settings → Updates →: Enter on a section goes there, → walks into its commands', async () => {
    const update = createFakeUpdate({ stream: 'stable' });
    const router = mount(update);

    await openMenu();
    await userEvent.keyboard('settings{ArrowRight}');
    const settings = page.getByRole('listbox', { name: 'Settings' });
    await expect.element(settings.getByRole('option', { name: 'Display', exact: true })).toBeInTheDocument();
    await userEvent.keyboard('updates{ArrowRight}');
    const updates = page.getByRole('listbox', { name: 'Updates' });
    await expect.element(updates.getByRole('option', { name: 'Switch to Development' })).toBeInTheDocument();
    expect(router.currentRoute.value.fullPath).toBe('/');

    await userEvent.keyboard('check{Enter}');
    expect(update.check).toHaveBeenCalledOnce();

    await openMenu();
    await userEvent.keyboard('settings updates');
    await expect.element(page.getByRole('option', { name: /^Settings\s*→\s*Updates$/u })).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => router.currentRoute.value.fullPath).toBe('/settings?tab=updates');
});

test('on the web the command menu offers no update: nothing at the top, nothing typed finds one, its level is empty', async () => {
    mount();

    await openMenu();
    await userEvent.keyboard('>');
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('option', { name: /^Keyboard shortcuts/ })).toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /Restart to update/ })).not.toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /Update later/ })).not.toBeInTheDocument();

    await userEvent.keyboard('{Backspace}settings{ArrowRight}updates{ArrowRight}');
    const updates = page.getByRole('listbox', { name: 'Updates' });
    await expect.element(updates).toBeInTheDocument();
    await expect.element(updates.getByRole('option')).not.toBeInTheDocument();

    await userEvent.keyboard('{Escape}{Escape}check for updates');
    await expect.element(menu.getByRole('option', { name: /Check for updates/ })).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await openMenu();
    await userEvent.keyboard('switch to');
    await expect.element(menu.getByRole('option', { name: /Switch to/ })).not.toBeInTheDocument();
});

test('while an update is ready the menu offers "Restart to update" and "Update later"; Later takes only itself away', async () => {
    const update = createUpdate('1.4.0');
    mount(update);

    await userEvent.keyboard('{ControlOrMeta>}k{/ControlOrMeta}');
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('option', { name: /^Restart to update\s*githq 1\.4\.0$/ })).toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /^Update later/ })).toBeInTheDocument();
    expect(update.restart).not.toHaveBeenCalled();

    await userEvent.keyboard('update later{Enter}');
    expect(update.later).toHaveBeenCalledOnce();
    expect(update.restart).not.toHaveBeenCalled();

    await userEvent.keyboard('{ControlOrMeta>}k{/ControlOrMeta}');
    await expect.element(menu.getByRole('option', { name: /^Restart to update\s*githq 1\.4\.0$/ })).toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /^Update later/ })).not.toBeInTheDocument();
});

test('"Restart to update" restarts into the update', async () => {
    const update = createUpdate('1.4.0');
    mount(update);

    await userEvent.keyboard('{ControlOrMeta>}k{/ControlOrMeta}');
    await userEvent.keyboard('restart to update{Enter}');

    expect(update.restart).toHaveBeenCalledOnce();
});

test('⌥R restarts into the update while its toast shows, and still after "Later" dismissed it', async () => {
    const update = createUpdate('1.4.0');
    mount(update);
    const toast = page.getByRole('region', { name: 'Notifications' }).getByRole('listitem');
    await expect.element(toast.getByRole('button', { name: 'Restart' })).toHaveAttribute('aria-keyshortcuts', 'Alt+R');

    await userEvent.keyboard('{Alt>}r{/Alt}');
    expect(update.restart).toHaveBeenCalledOnce();

    await userEvent.click(toast.getByRole('button', { name: 'Dismiss' }).first());
    expect(update.later).toHaveBeenCalledOnce();
    await expect.element(toast).not.toBeInTheDocument();

    await userEvent.keyboard('{Alt>}r{/Alt}');
    expect(update.restart).toHaveBeenCalledTimes(2);
});

test('"Check for updates" is found by typing in the desktop app, and is the only update command at rest on Windows', async () => {
    const update = createFakeUpdate({ canChoose: false });
    mount(update);

    await openMenu();
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('option', { name: /Restart to update/ })).not.toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /Try again/ })).not.toBeInTheDocument();

    await userEvent.keyboard('switch to');
    await expect.element(menu.getByRole('option', { name: /Switch to/ })).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await openMenu();
    await userEvent.keyboard('check for updates{Enter}');
    expect(update.check).toHaveBeenCalledOnce();
});

test('the menu finds only the stream not chosen; a stable version switches at once', async () => {
    const development = createFakeUpdate({ version: '0.2.0', stream: 'development' });
    const router = mount(development);

    await openMenu();
    await userEvent.keyboard('switch to');
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('option', { name: /Switch to Stable/ })).toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /Switch to Development/ })).not.toBeInTheDocument();
    await userEvent.keyboard(' stable{Enter}');
    expect(development.setStream).toHaveBeenCalledExactlyOnceWith('stable');
    expect(router.currentRoute.value.fullPath).toBe('/');
});

test('from a stable version to Development runs at once', async () => {
    const stable = createFakeUpdate({ version: '0.2.0', stream: 'stable' });
    mount(stable);

    await openMenu();
    await userEvent.keyboard('switch to');
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('option', { name: /Switch to Development/ })).toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /Switch to Stable/ })).not.toBeInTheDocument();
    await userEvent.keyboard(' development{Enter}');
    expect(stable.setStream).toHaveBeenCalledExactlyOnceWith('development');
});

test('a Development build never switches to Stable from the menu: it goes to the confirmation in Settings', async () => {
    const update = createFakeUpdate({ version: '0.3.0-dev.214', stream: 'development' });
    const router = mount(update);

    await openMenu();
    await userEvent.keyboard('switch to stable{Enter}');

    await expect.poll(() => router.currentRoute.value.fullPath).toBe(CONFIRM_STABLE_PATH);
    expect(update.setStream).not.toHaveBeenCalled();
});

test('after a failed install the menu offers trying again and Later', async () => {
    const update = createFakeUpdate({ activity: { kind: 'installFailed', version: '1.4.0' } });
    mount(update);

    await openMenu();
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('option', { name: /^Update later/ })).toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /Restart to update/ })).not.toBeInTheDocument();
    await userEvent.keyboard('try again{Enter}');
    expect(update.restart).toHaveBeenCalledOnce();
});

test('a failed install put off by Later can still be tried again from the menu', async () => {
    const update = createFakeUpdate({ activity: { kind: 'installFailed', version: '1.4.0' } });
    mount({ ...update, offer: null });

    await openMenu();
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('option', { name: /^Try again/ })).toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /^Update later/ })).not.toBeInTheDocument();
});

test('Search repositories: asks once typing pauses, nothing under two characters, and Enter goes to the pick', async () => {
    const github = createGitHubSearch();
    const { router } = mountSigned(github.fetch);

    await userEvent.keyboard('{ControlOrMeta>}k{/ControlOrMeta}search repositories');
    await expect
        .element(page.getByRole('option', { name: /^Search repositories Any repository on GitHub/u }))
        .toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    const field = page.getByRole('textbox', { name: 'Search GitHub for a repository…' });
    await expect.element(field).toHaveFocus();

    await typeThenPause('v');
    await flushAnswers();
    expect(github.asked).toEqual([]);

    await typeThenPause('ite org:vitejs');
    await expect.poll(() => github.asked).toEqual(['vite org:vitejs']);
    github.answer('vite org:vitejs', ['vitejs/vite']);

    await expect.element(page.getByRole('option', { name: /^vitejs\/vite/u })).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => router.currentRoute.value.path).toMatch(/^\/vitejs\/vite/u);
    expect(github.asked).toEqual(['vite org:vitejs']);
});

test('Search repositories: an answer for older text is dropped', async () => {
    const github = createGitHubSearch();
    mountSigned(github.fetch);
    await openRepositorySearch();

    await typeThenPause('vite');
    await expect.poll(() => github.asked).toEqual(['vite']);
    await typeThenPause('st');
    await expect.poll(() => github.asked).toEqual(['vite', 'vitest']);

    github.answer('vitest', ['vitest-dev/vitest']);
    await expect.element(page.getByRole('option', { name: /^vitest-dev\/vitest/u })).toBeInTheDocument();
    github.answer('vite', ['vitejs/vite']);
    await flushAnswers();

    await expect.element(page.getByRole('option', { name: /^vitest-dev\/vitest/u })).toBeInTheDocument();
    await expect.element(page.getByRole('option', { name: /^vitejs\/vite/u })).not.toBeInTheDocument();
});

test('Search repositories: an answer for an ended session is dropped', async () => {
    const github = createGitHubSearch();
    const { container } = mountSigned(github.fetch);
    await openRepositorySearch();

    await typeThenPause('vite');
    await expect.poll(() => github.asked).toEqual(['vite']);
    container.resolve(AuthStore).signOut();
    github.answer('vite', ['vitejs/vite']);
    await flushAnswers();

    await expect.element(page.getByRole('option', { name: /^vitejs\/vite/u })).not.toBeInTheDocument();
});

test('Search repositories: leaving the submenu inside the pause asks nothing, and coming back starts clean', async () => {
    const github = createGitHubSearch();
    mountSigned(github.fetch);
    await openRepositorySearch();

    await typeThenPause('vite{Escape}');
    await expect.element(page.getByRole('listbox', { name: 'Command menu' })).toBeInTheDocument();
    await flushAnswers();
    expect(github.asked).toEqual([]);

    // The top level comes back with the text it was left with: Enter enters the search again.
    await expect.element(page.getByRole('textbox')).toHaveValue('search repositories');
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByText('Type at least two characters')).toBeInTheDocument();
});

test('Search repositories: a failed search says so', async () => {
    mountSigned(() => Promise.resolve(Response.json({ message: 'Bad' }, { status: 502 })));
    await openRepositorySearch();

    await userEvent.keyboard('vite');
    await expect.element(page.getByText(/GitHub did not answer/u)).toBeInTheDocument();
    await expect.element(page.getByText(/Nothing on GitHub matches/u)).not.toBeInTheDocument();
});

for (const path of ['/', '/settings', '/orgs/acme/projects/1']) {
    test(`at ${path}, with no repository, the menu has no chip and no group of one`, async () => {
        const router = mount();
        await router.push(path);

        await openMenu();
        const menu = page.getByRole('listbox', { name: 'Command menu' });
        await expect.element(menu.getByRole('option', { name: /^Settings/ })).toBeInTheDocument();
        await expect.element(menu.getByRole('option', { name: /^Open on GitHub/ })).not.toBeInTheDocument();
        await expect.element(menu.getByRole('option', { name: /^Copy link/ })).not.toBeInTheDocument();
        await expect.element(page.getByText('Remove context')).not.toBeInTheDocument();
    });
}

test("an item opened over a list elsewhere names the item's repository, over a repository's screen that screen's", async () => {
    const router = mount();
    const pane = '?pane=issue&issue=acme%7Capi%7C1';

    await router.push(`/orgs/acme/projects/1${pane}`);
    await openMenu();
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('group', { name: 'acme/api' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    for (const screen of ['/acme/web/issues', '/acme/web/actions/runs/7']) {
        await router.push(`${screen}${pane}`);
        await openMenu();
        await expect.element(menu.getByRole('group', { name: 'acme/web' })).toBeInTheDocument();
        await expect.element(menu.getByRole('group', { name: 'acme/api' })).not.toBeInTheDocument();
        await userEvent.keyboard('{Escape}');
    }
});

test("off its view the repository's group has its sections, page, link and settings, none of them on a key", async () => {
    const router = await mount({ tracked: ['acme/web'] });
    await router.push('/acme/web/actions/runs/7');

    await openMenu();
    const group = page.getByRole('listbox', { name: 'Command menu' }).getByRole('group', { name: 'acme/web' });
    for (const title of ['Issues', 'Pull requests', 'Commits', 'Workflows', 'Repository settings', 'Copy link']) {
        await expect.element(group.getByRole('option', { name: title, exact: true })).toBeInTheDocument();
    }
    await expect.element(group.getByRole('option', { name: /^Open on GitHub\s*acme\/web$/ })).toBeInTheDocument();
    for (const option of group.getByRole('option').elements()) {
        expect(option.querySelector('kbd')).toBeNull();
    }

    await userEvent.keyboard('commits{Enter}');
    await expect.poll(() => router.currentRoute.value.path).toBe('/acme/web/commits');
});

test("on a repository's view the group has only its page, link and settings: its sections are the view's, on keys", async () => {
    const router = await mount({ tracked: ['acme/web'] });
    await router.push('/acme/web/issues');

    await openMenu();
    const group = page.getByRole('listbox', { name: 'Command menu' }).getByRole('group', { name: 'acme/web' });
    await expect.element(group.getByRole('option', { name: /^Open on GitHub\s*acme\/web$/ })).toBeInTheDocument();
    await expect.element(group.getByRole('option', { name: 'Repository settings', exact: true })).toBeInTheDocument();
    for (const title of ['Issues', 'Pull requests', 'Commits', 'Workflows']) {
        await expect.element(group.getByRole('option', { name: title })).not.toBeInTheDocument();
    }
});

test('W36: "Run workflow" starts in the screen\'s repository, named once over its level', async () => {
    await mountWithAnotherRepository('/acme/web/actions/runs/7');

    await openMenu();
    await userEvent.keyboard('run workflow{Enter}');
    await expect.element(page.getByRole('listbox', { name: 'acme/web' })).toBeInTheDocument();
    expect(page.getByText('acme/web', { exact: true }).elements()).toHaveLength(1);
});

test('W36: with the repository taken out of the menu, "Run workflow" starts at the tracked repositories', async () => {
    await mountWithAnotherRepository('/acme/web/actions/runs/7');

    await openMenu();
    await userEvent.keyboard('{Backspace}');
    await userEvent.keyboard('run workflow{Enter}');
    const repositories = page.getByRole('listbox', { name: 'Run workflow' });
    await expect.element(repositories.getByRole('option', { name: /^acme\/api/u })).toBeInTheDocument();
    await expect.element(repositories.getByRole('option', { name: /^acme\/web/u })).toBeInTheDocument();

    // The next menu has the repository back.
    await userEvent.keyboard('{Escape}{Escape}');
    await openMenu();
    await userEvent.keyboard('run workflow{Enter}');
    await expect.element(page.getByRole('listbox', { name: 'acme/web' })).toBeInTheDocument();
});

test("New issue from a menu the repository was taken out of starts in none, the next menu's in the screen's; `C` starts none outside a project (D7)", async () => {
    const container = createAppContainer();
    const start = vi.spyOn(container.resolve(NewIssueComposer), 'start').mockImplementation(() => undefined);
    const router = render(container);
    await router.push('/acme/web/issues');

    await openMenu();
    await userEvent.keyboard('{Backspace}');
    await expect.element(page.getByText('acme/web', { exact: true })).not.toBeInTheDocument();
    await userEvent.keyboard('new issue{Enter}');
    expect(start).toHaveBeenLastCalledWith({ repository: null, project: null, parent: null });

    await userEvent.keyboard('c');
    expect(start).toHaveBeenCalledTimes(1);

    await openMenu();
    await userEvent.keyboard('new issue{Enter}');
    expect(start).toHaveBeenLastCalledWith({ repository: 'acme/web', project: null, parent: null });
});

test('a repository that is not tracked is offered Commits but neither Workflows nor its settings', async () => {
    const router = await mount({});
    await router.push('/acme/web/actions/runs/7');

    await openMenu();
    const group = page.getByRole('listbox', { name: 'Command menu' }).getByRole('group', { name: 'acme/web' });
    await expect.element(group.getByRole('option', { name: 'Commits', exact: true })).toBeInTheDocument();
    await expect.element(group.getByRole('option', { name: 'Workflows' })).not.toBeInTheDocument();
    await expect
        .element(group.getByRole('option', { name: 'Repository settings', exact: true }))
        .not.toBeInTheDocument();
});

test('a repository that is not tracked ends its group with "Track repository", which never comes with "Stop tracking"', async () => {
    const router = await mount({});
    await router.push('/acme/web/issues');

    await openMenu();
    const group = page.getByRole('listbox', { name: 'Command menu' }).getByRole('group', { name: 'acme/web' });
    await expect.element(group.getByRole('option', { name: /^Track repository/ })).toBeInTheDocument();
    expect(group.getByRole('option').elements().at(-1)?.textContent).toMatch(/^Track repository/);
    await expect.element(group.getByRole('option', { name: /^Stop tracking/ })).not.toBeInTheDocument();
});

test('a tracked repository is offered neither "Track repository" nor "Stop tracking"', async () => {
    const router = await mount({ tracked: ['acme/web'] });
    await router.push('/acme/web/issues');

    await openMenu();
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('option', { name: /^Copy link/ })).toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /^Track repository/ })).not.toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /^Stop tracking/ })).not.toBeInTheDocument();
});

for (const screen of ['/acme/web/issues', '/acme/web/issues?pane=issue&issue=acme%7Cweb%7C1']) {
    test(`at ${screen}, with its chip, another tracked repository is found and gone to on Enter`, async () => {
        const router = await mountWithAnotherRepository(screen);

        await openOtherRepository();
        await expect.element(page.getByText('Remove context')).toBeInTheDocument();
        await userEvent.keyboard('{Enter}');
        await expect.poll(() => router.currentRoute.value.path).toMatch(/^\/acme\/api/u);
    });

    test(`at ${screen}, another tracked repository is walked into on →, going nowhere until a row is picked`, async () => {
        const router = await mountWithAnotherRepository(screen);
        const level = page.getByRole('listbox', { name: 'acme/api' });

        await openOtherRepository();
        await userEvent.keyboard('{ArrowRight}');
        await expect.element(level.getByRole('option', { name: 'Pull requests', exact: true })).toBeInTheDocument();
        expect(router.currentRoute.value.fullPath).toBe(screen);
        await expect.element(level.getByRole('option', { name: /^Stop tracking/ })).not.toBeInTheDocument();

        await userEvent.keyboard('pull requests{Enter}');
        await expect.poll(() => router.currentRoute.value.path).toBe('/acme/api/pulls');
    });

    for (const stepBack of ['{ArrowLeft}', '{Backspace}', '{Escape}']) {
        test(`at ${screen}, ${stepBack} steps back from another tracked repository to the top, with its chip, and it can be walked into again`, async () => {
            await mountWithAnotherRepository(screen);
            const top = page.getByRole('listbox', { name: 'Command menu' });
            const level = page.getByRole('listbox', { name: 'acme/api' });

            await openOtherRepository();
            await userEvent.keyboard('{ArrowRight}');
            await expect.element(level).toBeInTheDocument();

            await userEvent.keyboard(stepBack);
            await expect.element(top).toBeInTheDocument();
            await expect.element(page.getByText('Remove context')).toBeInTheDocument();
            await userEvent.keyboard('acme/api');
            await expect.element(top.getByRole('option', { name: /^acme\/api/u })).toBeInTheDocument();
            await userEvent.keyboard('{ArrowRight}');
            await expect.element(level).toBeInTheDocument();
        });
    }
}

test('"api pull" finds the repository\'s Pull requests; "pull" alone no row of any repository\'s level', async () => {
    await mount({ tracked: ['acme/api'] });

    await openMenu();
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await userEvent.keyboard('pull');
    await expect.element(menu.getByRole('option', { name: /^My pull requests/ })).toBeInTheDocument();
    // Settings' own section is found by it; no repository's level row is.
    await expect.element(menu.getByRole('option', { name: /^Settings\s*→\s*Pull requests$/u })).toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /^acme\/api\s*→\s*Pull requests/u })).not.toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await openMenu();
    await userEvent.keyboard('api pull');
    await expect.element(menu.getByRole('option', { name: /^acme\/api\s*→\s*Pull requests/u })).toBeInTheDocument();
});

test('an `owner/name` not tracked is walked into too: Track is its last row, with no Workflows and no Stop tracking', async () => {
    const router = await mount({});

    await openMenu();
    await userEvent.keyboard('acme/web');
    await expect.element(page.getByRole('option', { name: /^acme\/web/u })).toBeInTheDocument();
    await userEvent.keyboard('{ArrowRight}');

    const level = page.getByRole('listbox', { name: 'acme/web' });
    await expect.element(level.getByRole('option', { name: 'Pull requests', exact: true })).toBeInTheDocument();
    expect(router.currentRoute.value.fullPath).toBe('/');
    expect(level.getByRole('option').elements().at(-1)?.textContent).toMatch(/^Track repository/);
    await expect.element(level.getByRole('option', { name: 'Workflows' })).not.toBeInTheDocument();
    await expect.element(level.getByRole('option', { name: /^Stop tracking/ })).not.toBeInTheDocument();
});

test('a project: Enter goes to it, → shows its saved views and actions', async () => {
    const router = await mount({ projects: [SAMPLE_PROJECT] });

    await openProject();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => router.currentRoute.value.path).toBe(getProjectPath(SAMPLE_PROJECT));

    await router.push('/');
    await openProject();
    await userEvent.keyboard('{ArrowRight}');
    const level = page.getByRole('listbox', { name: SAMPLE_PROJECT.title });
    for (const title of [SAMPLE_VIEW_BOARD.name, 'New issue', 'Open on GitHub', 'Copy link', 'Settings']) {
        await expect.element(level.getByRole('option', { name: new RegExp(`^${title}`, 'u') })).toBeInTheDocument();
    }

    expect(router.currentRoute.value.fullPath).toBe('/');
});

test("a project's saved view is found by typing its name, not listed with nothing typed; its actions only with its name", async () => {
    const router = await mount({ projects: [SAMPLE_PROJECT] });
    const board = new RegExp(`^${SAMPLE_PROJECT.title}\\s*→\\s*${SAMPLE_VIEW_BOARD.name}`, 'u');

    // The empty menu lists the projects under "Projects" (E13), the views under none.
    await openMenu();
    const menu = page.getByRole('listbox', { name: 'Command menu' });
    await expect.element(menu.getByRole('option', { name: /^Projects/u })).toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: /^Platform Q4/u })).not.toBeInTheDocument();
    await expect.element(menu.getByRole('option', { name: board })).not.toBeInTheDocument();

    await userEvent.keyboard('copy');
    await expect.element(menu.getByRole('option', { name: /Copy link/ })).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await openMenu();
    await userEvent.keyboard('q4 copy');
    await expect.element(menu.getByRole('option', { name: /→ Copy link/ })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await openMenu();
    await userEvent.keyboard(SAMPLE_VIEW_BOARD.name);
    await expect.element(menu.getByRole('option', { name: board })).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    await expect
        .poll(() => router.currentRoute.value.path)
        .toBe(getProjectPath(SAMPLE_PROJECT, SAMPLE_VIEW_BOARD.number));
});

async function mountWithAnotherRepository(screen: string) {
    const router = await mount({ tracked: ['acme/web', 'acme/api'] });
    await router.push(screen);
    return router;
}

async function openOtherRepository() {
    await openMenu();
    await userEvent.keyboard('acme/api');
    await expect.element(page.getByRole('option', { name: /^acme\/api/u })).toBeInTheDocument();
}

async function openProject() {
    await openMenu();
    await userEvent.keyboard(SAMPLE_PROJECT.title);
    await expect.element(page.getByRole('option', { name: /^Platform Q4/u })).toBeInTheDocument();
}

async function openMenu() {
    await userEvent.keyboard('{ControlOrMeta>}k{/ControlOrMeta}');
    await expect.element(page.getByRole('listbox', { name: 'Command menu' })).toBeInTheDocument();
}

/** An update ready to run, whose toast `later` dismisses as the desktop app's does, leaving it to the status bar. */
function createUpdate(version: string) {
    const putOff = shallowRef(false);
    const update = createFakeUpdate({ activity: { kind: 'ready', version } });
    return {
        ...update,
        get notice(): UpdateNotice | null {
            return putOff.value ? { kind: 'ready', version } : null;
        },
        get offer(): UpdateOffer | null {
            return putOff.value ? null : { kind: 'ready', version };
        },
        later: vi.fn(() => {
            putOff.value = true;
        }),
    } satisfies AppUpdateShape;
}

/** The desktop app's updates, in the state given. */
function createFakeUpdate(state: Partial<UpdateState>) {
    const activity = state.activity ?? { kind: 'idle' };
    return {
        state: {
            version: '1.3.0',
            commit: null,
            stream: 'stable',
            canChoose: true,
            manual: false,
            checkedAt: null,
            activity,
            ...state,
        },
        notice: null,
        offer: activity.kind === 'installFailed' || activity.kind === 'ready' ? activity : null,
        check: vi.fn(),
        setStream: vi.fn(),
        restart: vi.fn(),
        later: vi.fn(),
        dismiss: vi.fn(),
        previousVersion: null,
        untoldChange: null,
        markUpdateTold: vi.fn(),
    } satisfies AppUpdateShape;
}

/** A GitHub whose search answers only when told to, and what it was asked. */
function createGitHubSearch() {
    const asked: string[] = [];
    const waiting = new Map<string, (answer: Response) => void>();
    const fetch: BrowserShape['fetch'] = (_input, init) => {
        const body = typeof init?.body === 'string' ? init.body : '';
        if (!body.includes('query RepositoryBrowseSearch')) {
            return Promise.resolve(Response.json({ message: 'Server Error' }, { status: 502 }));
        }

        const query = /"variables":\{"query":"(?<query>[^"]*)"/u.exec(body)?.groups?.query ?? '';
        asked.push(query);
        return new Promise(resolve => {
            waiting.set(query, resolve);
        });
    };

    return { asked, fetch, answer };

    function answer(query: string, names: readonly string[]) {
        const data: RepositoryBrowseSearchQuery = {
            search: {
                nodes: names.map(nameWithOwner => foundRepository(nameWithOwner)),
            },
        };
        waiting.get(query)?.(Response.json({ data }));
    }
}

/** A repository as GitHub's search answers with it. */
function foundRepository(nameWithOwner: string) {
    return {
        id: `R_${nameWithOwner}`,
        nameWithOwner,
        description: null,
        isPrivate: false,
        isArchived: false,
        pushedAt: null,
        viewerPermission: null,
        owner: { login: nameWithOwner.split('/')[0] ?? '' },
        issues: { totalCount: 0 },
        pullRequests: { totalCount: 0 },
    };
}

async function openRepositorySearch() {
    await userEvent.keyboard('{ControlOrMeta>}k{/ControlOrMeta}search repositories{Enter}');
    await expect.element(page.getByRole('textbox', { name: 'Search GitHub for a repository…' })).toHaveFocus();
}

/**
 * Presses `keys` and then lets the search's pause pass. The clock stands still meanwhile: under load keys can go
 * further apart than the pause, which would ask GitHub for the text so far.
 */
async function typeThenPause(keys: string) {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    onTestFinished(() => {
        vi.useRealTimers();
    });
    await userEvent.keyboard(keys);
    vi.advanceTimersByTime(400);
    vi.useRealTimers();
}

/** Long enough for an answer told to arrive to be drawn, were it kept. */
async function flushAnswers() {
    await new Promise(resolve => {
        setTimeout(resolve, 50);
    });
}

/** The app's commands for a signed-in user whose GitHub answers with `fetch`. */
function mountSigned(fetch: BrowserShape['fetch']) {
    const container = createAppContainer();
    container.set(Browser, createSignedInBrowser(fetch));
    return { container, router: render(container) };
}

interface MountOptions {
    /** `owner/name` of the repositories tracked; setting it makes mounting asynchronous. */
    readonly tracked?: readonly string[];
    /** The projects tracked, with what was read of them. */
    readonly projects?: readonly Project[];
}

/** The app's commands in an app of their own; `update` stands in for the desktop app's updates. */
function mount(update?: AppUpdateShape): ReturnType<typeof createRouter>;
function mount(options: MountOptions): Promise<ReturnType<typeof createRouter>>;
function mount(arg?: AppUpdateShape | MountOptions) {
    const update = arg && 'restart' in arg ? arg : undefined;
    const options = arg && !('restart' in arg) ? arg : undefined;
    const container = createAppContainer();
    if (update) {
        container.set(AppUpdate, update);
    }

    if (options === undefined) {
        return render(container);
    }

    container.set(Browser, createSignedInBrowser());
    const tracking = container.resolve(TrackingStore);
    return tracking.ready().then(() => {
        for (const nameWithOwner of options.tracked ?? []) {
            tracking.track({ repository: { nameWithOwner, id: `R_${nameWithOwner}` } });
        }

        for (const project of options.projects ?? []) {
            tracking.track({ project });
            container.resolve(ProjectStore).setProject(project);
        }

        return render(container);
    });
}

function createAppContainer() {
    const container = createContainer();
    container.set(LanguageContext, () => APP_LANGUAGE);
    // The frame is narrower than a phone's width: the computer's menu.
    container.set(PhoneLayout, createFixedPhoneLayout(false));
    setIndexedDbPersistence(container);
    return container;
}

function render(container: VueContainer) {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: REPOSITORY_PATH, name: 'repository', component: defineComponent({ render: () => null }) },
            { path: WORKFLOW_RUN_PATH, component: defineComponent({ render: () => null }) },
            ...PROJECT_PATHS.map(path => ({ path, component: defineComponent({ render: () => null }) })),
            { path: '/:path(.*)*', component: defineComponent({ render: () => null }) },
        ],
    });
    const host = document.createElement('div');
    document.body.append(host);
    // The update's toast beside them, as the shell has it: while it shows, its "Restart to update" is the menu's.
    const app = createApp({
        render: () => [h(AppCommands), h(Toaster, null, { default: () => h(UpdateReadyToast) })],
    });
    app.use(IocPlugin, { container });
    app.use(router);
    app.mount(host);
    onTestFinished(() => {
        app.unmount();
        host.remove();
    });
    return router;
}

import type { Container } from '@nzyme/ioc/Container.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { IocPlugin } from '@nzyme/vue-ioc/IocPlugin.js';
import { defineNuxtPlugin, useRouter } from 'nuxt/app';

import { CommitPersistence } from '@/commits/CommitPersistence.js';
import { installDesktop } from '@/desktop/installDesktop.js';
import { installNative } from '@/desktop/installNative.js';
import { AppLanguageContext } from '@/i18n/AppLanguageContext.js';
import { ProjectPersistence } from '@/projects/ProjectPersistence.js';
import { ProjectViewAnswers } from '@/projects/ProjectViewAnswers.js';
import { RepositoryPersistence } from '@/repos/RepositoryPersistence.js';
import { SettingsSync } from '@/settings/sync/SettingsSync.js';
import { UsageStatisticsFlag } from '@/settings/UsageStatisticsFlag.js';
import { NewVersion } from '@/shell/NewVersion.js';
import { createIndexedDbPersistence } from '@/store/IndexedDbPersistence.js';
import { ItemDetailPersistence } from '@/store/ItemDetailPersistence.js';
import { ItemLookedPersistence } from '@/store/ItemLookedPersistence.js';
import { ItemPersistence } from '@/store/ItemPersistence.js';
import { ItemStore } from '@/store/ItemStore.js';
import { LocalCopyVersion } from '@/store/LocalCopyVersion.js';
import { DetailPrefetch } from '@/sync/DetailPrefetch.js';
import { OutdatedTabReload } from '@/sync/OutdatedTabReload.js';
import { SyncEngine } from '@/sync/SyncEngine.js';
import { TrackingPersistence } from '@/tracking/TrackingPersistence.js';
import { WorkflowPersistence } from '@/workflows/WorkflowPersistence.js';

/** Creates the app's IoC container and registers the services every screen relies on. */
export default defineNuxtPlugin({
    name: 'ioc-plugin',
    setup(nuxtApp): Promise<void> | void {
        const container = createContainer();
        nuxtApp.vueApp.use(IocPlugin, { container });

        container.register(AppLanguageContext);
        // The server only prerenders the landing page, signed out: nothing below — the desktop code, the local copy
        // in IndexedDB, the sync — has anything to do there, and all of it needs the browser.
        if (import.meta.server) {
            return undefined;
        }

        // The native apps' code, in the native builds only (`__NATIVE__`), the desktop app's own in the desktop build
        // only (`__DESKTOP__`); the web builds drop both. It asks the native side for the token first; Nuxt waits for it
        // before the next plugin and the first route.
        if (__NATIVE__) {
            return installNative(container, useRouter()).then(() => {
                if (__DESKTOP__) {
                    installDesktop(container);
                }

                return startServices(container);
            });
        }

        startServices(container);
        // A newer deploy, which Nuxt polls for: the toast offers to reload. The native apps have their own updates.
        nuxtApp.hook('app:manifest:update', () => container.resolve(NewVersion).announce());
        return undefined;
    },
});

/** Registers the app's services and starts those that work from the start. */
function startServices(container: Container) {
    // One local copy per user, its parts kept through one connection.
    const persistence = createIndexedDbPersistence();
    container.set(ItemPersistence, persistence);
    container.set(ItemDetailPersistence, persistence);
    container.set(ItemLookedPersistence, persistence);
    container.set(RepositoryPersistence, persistence);
    container.set(TrackingPersistence, persistence);
    container.set(ProjectPersistence, persistence);
    container.set(WorkflowPersistence, persistence);
    container.set(CommitPersistence, persistence);
    container.set(LocalCopyVersion, persistence);
    // Started now rather than by the first list: the signed-in user's copy starts loading at once, and it is
    // there to delete when they sign out from a screen that never showed it.
    container.resolve(ItemStore);
    // Polls GitHub while a user is signed in, their copy is loaded and this tab is the one syncing it; stops by
    // itself when they sign out or another tab takes over.
    container.resolve(SyncEngine);
    // Brings this tab up to a newer githq that another tab opened, once that loses nothing.
    container.resolve(OutdatedTabReload);
    // Reads ahead the details of "my work" after each poll.
    container.resolve(DetailPrefetch);
    // Answers the saved views GitHub filters, shown in this tab or — while it syncs — in another.
    container.resolve(ProjectViewAnswers);
    // Keeps the settings in the user's settings repository once they turn it on; quiet while it is off.
    container.resolve(SettingsSync);
    // Keeps the device's usage statistics opt-out in step with the account's setting, for the pages without one.
    container.resolve(UsageStatisticsFlag);
}

import type { Container } from '@nzyme/ioc/Container.js';
import { Logger } from '@nzyme/logging/Logger.js';

import { AppUpdate } from '@/services/AppUpdate.js';
import { Browser } from '@/services/Browser.js';
import { WindowControls } from '@/services/WindowControls.js';
import { WINDOW_CONTROLS_OVERLAID } from '@/shell/windowControls.js';

import { createDesktopAppUpdate } from './DesktopAppUpdate.js';
import { createDesktopWindowControls } from './DesktopWindowControls.js';
import { installHistoryKeys } from './installHistoryKeys.js';
import { NativeBridge } from './NativeBridge.js';
import { QuitHint } from './QuitHint.js';

/**
 * Prepares the app for the desktop app's window (`packages/desktop`) with what is its own, after what it shares with the
 * phone app (`installNative`) and before any of its services start: the app's updates, the keys that go back and
 * forward, ⌘W's hint to quit with ⌘Q, and on a Mac the window controls over the sidebar. Only the desktop build calls it
 * (`__DESKTOP__`, `plugins/iocPlugin.ts`), so the web and mobile builds drop it with everything it imports.
 */
export function installDesktop(container: Container) {
    const bridge = container.resolve(NativeBridge);
    const logger = container.resolve(Logger);

    installHistoryKeys();

    container.set(
        AppUpdate,
        createDesktopAppUpdate({ bridge, logger, storage: container.resolve(Browser).localStorage }),
    );

    const quitHint = container.resolve(QuitHint);
    bridge
        .onCloseWindowPressed(() => quitHint.press())
        .catch((error: unknown) => {
            logger.warn('Could not listen to ⌘W', { error });
        });

    if (WINDOW_CONTROLS_OVERLAID) {
        container.set(WindowControls, createDesktopWindowControls({ bridge, logger }));
    }
}

import type { Container } from '@nzyme/ioc/Container.js';
import { Logger } from '@nzyme/logging/Logger.js';
import type { Router } from 'vue-router';

import { DeviceFlow } from '@/auth/DeviceFlow.js';
import { TokenVault } from '@/auth/TokenVault.js';
import { AppUpdate } from '@/services/AppUpdate.js';
import { Browser } from '@/services/Browser.js';
import { UploadAttachmentCommand } from '@/services/UploadAttachmentCommand.js';
import { WindowControls } from '@/services/WindowControls.js';
import { WINDOW_CONTROLS_OVERLAID } from '@/shell/windowControls.js';

import { createDesktopAppUpdate } from './DesktopAppUpdate.js';
import { createDesktopTokenVault } from './DesktopTokenVault.js';
import { createDesktopWindowControls } from './DesktopWindowControls.js';
import { interceptExternalLinks, withExternalLinks } from './externalLinks.js';
import type { ExternalLinksOptions } from './externalLinks.js';
import { installHistoryKeys } from './installHistoryKeys.js';
import { NativeBridge } from './NativeBridge.js';
import { createNativeDeviceFlow } from './NativeDeviceFlow.js';
import { NativeUploadAttachmentCommand } from './NativeUploadAttachmentCommand.js';
import { QuitHint } from './QuitHint.js';
import { withNativeJobLogs } from './withNativeJobLogs.js';

/**
 * Prepares the app for the desktop app's window (`packages/desktop`) before any of its services start: the token
 * from the OS credential store, an organization app's device sign-in run natively, pages outside the app opened in the system browser, jobs' logs read and attachments uploaded natively, the
 * app's updates, githq.dev pages shown in the window through `router`, and on a Mac the window controls over the sidebar, the keys that go back and forward and ⌘W's hint to quit with ⌘Q. The one way
 * in for the desktop code (`desktop/`): only the desktop build calls it (`__DESKTOP__`, `plugins/iocPlugin.ts`), so the
 * web builds drop it with everything it imports.
 */
export async function installDesktop(container: Container, router: Router) {
    // Throws outside the desktop app, before anything starts.
    const bridge = container.resolve(NativeBridge);
    const logger = container.resolve(Logger);

    // Read before the session starts: it reads its token at once, to open straight into the app.
    const stored = await bridge.loadToken();
    container.set(TokenVault, createDesktopTokenVault({ bridge, stored, logger }));
    // An organization's app signs in from Rust, never through githq.dev's Worker (githq's own: `BrowserSignIn`).
    container.set(DeviceFlow, createNativeDeviceFlow(bridge));
    // Uploads attachments from Rust too. Resolved on first use: the repository store it reads is set up after this.
    container.set(UploadAttachmentCommand, params => container.resolve(NativeUploadAttachmentCommand)(params));

    const external: ExternalLinksOptions = {
        appUrl: window.location.href,
        open: url => {
            bridge.openExternal(url).catch((error: unknown) => {
                logger.warn('Could not open a page in the browser', { error });
            });
        },
        openInApp: address => {
            router.push(address).catch((error: unknown) => {
                logger.warn('Could not open a githq page in the app', { error });
            });
        },
    };
    container.set(Browser, withNativeJobLogs(withExternalLinks(container.resolve(Browser), external), bridge));
    interceptExternalLinks(document, external);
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

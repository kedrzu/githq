import type { Container } from '@nzyme/ioc/Container.js';
import { Logger } from '@nzyme/logging/Logger.js';
import type { Router } from 'vue-router';

import { DeviceFlow } from '@/auth/DeviceFlow.js';
import { TokenVault } from '@/auth/TokenVault.js';
import { Browser } from '@/services/Browser.js';
import { UploadAttachmentCommand } from '@/services/UploadAttachmentCommand.js';

import { createDesktopTokenVault } from './DesktopTokenVault.js';
import { interceptExternalLinks, withExternalLinks } from './externalLinks.js';
import type { ExternalLinksOptions } from './externalLinks.js';
import { NativeBridge } from './NativeBridge.js';
import { createNativeDeviceFlow } from './NativeDeviceFlow.js';
import { NativeUploadAttachmentCommand } from './NativeUploadAttachmentCommand.js';
import { withNativeJobLogs } from './withNativeJobLogs.js';

/**
 * Prepares the app for a native app's window — the desktop app's (`packages/desktop`) or the phone app's — before any
 * of its services start, with what both share: the token from the OS credential store, an organization app's device
 * sign-in run natively, pages outside the app opened in the system browser, githq.dev pages shown in the window through
 * `router`, jobs' logs read and attachments uploaded natively. The one way in for the native code (`desktop/`): only the
 * native builds call it (`__NATIVE__`, `plugins/iocPlugin.ts`), so the web builds drop it with everything it imports.
 * What is the desktop app's own follows it: `installDesktop`.
 */
export async function installNative(container: Container, router: Router) {
    // Throws outside a native app, before anything starts.
    const bridge = container.resolve(NativeBridge);
    const logger = container.resolve(Logger);

    // Read before the session starts: it reads its token at once, to open straight into the app.
    const stored = await bridge.loadToken();
    container.set(TokenVault, createDesktopTokenVault({ bridge, stored, logger }));
    // An organization's app signs in from Rust, never through githq.dev's Worker.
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
}

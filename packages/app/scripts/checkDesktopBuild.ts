import path from 'node:path';

import { checkNativeBuild } from './checkNativeBuild.js';
import {
    DESKTOP_MARKERS,
    DEV_SIGN_IN_MARKERS,
    MOBILE_MARKERS,
    NATIVE_MARKERS,
    WEB_MARKERS,
} from './checkProductionBuild.js';

// Runs after every desktop build (`bun --cwd packages/app build:desktop`, `GITHQ_TARGET=desktop`): proves that the
// app the desktop app bundles (`packages/desktop`) is the app, with the native code it shares with the phone app and
// its own, without the development sign-in, the phone app's own (mobile D7) or the web's own code, and that it is the SPA shell with no landing page, no
// beacon and no docs (`checkNativeBuild.ts`). Its folder is not the one the Worker serves (`.output/public`).

const OUTPUT = path.join(import.meta.dirname, '../.output-desktop/public');

if (import.meta.main) {
    const count = await checkNativeBuild({
        output: OUTPUT,
        app: 'desktop',
        present: [...NATIVE_MARKERS, ...DESKTOP_MARKERS],
        absent: [...DEV_SIGN_IN_MARKERS, ...WEB_MARKERS, ...MOBILE_MARKERS],
    });
    console.info(
        `Desktop build checked: ${count} files, the shell, with the native and the desktop code, no development sign-in, none of the phone app's own, none of the web's own, no landing page or its pictures, no beacon loader, no docs.`,
    );
}

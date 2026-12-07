import path from 'node:path';

import { checkNativeBuild } from './checkNativeBuild.js';
import {
    DESKTOP_MARKERS,
    DEV_SIGN_IN_MARKERS,
    MOBILE_MARKERS,
    NATIVE_MARKERS,
    WEB_MARKERS,
} from './checkProductionBuild.js';

// Runs after every mobile build (`bun --cwd packages/app build:mobile`, `GITHQ_TARGET=mobile`): proves that the app
// the phone app bundles is the app, with the native code it shares with the desktop app and its own (its sign-in, with the token sign-in), without any of the desktop
// app's own (mobile D7), the development sign-in or the web's own code, and that it is the SPA shell with no landing
// page, no beacon and no docs (`checkNativeBuild.ts`). Its folder is not the one the Worker serves (`.output/public`).

const OUTPUT = path.join(import.meta.dirname, '../.output-mobile/public');

if (import.meta.main) {
    const count = await checkNativeBuild({
        output: OUTPUT,
        app: 'mobile',
        present: [...NATIVE_MARKERS, ...MOBILE_MARKERS],
        absent: [...DESKTOP_MARKERS, ...DEV_SIGN_IN_MARKERS, ...WEB_MARKERS],
    });
    console.info(
        `Mobile build checked: ${count} files, the shell, with the native code and the phone app's own, none of the desktop's own, no development sign-in, none of the web's own, no landing page or its pictures, no beacon loader, no docs.`,
    );
}

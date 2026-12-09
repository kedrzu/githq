import { readFile } from 'node:fs/promises';
import path from 'node:path';

import type { BuildMarker } from './BuildMarker.js';
import { checkAppSiteAssociation } from './checkAppSiteAssociation.js';
import { appFiles, checkDocsPresent } from './checkDocs.js';
import { checkPrerenderedPages, hasBeaconLoader } from './checkPrerenderedPages.js';
import { readBuiltFiles, readBuiltPaths } from './readBuiltFiles.js';
import type { BuiltFile } from './readBuiltFiles.js';

// Runs after every production build (`bun --cwd packages/app build`, `GITHQ_TARGET=production`): proves that
// what the Worker will serve has nothing of local development or of the native apps in it — the prerendered landing
// page (`_landing.html`) included — and that it has the SPA shell, the landing page (`checkPrerenderedPages.ts`) and the
// docs (`checkDocs.ts`). The markers are looked for in the app's own files: the docs are not built from its code.
// The sign-in with a pasted token is in `nuxt dev` and the local build only — the landing page imports it under
// `import.meta.dev || __LOCAL_BUILD__`, which the production build turns into `false`; the native code is in the
// native builds only, behind `__NATIVE__` (the desktop app's own behind `__DESKTOP__`, the phone app's behind `__MOBILE__`), and the desktop links' web code
// in the web builds only, behind `!__NATIVE__`.

const OUTPUT = path.join(import.meta.dirname, '../.output/public');

/**
 * Text only the development sign-in (`auth/DevTokenForm.vue`) puts into a build: its chunk's name and pieces of
 * its texts. Pieces without short words, which the translation compiler glues with no-break spaces (and the
 * build may write as escapes). The production build must have none, the local one
 * all (`checkLocalBuild.ts`) — which also proves they are found when there.
 */
export const DEV_SIGN_IN_MARKERS: readonly BuildMarker[] = [
    { text: 'DevTokenForm', what: 'the development sign-in form' },
    { text: '(dev only)', what: 'the development sign-in title' },
    { text: 'read:org scopes, e.g.', what: 'the development sign-in hint' },
];

/**
 * Text only the native code both native apps share (`desktop/installNative.ts`) puts into a build: the native side Tauri
 * injects into the window and the commands the token is read, a page opened in the system browser, an organization
 * app's device sign-in started, a job's log read and an attachment uploaded with; and Settings' changelog, under each
 * app's own Updates. The production build must have none;
 * the desktop and mobile builds must have all (`checkDesktopBuild.ts`, `checkMobileBuild.ts`).
 */
export const NATIVE_MARKERS: readonly BuildMarker[] = [
    { text: '__TAURI_INTERNALS__', what: "Tauri's native side" },
    { text: 'token_load', what: "the native apps' token vault" },
    { text: 'open_external', what: "the native apps' links opened in the browser" },
    { text: 'device_start', what: "the native apps' device sign-in" },
    { text: 'read_job_log', what: "the native apps' log reader" },
    { text: 'upload_attachment', what: "the native apps' attachment uploads" },
    { text: 'ChangelogSection', what: "Settings' Changelog section" },
    { text: 'changelog shows', what: "the text of Settings' Changelog section" },
];

/**
 * Text only the desktop app's own code (`desktop/installDesktop.ts` and what is behind `__DESKTOP__`) puts into a build:
 * the command its sign-in in the browser starts with, the update notice with the command it restarts with, the opened
 * links, the toasts of an update ready, after an update and of ⌘W's hint, Settings' Updates section, and the window
 * controls' full-screen query. The production and mobile builds must have none; the desktop build must have
 * all (`checkDesktopBuild.ts`).
 */
export const DESKTOP_MARKERS: readonly BuildMarker[] = [
    { text: 'loopback_start', what: "the desktop app's sign-in in the browser" },
    { text: 'update_restart', what: "the desktop app's updater" },
    { text: 'link_take', what: "the desktop app's opened links" },
    { text: 'UpdateSegment', what: "the desktop app's update notice" },
    { text: 'UpdatesSection', what: "Settings' Updates section" },
    { text: 'Official versions, released', what: "the text of Settings' Updates section" },
    { text: 'UpdatedToast', what: 'the toast saying the app updated' },
    { text: 'UpdateReadyToast', what: 'the toast offering an update' },
    { text: 'QuitHintToast', what: "the toast of ⌘W's hint to quit" },
    { text: 'is_fullscreen', what: "the desktop app's window controls" },
];

/**
 * Text only the phone app's own code (what is behind `__MOBILE__`) puts into a build: its sign-in, with the command
 * opening iOS's sign-in sheet and the link to the sign-in with a pasted token, and that sign-in's page and its text
 * (mobile D6, Apple's reviewers' way in); Settings' Updates in the phone app and its text (mobile IP10, IP11). Pieces without one- or two-letter words, which the translation compiler glues
 * with no-break spaces. The production and desktop builds must have none; the mobile build must have all
 * (`checkMobileBuild.ts`).
 */
export const MOBILE_MARKERS: readonly BuildMarker[] = [
    { text: 'MobileSignInPage', what: "the phone app's sign-in" },
    { text: 'plugin:auth-session|start', what: "the phone app's sign-in sheet" },
    { text: 'TokenSignInPage', what: "the phone app's sign-in with a token" },
    { text: 'project and read:org scopes.', what: "the text of the phone app's sign-in with a token" },
    { text: 'MobileUpdates', what: "the phone app's Updates section" },
    { text: 'Updates come from', what: "the text of the phone app's Updates section" },
];

/**
 * Text only the web's code puts into a build: the toast of a newer deploy, which the native apps, with their own updates,
 * never show, and the links to the desktop app (`desktopLinks/`) — the hand-off of a page's link, its screen and the
 * Settings switch — and the page the desktop app's sign-in leaves the system browser on (`/auth/desktop`). Not the command opening the screen there: its title is its definition's, and every build has every
 * definition (commands D2); its binding has no text of its own. The production build must have all; the desktop and
 * mobile builds must have none (`checkDesktopBuild.ts`, `checkMobileBuild.ts`).
 */
export const WEB_MARKERS: readonly BuildMarker[] = [
    { text: 'NewVersionToast', what: "the web's toast of a newer deploy" },
    { text: 'DesktopHandOff', what: 'the hand-off of a link to the desktop app' },
    { text: 'githq.stayHere', what: "the hand-off's mark that a tab stays on the web" },
    { text: 'Open here instead', what: 'the text of the hand-off screen' },
    { text: 'OpenLinksSwitch', what: "Settings' switch to open links in the desktop app" },
    { text: 'Opens githq links', what: "the text of Settings' switch" },
    { text: 'DesktopSignInDoneScreen', what: "the page the desktop app's sign-in leaves the browser on" },
    { text: 'GitHub sent you back.', what: "the text of the desktop app's sign-in page in the browser" },
];

/** Text the app's sign-in puts into every build: without it the check would pass on files that are not the app. */
export const APP_MARKER = '/api/auth/authorize';

async function checkProductionBuild() {
    const builtFiles = await readBuiltFiles(OUTPUT);
    const files = appFiles(builtFiles);
    const paths = new Set(await readBuiltPaths(OUTPUT));

    const problems = [
        ...checkPrerenderedPages(files, paths),
        ...checkDocsPresent(paths),
        ...checkDocsBeaconLoader(builtFiles),
    ];
    // Read here: it has no extension, so it is not among `files`, and a build without it fails the read.
    const association = await readFile(path.join(OUTPUT, '.well-known/apple-app-site-association'), 'utf8');
    problems.push(...checkAppSiteAssociation(association, [...paths]));
    for (const file of files) {
        for (const { text, what } of [
            ...DEV_SIGN_IN_MARKERS,
            ...NATIVE_MARKERS,
            ...DESKTOP_MARKERS,
            ...MOBILE_MARKERS,
        ]) {
            if (file.content.includes(text)) {
                problems.push(`${file.path}: ${what} (${text})`);
            }
        }
    }

    for (const { text, what } of [{ text: APP_MARKER, what: 'the sign-in' }, ...WEB_MARKERS]) {
        if (!files.some(file => file.content.includes(text))) {
            problems.push(`${what} (${text}) is in none of the files`);
        }
    }

    if (problems.length > 0) {
        throw new Error(
            `The production build is not fit to ship:\n${problems.map(problem => `- ${problem}`).join('\n')}`,
        );
    }

    console.info(
        `Production build checked: ${files.length} files, the shell, the landing page and the docs, the beacon loader on the landing page and the docs only, no development sign-in, no native code, none of the phone app's own, the web's own, the Universal Links file.`,
    );
}

/**
 * Checks that every page of the docs inlines the loader of the usage statistics beacon (`packages/docs/.vitepress/config.ts`),
 * by its site token: VitePress minifies the script. Read apart from the app's files, which leave the docs out (`appFiles`).
 */
function checkDocsBeaconLoader(builtFiles: readonly BuiltFile[]) {
    return builtFiles
        .filter(file => file.path.startsWith('docs/') && file.path.endsWith('.html') && !hasBeaconLoader(file))
        .map(file => `${file.path}: the loader of the usage statistics beacon is missing`);
}

if (import.meta.main) {
    await checkProductionBuild();
}

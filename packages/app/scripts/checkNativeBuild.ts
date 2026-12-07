import { checkDocsAbsent } from './checkDocs.js';
import { checkAppShell, hasBeaconLoader } from './checkPrerenderedPages.js';
import { APP_MARKER } from './checkProductionBuild.js';
import { readBuiltFiles, readBuiltPaths } from './readBuiltFiles.js';

/** A text a build must carry, or must not, and what it stands for. */
export interface BuildMarker {
    readonly text: string;
    readonly what: string;
}

/** What a native build is checked for. */
export interface CheckNativeBuildParams {
    /** The build's `public` folder. */
    readonly output: string;
    /** Which app bundles it, for the messages: `desktop`, `mobile`. */
    readonly app: string;
    /** Text at least one of its files must carry, besides the sign-in's. */
    readonly present: readonly BuildMarker[];
    /** Text none of its files may carry. */
    readonly absent: readonly BuildMarker[];
}

/**
 * What is wrong with a native build (`GITHQ_TARGET=desktop` or `mobile`): `/` in its window — `index.html` — must be
 * the SPA shell, with no landing page anywhere, nor its pictures, no beacon loader and no docs (the app opens
 * githq.dev/docs in the browser); every `present` marker in some file, no `absent` one in any. Answers the number of
 * files read, for the script's summary.
 */
export async function checkNativeBuild(params: CheckNativeBuildParams) {
    const { output, app, present, absent } = params;
    const files = await readBuiltFiles(output);
    const paths = await readBuiltPaths(output);

    const problems = [...checkAppShell(files), ...checkDocsAbsent(paths)];
    if (files.some(file => file.path === '_landing.html')) {
        problems.push(`_landing.html: the ${app} app has no landing page`);
    }
    if (paths.some(file => file.startsWith('landing/'))) {
        problems.push(`landing/: the landing page's pictures, for a page the ${app} app does not have`);
    }
    for (const file of files) {
        if (file.path.endsWith('.html') && hasBeaconLoader(file)) {
            problems.push(`${file.path}: the ${app} app loads no usage statistics beacon`);
        }
    }

    for (const { text, what } of [{ text: APP_MARKER, what: 'the sign-in' }, ...present]) {
        if (!files.some(file => file.content.includes(text))) {
            problems.push(`${what} (${text}) is in none of the files`);
        }
    }

    for (const file of files) {
        for (const { text, what } of absent) {
            if (file.content.includes(text)) {
                problems.push(`${file.path}: ${what} (${text})`);
            }
        }
    }

    if (problems.length > 0) {
        throw new Error(`The ${app} build is not fit to ship:\n${problems.map(problem => `- ${problem}`).join('\n')}`);
    }

    return files.length;
}

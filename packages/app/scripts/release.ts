import { execFileSync } from 'node:child_process';
import { appendFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { ReleaseCommit, ReleaseMode } from './releasePlan.js';
import {
    checkTitle,
    composeUpdaterManifest,
    developmentVersion,
    findLastStableTag,
    hasNoCode,
    isUserVisibleSubject,
    planRelease,
    renderNotes,
} from './releasePlan.js';

// The release CLI that CI runs with plain bun, without `bun install`:
//   release.ts check-title <title> --files <file>
//     <file> is the PR's changed paths, the output of `git diff -z --name-only --no-renames`. Outputs `code=true|false`.
//   release.ts plan --mode <preview|stable> --notes <file>
//   release.ts development-plan --files <file>
//     <file> is as for check-title. Outputs `version=<version>` of the Development build, the same split as the iPhone
//     app takes it (mobile D5: `app-version=0.3.0`, `build-number=214` for `0.3.0-dev.214`), and `build=true|false`, false
//     only when the changed paths are all documentation.
//   release.ts updater-manifest --version <version> --download-url <url> --assets <file> --signatures <dir> --out <file>
//     <file> is the release's assets as GitHub lists them, <dir> holds its `.sig` files. Writes `latest.json` to --out.
// It reads local git, its arguments and the files it is given; `plan` also asks GitHub, through `gh` and its GH_TOKEN,
// for the login of each user-visible commit's author. Git and gh are spawned with an argument array, never through a
// shell, so a title or a commit subject stays data.

const MODES: string[] = ['preview', 'stable'];
const USAGE =
    'usage: release.ts check-title <title> --files <file> | plan --mode <preview|stable> --notes <file> | development-plan --files <file> | updater-manifest --version <version> --download-url <url> --assets <file> --signatures <dir> --out <file>';

function git(...args: string[]): string[] {
    const output = execFileSync('git', args, { encoding: 'utf8' });
    return output.split('\n').filter(line => line !== '');
}

/** One line in the form GitHub Actions reports as an error, and a non-zero exit. */
function fail(message: string): never {
    console.info(`::error::${message}`);
    process.exit(1);
}

/** Prints the outcome, and shows it on the run's summary page too. */
function report(text: string) {
    console.info(text);
    if (process.env.GITHUB_STEP_SUMMARY) {
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
    }
}

function option(args: string[], name: string): string | undefined {
    const index = args.indexOf(name);
    return index === -1 ? undefined : args[index + 1];
}

function isMode(value: string | undefined): value is ReleaseMode {
    return value !== undefined && MODES.includes(value);
}

function plan(args: string[]) {
    const mode = option(args, '--mode');
    const notesFile = option(args, '--notes');
    if (!isMode(mode)) {
        fail(`--mode must be one of ${MODES.join(', ')}`);
    }
    if (!notesFile) {
        fail('--notes <file> is required');
    }

    // The version grows from the last stable tag HEAD contains.
    const mergedTags = git('tag', '-l', 'v*', '--merged', 'HEAD');
    const lastStable = findLastStableTag(mergedTags);
    // A subject is one line, so the first NUL splits each line into the hash and the subject.
    const log = git('log', '--format=%H%x00%s', lastStable ? `${lastStable}..HEAD` : 'HEAD').map(line => {
        const separator = line.indexOf('\0');
        return { sha: line.slice(0, separator), subject: line.slice(separator + 1) };
    });
    const subjects = log.map(({ subject }) => subject);

    const result = planRelease({ subjects, tags: mergedTags });
    if (result.kind === 'nothing') {
        const reason = 'Nothing to release: no feature, fix, performance or breaking change since the last stable tag.';
        if (mode === 'preview') {
            report(reason);
            return;
        }
        fail(reason);
    }

    const repository = process.env.GITHUB_REPOSITORY ?? 'kedrzu/githq';
    const policyUrl = `https://github.com/${repository}#code-signing-policy`;
    // Only the commits the notes list are worth a request.
    const commits: ReleaseCommit[] = log.map(({ sha, subject }) => ({
        subject,
        author: isUserVisibleSubject(subject) ? readAuthor(repository, sha) : null,
    }));
    const notes = renderNotes({ commits, policyUrl });
    writeFileSync(notesFile, notes);

    report(`Next release: ${result.tag}\n\n${notes}`);
    // A preview outputs no tag: the jobs that build and publish key off its absence.
    if (mode !== 'preview' && process.env.GITHUB_OUTPUT) {
        appendFileSync(process.env.GITHUB_OUTPUT, `tag=${result.tag}\n`);
    }
}

/**
 * The GitHub login of a commit's author, `null` when GitHub links the commit to no account. A failing call fails the run
 * rather than leaving holes in the notes.
 */
function readAuthor(repository: string, sha: string): string | null {
    let login: string;
    try {
        login = execFileSync('gh', ['api', `repos/${repository}/commits/${sha}`, '--jq', '.author.login // ""'], {
            encoding: 'utf8',
        }).trim();
    } catch {
        fail(`could not read the author of ${sha} from GitHub`);
    }
    return login === '' ? null : login;
}

function main(args: string[]) {
    const [command, ...rest] = args;
    if (command === 'check-title') {
        checkTitleCommand(rest);
    } else if (command === 'plan') {
        plan(rest);
    } else if (command === 'development-plan') {
        developmentPlan(rest);
    } else if (command === 'updater-manifest') {
        updaterManifest(rest);
    } else {
        fail(USAGE);
    }
}

function readFiles(args: string[]): string[] {
    const listFile = option(args, '--files');
    // A list that was lost must not read as an empty one, which passes.
    if (!listFile) {
        fail(USAGE);
    }
    return readFileSync(listFile, 'utf8')
        .split('\0')
        .filter(file => file !== '');
}

function developmentPlan(args: string[]) {
    const files = readFiles(args);
    const tags = git('tag', '-l', 'v*', '--merged', 'HEAD');
    const [count] = git('rev-list', '--count', 'HEAD');
    const version = developmentVersion({ tags, commitCount: Number(count) });
    const build = !hasNoCode(files);

    report(
        build
            ? `Development build ${version}`
            : `No Development build: only documentation changed since the published build.`,
    );
    if (process.env.GITHUB_OUTPUT) {
        const [appVersion] = version.split('-', 1);
        appendFileSync(
            process.env.GITHUB_OUTPUT,
            `version=${version}\napp-version=${appVersion}\nbuild-number=${count}\nbuild=${build}\n`,
        );
    }
}

function updaterManifest(args: string[]) {
    const version = option(args, '--version');
    const downloadUrl = option(args, '--download-url');
    const assetsFile = option(args, '--assets');
    const signaturesDir = option(args, '--signatures');
    const out = option(args, '--out');
    if (!version || !downloadUrl || !assetsFile || !signaturesDir || !out) {
        fail(USAGE);
    }

    const assets = JSON.parse(readFileSync(assetsFile, 'utf8')) as { name: string }[];
    const signatures = Object.fromEntries(
        readdirSync(signaturesDir).map(name => [name, readFileSync(path.join(signaturesDir, name), 'utf8')]),
    );
    const result = composeUpdaterManifest({
        version,
        pubDate: new Date().toISOString(),
        downloadUrl,
        assets: assets.map(asset => asset.name),
        signatures,
    });
    if (!result.valid) {
        fail(result.reason);
    }
    writeFileSync(out, JSON.stringify(result.manifest, null, 2));
}

function checkTitleCommand([title, ...options]: string[]) {
    const files = readFiles(options);
    const check = checkTitle(title ?? '', files);
    if (!check.valid) {
        fail(check.reason);
    }
    if (process.env.GITHUB_OUTPUT) {
        appendFileSync(process.env.GITHUB_OUTPUT, `code=${!hasNoCode(files)}\n`);
    }
}

if (import.meta.main) {
    main(process.argv.slice(2));
}

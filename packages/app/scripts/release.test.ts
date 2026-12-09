import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CLI = path.join(import.meta.dirname, 'release.ts');
// Stands in for gh, so a test never calls the real GitHub: logs its arguments, then answers FAKE_GH_LOGIN or fails.
const FAKE_GH = `#!/bin/sh
printf '%s\\n' "$*" >> "$FAKE_GH_LOG"
if [ -n "$FAKE_GH_FAIL" ]; then exit 1; fi
printf '%s\\n' "$FAKE_GH_LOGIN"
`;

// Never inherit anything that could point git at the real repository.
function cleanEnv(extra: Record<string, string> = {}): Record<string, string> {
    const env: Record<string, string> = {};
    for (const [key, value] of Object.entries(process.env)) {
        if (value !== undefined && !key.startsWith('GIT_') && !key.startsWith('GITHUB_')) {
            env[key] = value;
        }
    }
    return { ...env, ...extra };
}

let dir: string;
let bin: string;

beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'release-cli-'));
    bin = mkdtempSync(path.join(tmpdir(), 'release-cli-bin-'));
    writeFileSync(path.join(bin, 'gh'), FAKE_GH);
    chmodSync(path.join(bin, 'gh'), 0o755);
    git('init', '--initial-branch=main');
});

afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    rmSync(bin, { recursive: true, force: true });
});

function git(...args: string[]) {
    const result = spawnSync(
        'git',
        [
            '-c',
            'user.name=Test',
            '-c',
            'user.email=test@example.com',
            '-c',
            'commit.gpgsign=false',
            '-c',
            'tag.gpgsign=false',
            ...args,
        ],
        { cwd: dir, env: cleanEnv(), encoding: 'utf8' },
    );
    expect(result.status).toBe(0);
}

function commit(subject: string) {
    git('commit', '--allow-empty', '--no-verify', '-m', subject);
}

function run(args: string[], extra: Record<string, string> = {}) {
    const result = spawnSync('bun', [CLI, ...args], { cwd: dir, env: cleanEnv(extra), encoding: 'utf8' });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

// `gh` sets the fake gh's answer, `octocat` when not given.
function plan(mode: string, gh: Record<string, string> = {}) {
    const notes = path.join(dir, '..', `${path.basename(dir)}-notes.md`);
    const output = path.join(dir, '..', `${path.basename(dir)}-output`);
    const ghLog = path.join(bin, 'calls');
    const result = run(['plan', '--mode', mode, '--notes', notes], {
        GITHUB_OUTPUT: output,
        PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}`,
        FAKE_GH_LOG: ghLog,
        FAKE_GH_LOGIN: 'octocat',
        ...gh,
    });
    const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : undefined);
    const files = { notes: read(notes), output: read(output), ghCalls: read(ghLog)?.trim().split('\n') ?? [] };
    rmSync(notes, { force: true });
    rmSync(output, { force: true });
    rmSync(ghLog, { force: true });
    return { ...result, ...files };
}

function checkTitle(title: string, list: string) {
    const files = path.join(dir, 'files');
    const output = path.join(dir, 'output');
    writeFileSync(files, list);
    const result = run(['check-title', title, '--files', files], { GITHUB_OUTPUT: output });
    return { ...result, output: existsSync(output) ? readFileSync(output, 'utf8') : undefined };
}

function expectOneError(status: number | null, stdout: string) {
    expect(status).not.toBe(0);
    const lines = stdout.trim().split('\n');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith('::error::');
}

describe('check-title', () => {
    test('accepts a conventional title and outputs that it touches code', () => {
        const result = checkTitle('feat: add things', 'README.md\0src/a.ts\0');
        expect(result.status).toBe(0);
        expect(result.output).toBe('code=true\n');
    });

    test('rejects a bad title with one ::error:: line and no output', () => {
        const result = checkTitle('Add things; $(rm -rf /)', 'src/a.ts\0');
        expectOneError(result.status, result.stdout);
        expect(result.output).toBeUndefined();
    });

    test('reads a NUL-separated list with a non-ASCII path, naming the path whole', () => {
        const result = checkTitle('docs: add things', 'README.md\0packages/zażółć.ts\0');
        expectOneError(result.status, result.stdout);
        expect(result.stdout).toContain('"packages/zażółć.ts"');
        expect(result.stdout).not.toContain('README.md');
    });

    test('outputs no code for a list of only documentation', () => {
        const result = checkTitle('docs: add things', 'README.md\0docs/zażółć.png\0');
        expect(result.status).toBe(0);
        expect(result.output).toBe('code=false\n');
    });

    test('an empty file is an empty list: nothing rejected, counted as code', () => {
        const result = checkTitle('docs: add things', '');
        expect(result.status).toBe(0);
        expect(result.output).toBe('code=true\n');
    });

    test.each([
        [['check-title', 'feat: a']],
        [['check-title', 'feat: a', '--files']],
        [['check-title', '--files', 'x']],
    ])('%p fails with the usage line rather than reading as an empty list', args => {
        const result = run(args);
        expectOneError(result.status, result.stdout);
        expect(result.stdout).toContain('usage:');
    });

    test('a list that cannot be read fails and outputs nothing', () => {
        const output = path.join(dir, 'output');
        const result = run(['check-title', 'feat: a', '--files', path.join(dir, 'missing')], { GITHUB_OUTPUT: output });
        expect(result.status).not.toBe(0);
        expect(existsSync(output)).toBe(false);
    });
});

describe('plan', () => {
    test('reads conventional and old-style subjects and outputs the tag', () => {
        commit('Old style title');
        commit('feat: add search (#3)');
        commit('fix: crash on start');
        const result = plan('stable');
        expect(result.status).toBe(0);
        expect(result.output).toBe('tag=v0.1.0\n');
        expect(result.notes).toContain('- Add search #3 by @octocat\n');
        expect(result.notes).toContain('- Crash on start by @octocat\n');
        expect(result.notes).not.toContain('Old style');
        expect(result.notes).toContain('https://github.com/kedrzu/githq#code-signing-policy');
        expect(result.stdout).toContain('v0.1.0');
    });

    test('asks GitHub for the author of each user-visible commit only, in the repository it runs for', () => {
        commit('feat: add search (#3)');
        commit('chore: tidy');
        const result = plan('stable', { FAKE_GH_LOGIN: 'octocat', GITHUB_REPOSITORY: 'someone/fork' });
        expect(result.status).toBe(0);
        expect(result.ghCalls).toEqual([
            expect.stringMatching(/^api repos\/someone\/fork\/commits\/[0-9a-f]{40} --jq \.author\.login \/\/ ""$/),
        ]);
    });

    test('a commit GitHub links to no account is listed without an author', () => {
        commit('feat: add search (#3)');
        const result = plan('stable', { FAKE_GH_LOGIN: '' });
        expect(result.status).toBe(0);
        expect(result.notes).toContain('- Add search #3\n');
    });

    test('a failing gh fails the run without notes or a tag', () => {
        commit('feat: add search (#3)');
        const result = plan('stable', { FAKE_GH_FAIL: '1' });
        expectOneError(result.status, result.stdout);
        expect(result.notes).toBeUndefined();
        expect(result.output).toBeUndefined();
    });

    test('ignores commits before the last stable tag', () => {
        commit('feat: first');
        git('tag', 'v0.1.0');
        commit('fix: later');
        const result = plan('stable');
        expect(result.output).toBe('tag=v0.1.1\n');
        expect(result.notes).toContain('Later');
        expect(result.notes).not.toContain('First');
    });

    test('preview prints the tag and notes but outputs no tag', () => {
        commit('feat: first');
        const result = plan('preview');
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('v0.1.0');
        expect(result.notes).toContain('First');
        expect(result.output).toBeUndefined();
    });

    test('nothing to release fails for stable without output or notes', () => {
        commit('feat: first');
        git('tag', 'v0.1.0');
        commit('chore: housekeeping');
        const result = plan('stable');
        expect(result.status).not.toBe(0);
        expect(result.stdout.trim().split('\n')).toHaveLength(1);
        expect(result.stdout).toStartWith('::error::');
        expect(result.output).toBeUndefined();
        expect(result.notes).toBeUndefined();
    });

    test('nothing to release in a preview says so and exits zero', () => {
        commit('chore: housekeeping');
        const result = plan('preview');
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('Nothing to release');
        expect(result.output).toBeUndefined();
        expect(result.notes).toBeUndefined();
    });

    test('rejects an unknown mode and a missing notes file', () => {
        commit('feat: first');
        const mode = run(['plan', '--mode', 'bogus', '--notes', 'x.md']);
        expect(mode.status).not.toBe(0);
        expect(mode.stdout).toStartWith('::error::');
        const notes = run(['plan', '--mode', 'stable']);
        expect(notes.status).not.toBe(0);
        expect(notes.stdout).toStartWith('::error::');
    });
});

describe('development-plan', () => {
    function developmentPlan(list: string) {
        const files = path.join(dir, 'files');
        const output = path.join(dir, 'output');
        writeFileSync(files, list);
        const result = run(['development-plan', '--files', files], { GITHUB_OUTPUT: output });
        return { ...result, output: existsSync(output) ? readFileSync(output, 'utf8') : undefined };
    }

    test('outputs the next minor with the commit count of HEAD, from the merged tags only, and its iPhone split', () => {
        commit('feat: first');
        git('tag', 'v0.2.0');
        commit('fix: second');
        git('tag', 'v0.9.0');
        git('reset', '--hard', 'HEAD~1');
        commit('Old style title');
        const result = developmentPlan('a.ts\0');
        expect(result.status).toBe(0);
        expect(result.output).toBe('version=0.3.0-dev.2\napp-version=0.3.0\nbuild-number=2\nbuild=true\n');
    });

    test('a documentation-only list builds nothing, whatever the commit titles say', () => {
        commit('feat: first');
        const result = developmentPlan('docs/a.md\0README.md\0');
        expect(result.output).toBe('version=0.1.0-dev.1\napp-version=0.1.0\nbuild-number=1\nbuild=false\n');
    });

    test('a missing list fails with the usage line and outputs nothing', () => {
        commit('feat: first');
        const output = path.join(dir, 'output');
        const result = run(['development-plan'], { GITHUB_OUTPUT: output });
        expectOneError(result.status, result.stdout);
        expect(result.stdout).toContain('usage:');
        expect(existsSync(output)).toBe(false);
    });
});

describe('updater-manifest', () => {
    test('writes the manifest from the listed assets and the signature files', () => {
        const signature = 'githq_x64.app.tar.gz.sig';
        const assets = path.join(dir, 'assets.json');
        const signatures = path.join(dir, 'signatures');
        const out = path.join(dir, 'latest.json');
        writeFileSync(assets, JSON.stringify([{ name: 'githq_x64.app.tar.gz' }, { name: signature }]));
        mkdirSync(signatures);
        writeFileSync(path.join(signatures, signature), 'the signature');
        const result = run([
            'updater-manifest',
            '--version',
            '0.2.0',
            '--download-url',
            'https://example.com/v0.2.0',
            '--assets',
            assets,
            '--signatures',
            signatures,
            '--out',
            out,
        ]);
        expect(result.status).toBe(0);
        expect(JSON.parse(readFileSync(out, 'utf8')).platforms['darwin-x86_64']).toEqual({
            signature: 'the signature',
            url: 'https://example.com/v0.2.0/githq_x64.app.tar.gz',
        });
    });
});

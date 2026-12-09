import type { GitHubRelease } from '@githq/github/listReleases.js';
import { expect, test } from 'bun:test';

import { isNewerVersion } from '@/services/AppUpdate.js';

import { buildChangelog, findStableAt, getCommitsUrl, markReleaseAuthorBy } from './buildChangelog.js';
import type { BuildChangelogParams } from './buildChangelog.js';

const RELEASES: GitHubRelease[] = ['v0.1.0', 'v0.2.0', 'v0.1.10', 'v0.1.2'].map(tagName => ({
    tagName,
    publishedAt: '2026-11-03T10:00:00Z',
    bodyHtml: `<p>${tagName}</p>`,
    tagCommit: `commit-of-${tagName}`,
}));

function build(params: Partial<BuildChangelogParams>) {
    return buildChangelog({
        releases: RELEASES,
        development: null,
        version: '0.2.0',
        previousVersion: null,
        ...params,
    });
}

function tagged(params: Partial<BuildChangelogParams>, tag: 'isNew' | 'running') {
    return build(params).flatMap(fold => (fold.kind === 'release' && fold[tag] ? [fold.version] : []));
}

test('Stable versions come newest first by number, without their v, with their text', () => {
    const folds = build({});

    expect(folds.map(fold => (fold.kind === 'release' ? fold.version : fold.kind))).toEqual([
        '0.2.0',
        '0.1.10',
        '0.1.2',
        '0.1.0',
    ]);
    expect(folds[0]).toMatchObject({ html: '<p>v0.2.0</p>', publishedAt: '2026-11-03T10:00:00Z' });
});

test('Running is the installed version; on a Development build no Stable version is', () => {
    expect(tagged({ version: '0.1.2' }, 'running')).toEqual(['0.1.2']);
    expect(tagged({ version: '0.3.0-dev.214' }, 'running')).toEqual([]);
});

test('New is every version newer than the one the user had; with none before, nothing is', () => {
    expect(tagged({ previousVersion: '0.1.2' }, 'isNew')).toEqual(['0.2.0', '0.1.10']);
    expect(tagged({ previousVersion: null }, 'isNew')).toEqual([]);
    expect(tagged({ version: '0.1.0', previousVersion: '0.3.0-dev.214' }, 'isNew')).toEqual([]);
});

test('a Stable after a Development build of the same core is new; going back to an older line brings nothing new', () => {
    expect(tagged({ previousVersion: '0.1.0-dev.187' }, 'isNew')).toEqual(['0.2.0', '0.1.10', '0.1.2', '0.1.0']);
    expect(tagged({ previousVersion: '0.2.0-dev.300' }, 'isNew')).toEqual(['0.2.0']);
    expect(tagged({ previousVersion: '0.2.0' }, 'isNew')).toEqual([]);
    expect(isNewerVersion('0.2.0-dev.9', '0.2.0')).toBe(false);
    expect(isNewerVersion('0.2.0', '0.3.0-dev.1')).toBe(false);
});

test('a Development build has its own fold first, filtered as release notes are', () => {
    const [first, second] = build({
        version: '0.3.0-dev.214',
        development: {
            since: '0.2.0',
            limited: false,
            commits: [
                { subject: 'feat: add a thing (#3)', author: 'octocat' },
                { subject: 'chore: tidy (#4)', author: 'octocat' },
                { subject: 'fix(web): the landing page (#5)', author: null },
            ],
        },
    });

    expect(first).toEqual({
        kind: 'development',
        since: '0.2.0',
        commits: 3,
        limited: false,
        groups: [{ kind: 'features', changes: [{ description: 'Add a thing', pullRequest: 3, author: 'octocat' }] }],
    });
    expect(second).toMatchObject({ kind: 'release', version: '0.2.0' });
});

test("a release's trailing pull request and its author are marked, and no other link or by", () => {
    const issueLink = '<a class="issue-link js-issue-link" href="https://github.com/kedrzu/githq/pull/312">#312</a>';
    const inlineLink = '<a class="issue-link js-issue-link" href="https://github.com/kedrzu/githq/issues/41">#41</a>';
    const mention = '<a class="user-mention notranslate" href="https://github.com/kedrzu">@kedrzu</a>';
    const html = [
        '<p>Written by hand, read by everyone.</p>',
        `<ul><li>Sort by date ${issueLink} by ${mention}</li>`,
        `<li>Restore the filter lost in ${inlineLink} ${issueLink} by ${mention}</li>`,
        `<li>Group by repository by ${mention}</li>`,
        `<li>Filter by label ${issueLink}</li></ul>`,
    ].join('');

    const [release] = build({
        releases: [{ tagName: 'v0.2.0', publishedAt: '2026-11-03T10:00:00Z', bodyHtml: html, tagCommit: 'tagged' }],
    });

    const meta = `<span class="changelog-meta">${issueLink} <span class="changelog-by">by</span> ${mention}</span>`;
    expect(release).toMatchObject({
        html: [
            '<p>Written by hand, read by everyone.</p>',
            `<ul><li>Sort by date ${meta}</li>`,
            `<li>Restore the filter lost in ${inlineLink} ${meta}</li>`,
            `<li>Group by repository by ${mention}</li>`,
            `<li>Filter by label <span class="changelog-meta">${issueLink}</span></li></ul>`,
        ].join(''),
    });
    expect(markReleaseAuthorBy(`${issueLink} by <a href="https://github.com/kedrzu">kedrzu</a>`)).not.toContain('span');
});

test('the Stable on a commit is the newest by number when a commit has several', () => {
    const [first, second] = RELEASES.map(release => ({ ...release, tagCommit: 'shared' }));
    expect(first && second && findStableAt([first, second], 'shared')?.tagName).toBe('v0.2.0');
    expect(findStableAt(RELEASES, 'no-such-commit')).toBeNull();
});

test('a build with no commit, a local one, links to main; a Stable version has no commits to link to', () => {
    expect(getCommitsUrl('0.3.0-dev.214', 'abc')).toBe('https://github.com/kedrzu/githq/commits/abc');
    expect(getCommitsUrl('0.3.0-dev.214', null)).toBe('https://github.com/kedrzu/githq/commits/main');
    expect(getCommitsUrl('0.2.0', 'abc')).toBeNull();
});

import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { expect, fireEvent, fn, userEvent } from 'storybook/test';

import { groupReviewFiles } from './groupReviewFiles.js';
import ReviewFileList from './ReviewFileList.vue';
import type { ReviewFile, ReviewFileCollapseReason, ReviewFilePatch, ReviewFileState } from './ReviewFiles.js';
import type { ReviewSubmoduleState } from './submodules/ReviewSubmodules.js';

const FILES: readonly ReviewFile[] = [
    file('README.md', 6, 0, { viewed: 'VIEWED' }),
    file('bun.lock', 214, 37),
    file('.github/workflows/e2e.yml', 7, 2, { viewed: 'VIEWED' }),
    file('docs/architecture.md', 18, 6, { viewed: 'VIEWED' }),
    file('docs/sync.md', 96, 0, { changeType: 'ADDED' }),
    file('docs/old.md', 0, 40, { changeType: 'DELETED' }),
    file('public/images/offline-hero.png', 0, 0, { changeType: 'ADDED' }),
    file('src/api/client.ts', 9, 3),
    file('src/api/workouts.ts', 18, 11, { changeType: 'RENAMED', previousPath: 'src/api/old.ts' }),
    file('src/api/generated/schema.json', 880, 120),
];

const READY: ReviewFileState = { kind: 'ready', before: '', after: '' };
const STATES: Readonly<Record<string, ReviewFileState>> = {
    'public/images/offline-hero.png': { kind: 'binary', before: null, after: 48_000 },
    'src/api/generated/schema.json': { kind: 'tooLarge', before: 80, after: 4_200_000 },
    'src/api/client.ts': { kind: 'failed', error: new Error('GitHub answered 502') },
    'docs/sync.md': { kind: 'loading' },
};

const SUBMODULE_PATCH: ReviewFilePatch = {
    layout: null,
    verdict: 'submodule',
    submodule: { before: 'a1c9e2f', after: 'd4f7b21' },
};
const SUBMODULE_FILES: readonly ReviewFile[] = [
    file('README.md', 6, 0),
    file('nzyme', 1, 1, { patch: SUBMODULE_PATCH }),
    file('vendor/tokens', 1, 1, { patch: SUBMODULE_PATCH }),
    file('src/api/client.ts', 9, 3),
];
const SUBMODULE_STATE: ReviewFileState = { kind: 'submodule', before: 'a1c9e2f', after: 'd4f7b21' };
/** `nzyme`'s history, read: three commits ahead. */
const SUBMODULE_HISTORY: ReviewSubmoduleState = {
    kind: 'ready',
    repository: 'kedrzu/nzyme',
    relation: { kind: 'ahead', count: 3 },
    commits: ['b1e2c3d', 'c2f3d4e', 'd4f7b21'].map(oid => ({ oid, subject: `Commit ${oid}`, author: 'kedrzu' })),
    moreCommits: 0,
    files: [],
    moreFiles: false,
    pullRequests: [],
};

const COLLAPSES: Readonly<Record<string, ReviewFileCollapseReason>> = {
    'bun.lock': 'lockFile',
    'src/api/generated/schema.json': 'generated',
};

const meta = {
    component: ReviewFileList,
    args: {
        groups: groupReviewFiles(FILES),
        files: FILES,
        getState: (path: string) => STATES[path] ?? READY,
        getCollapse: (path: string) => COLLAPSES[path] ?? null,
        getCollapseReason: (path: string) => COLLAPSES[path] ?? null,
        hideViewed: false,
        currentPath: 'docs/sync.md',
        changedFiles: FILES.length,
        listComplete: true,
        filterPattern: '',
        filterRegex: false,
        matched: null,
        filterInvalid: false,
        selected: new Set<string>(),
        onSelect: fn(),
        onSelectRange: fn(),
        onToggleSelected: fn(),
        onMarkSelected: fn(),
    },
    render: args => ({
        components: { ReviewFileList },
        setup: () => ({ args }),
        template: `<div style="display: flex; flex-direction: column; width: 300px; height: 500px; overflow-y: auto"><ReviewFileList v-bind="args" /></div>`,
    }),
} satisfies Meta<typeof ReviewFileList>;

export default meta;

type Story = StoryObj<typeof meta>;

/** CR46: the files in tree order, viewed ones with an eye; loading, failed, binary and too large marked. */
export const Files: Story = {};

/**
 * CR136: the submodules last, under a header of their own, after the folders and the root's files; a nested one followed
 * by its folder. Each is tagged so, its commits counted once its block has read them; before that no size at all, not its
 * +1 −1.
 */
export const Submodules: Story = {
    args: {
        groups: groupReviewFiles(SUBMODULE_FILES),
        files: SUBMODULE_FILES,
        currentPath: 'nzyme',
        changedFiles: SUBMODULE_FILES.length,
        getState: (path: string) => (path === 'nzyme' || path === 'vendor/tokens' ? SUBMODULE_STATE : READY),
        getSubmodule: (path: string): ReviewSubmoduleState | null =>
            path === 'nzyme' ? SUBMODULE_HISTORY : path === 'vendor/tokens' ? { kind: 'loading' } : null,
    },
    play: async ({ canvas }) => {
        await expect(canvas.getAllByText('submodule')).toHaveLength(2);
        await expect(canvas.getByTitle('nzyme')).toHaveTextContent('3 commits');
        await expect(canvas.getByTitle('vendor/tokens')).not.toHaveTextContent(/\+1|commit/u);
    },
};

/** Nothing arrived yet. */
export const Empty: Story = { args: { groups: [], files: [], currentPath: null, changedFiles: null } };

/**
 * CR196: find has a result (D47): each file with matches says how many before its threads, a click on them going to its
 * first; the viewed `architecture.md` with a match is in full colour, the files and folders without any dimmed.
 */
export const FindMatches: Story = {
    args: {
        findMatches: new Map([
            ['docs/sync.md', 9],
            ['docs/architecture.md', 1],
            ['src/api/client.ts', 1],
        ]),
        openThreads: new Map([['src/api/client.ts', 2]]),
        onSelectMatches: fn(),
    },
    parameters: {
        // The dimmed rows and folders are below AA on purpose: they say "not what you search for" while find is open, an
        // exception the owner accepted (D47, CR196). Only they are left out of axe; the rest keeps its contrast check.
        a11y: {
            context: {
                exclude: ['[class*="reviewFileRow_findDimmed"]', '[class*="reviewFileList_folder_dimmed"]'],
            },
        },
    },
    play: async ({ args, canvas }) => {
        const count = canvas.getByTitle('src/api/client.ts').querySelector('[data-find]');
        await expect(count).toHaveTextContent('1');
        await userEvent.click(count!);
        await expect(args.onSelectMatches).toHaveBeenCalledWith('src/api/client.ts');
        await expect(args.onSelect).not.toHaveBeenCalled();
    },
};

/** CR2, CR14: open threads in amber, a click on them landing on the first; a file gone from the diff says so. */
export const Threads: Story = {
    args: {
        groups: groupReviewFiles([
            ...FILES,
            { ...file('src/sync/retry-policy.ts', 0, 0, { changeType: 'DELETED' }), gone: { kind: 'notInDiff' } },
        ]),
        openThreads: new Map([
            ['docs/sync.md', 2],
            ['src/sync/retry-policy.ts', 1],
        ]),
        resolvedThreads: new Map([['docs/architecture.md', 3]]),
        onSelectThreads: fn(),
    },
    play: async ({ args, canvas }) => {
        await expect(canvas.getByText('not in the diff')).toBeInTheDocument();
        await userEvent.click(canvas.getByRole('img', { name: '2 open threads' }));
        await expect(args.onSelectThreads).toHaveBeenCalledWith('docs/sync.md');
        await expect(canvas.getByRole('img', { name: '3 resolved threads' })).toBeInTheDocument();
    },
};

/** CR21: viewed files hidden: the eye lit, the count still of all of them. */
export const HidingViewed: Story = {
    args: { groups: groupReviewFiles(FILES.filter(({ viewed }) => viewed !== 'VIEWED')), hideViewed: true },
};

/** CR66: GitHub lists 3000 at most: "3,000+", and a note pinned at the foot under rows that scroll. */
export const MoreThanListed: Story = {
    args: { changedFiles: 4812 },
    play: async ({ canvas }) => {
        await expect(canvas.getByText('The other 4,802 can only be read', { exact: false })).toBeVisible();
    },
};

/** CR64: no files: no count of viewed ones either. */
export const NoFiles: Story = {
    args: { groups: [], files: [], currentPath: null, changedFiles: 0 },
    play: async ({ canvas }) => {
        await expect(canvas.queryByText(/viewed/u)).toBeNull();
    },
};

/** CR68: files waiting for the allowance carry the amber pause. */
export const Paused: Story = {
    args: { getState: () => ({ kind: 'paused', until: Date.UTC(2026, 9, 30, 14, 32) }), getCollapse: () => null },
    play: async ({ canvas }) => {
        await expect(canvas.getAllByRole('img', { name: "Waiting for GitHub's API allowance" })).toHaveLength(10);
    },
};

/** CR62: a file that lost its viewed mark is tagged. */
export const ChangedSince: Story = {
    args: { lostViewed: new Set(['src/api/client.ts']) },
    play: async ({ canvas }) => {
        await expect(canvas.getAllByText('changed since')).toHaveLength(1);
    },
};

/** The list still arriving page by page: "10+", and no note at the foot, as the rest is on its way. */
export const StillArriving: Story = { args: { changedFiles: 238, listComplete: false } };

/** CR27: a pattern on: flat, each file followed by its folder, and the count of what matches. */
export const Filtered: Story = {
    args: {
        groups: [{ kind: 'root', files: FILES.filter(({ path }) => path.endsWith('.md')) }],
        filterPattern: '*.md',
        matched: 4,
    },
    play: async ({ canvas }) => {
        await expect(canvas.getByText('4 of 10 match')).toBeVisible();
        await expect(canvas.getAllByText('docs')).toHaveLength(3);
    },
};

/** No file matches: it says so. */
export const NoMatch: Story = {
    args: { groups: [], filterPattern: '*.xyz', matched: 0 },
    play: async ({ canvas }) => {
        await expect(canvas.getByText('No files match this filter.')).toBeVisible();
    },
};

/** CR28: an invalid expression: red, says so, the list as it was. */
export const InvalidRegex: Story = {
    args: { filterPattern: '^src/(', filterRegex: true, filterInvalid: true },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole('status')).toHaveTextContent('Not a valid regular expression');
        await expect(canvas.getByRole('button', { name: /README\.md/u })).toBeVisible();
    },
};

/** CR23: ten selected: rows tinted, the bar at the foot. */
export const Selected: Story = {
    args: { selected: new Set(FILES.map(({ path }) => path)) },
    play: async ({ canvas, args }) => {
        await expect(canvas.getByText('10 files selected')).toBeVisible();
        await userEvent.click(canvas.getByRole('button', { name: /Mark viewed/u }));
        await expect(args.onMarkSelected).toHaveBeenCalledOnce();
    },
};

/** D10: a click opens, ⇧click selects a range, ⌘click adds one. */
export const ClickKinds: Story = {
    play: async ({ canvas, args }) => {
        const row = canvas.getByRole('button', { name: /README\.md/u });
        await userEvent.click(row);
        await expect(args.onSelect).toHaveBeenCalledWith('README.md');
        await fireEvent.click(row, { shiftKey: true });
        await fireEvent.click(row, { metaKey: true });
        await expect(args.onSelectRange).toHaveBeenCalledWith('README.md');
        await expect(args.onToggleSelected).toHaveBeenCalledWith('README.md');
    },
};

function file(path: string, additions: number, deletions: number, more: Partial<ReviewFile> = {}): ReviewFile {
    return { path, previousPath: null, changeType: 'MODIFIED', additions, deletions, viewed: 'UNVIEWED', ...more };
}

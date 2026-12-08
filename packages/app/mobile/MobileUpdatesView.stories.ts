import type { Meta, StoryObj } from '@storybook/vue3-vite';

import { markReleaseAuthorBy } from '@/settings/buildChangelog.js';
import type { ChangelogDevelopment, ChangelogRelease } from '@/settings/buildChangelog.js';
import ChangelogView from '@/settings/ChangelogView.vue';
import type { ChangelogContent } from '@/settings/ChangelogView.vue';
import { withGitHubLinks } from '@/testing/withGitHubLinks.js';
import { withPhoneLayout } from '@/testing/withPhoneLayout.js';

import MobileUpdatesView from './MobileUpdatesView.vue';

const issueLink = (number: number) =>
    `<a class="issue-link js-issue-link" href="https://github.com/kedrzu/githq/pull/${number}">#${number}</a>`;
const byLine = (number: number, login: string) =>
    `${issueLink(number)} by <a class="user-mention notranslate" href="https://github.com/${login}">@${login}</a>`;

const NOTES = `<p>githq is on the iPhone, from the App Store: the phone layout with the whole height of the screen, signed in through iOS's own sheet. Every screen now reaches WCAG 2.2 AA.</p>
<h2>Features</h2>
<ul><li>githq for iPhone, on the App Store ${issueLink(420)}</li><li>Reach WCAG 2.2 AA and check it in stories and e2e ${issueLink(132)}</li><li>Show pull request sizes in green and red, the same in every list ${byLine(115, 'octocat')}</li></ul>
<h2>Fixes</h2>
<ul><li>Close the command menu's level with the key that opened it ${issueLink(414)}</li><li>Say Workflows section where the app still said tab ${issueLink(135)}</li></ul>`;

const RELEASE: ChangelogRelease = {
    kind: 'release',
    version: '0.3.0',
    publishedAt: '2026-12-01T12:00:00Z',
    html: markReleaseAuthorBy(NOTES),
    running: true,
    isNew: false,
};
const OLDER: readonly ChangelogRelease[] = [
    { ...RELEASE, version: '0.2.0', publishedAt: '2026-11-03T12:00:00Z', running: false },
    { ...RELEASE, version: '0.1.2', publishedAt: '2026-10-21T12:00:00Z', running: false },
    { ...RELEASE, version: '0.1.1', publishedAt: '2026-10-14T12:00:00Z', running: false },
];

const DEVELOPMENT: ChangelogDevelopment = {
    kind: 'development',
    since: '0.2.0',
    commits: 7,
    limited: false,
    groups: [
        {
            kind: 'features',
            changes: [
                {
                    description: 'Reach WCAG 2.2 AA and check it in stories and e2e',
                    pullRequest: 132,
                    author: undefined,
                },
                { description: 'Close a pull request in one step, with undo', pullRequest: 133, author: undefined },
                {
                    description: 'Show pull request sizes in green and red, the same in every list',
                    pullRequest: 115,
                    author: 'octocat',
                },
            ],
        },
        {
            kind: 'fixes',
            changes: [
                {
                    description: 'Say Workflows section where the app still said tab',
                    pullRequest: 135,
                    author: undefined,
                },
            ],
        },
    ],
};

interface StoryArgs {
    build: MobileBuild;
    content: ChangelogContent;
    commitsUrl: string | null;
}

const meta = {
    component: MobileUpdatesView,
    args: {
        build: { version: '0.3.0', build: '214', stream: 'stable', commit: 'c0ffee1' },
        content: { kind: 'versions', versions: [RELEASE, ...OLDER] },
        commitsUrl: null,
    },
    parameters: { layout: 'fullscreen' },
    // As wide as an iPhone, in the phone layout, with the changelog drawn for it.
    render: (args: StoryArgs) => ({
        components: { MobileUpdatesView, ChangelogView },
        setup: () => ({ args }),
        template: `<div style="width: 390px">
            <MobileUpdatesView :build="args.build">
                <ChangelogView :content="args.content" :commits-url="args.commitsUrl" phone />
            </MobileUpdatesView>
        </div>`,
    }),
    decorators: [withPhoneLayout(true), withGitHubLinks()],
} satisfies Meta<StoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

/** IP10: from the App Store, the running version's release open. */
export const AppStore: Story = {};

/** IP11: a Development build from TestFlight, the Development fold open and All commits on GitHub. */
export const TestFlight: Story = {
    args: {
        build: { version: '0.3.0', build: '214', stream: 'development', commit: 'c0ffee1' },
        content: { kind: 'versions', versions: [DEVELOPMENT, ...OLDER.slice(0, 2)] },
        commitsUrl: 'https://github.com/kedrzu/githq/commits/c0ffee1',
    },
};

/** The changelog can't be read offline: the version and where updates come from stay. */
export const Offline: Story = { args: { content: { kind: 'offline' } } };

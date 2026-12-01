import { LanguageContext } from '@nzyme/i18n/LanguageContext.js';
import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { IocPlugin } from '@nzyme/vue-ioc/IocPlugin.js';
import type { Preview } from '@storybook/vue3-vite';
import { setup } from '@storybook/vue3-vite';
import { ConfigProvider } from 'reka-ui';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { syncSkeletonClock } from '@/components/skeletonClock.js';
import { APP_LANGUAGE } from '@/i18n/AppLanguageContext.js';
import { ACCESSIBILITY_TAGS } from '@/testing/accessibilityTags.js';
import { setIndexedDbPersistence } from '@/testing/setIndexedDbPersistence.js';

import '@/styles/main.scss';

// What the app's `plugins/iocPlugin.ts` registers, and a router of its own for every story.
setup(app => {
    const container = createContainer();
    container.set(LanguageContext, () => APP_LANGUAGE);
    // The local copy in IndexedDB: every Markdown editor reads the user's role in its repository from the stores.
    setIndexedDbPersistence(container);
    app.use(IocPlugin, { container });
    // Links (`RouterLink`) need a router. Any path renders nothing and stays inside the story's app.
    app.use(
        createRouter({
            history: createMemoryHistory(),
            routes: [{ path: '/:path(.*)*', component: defineComponent({ render: () => null }) }],
        }),
    );
});

// Like `plugins/skeletonClockPlugin.client.ts`.
syncSkeletonClock();

const preview: Preview = {
    parameters: {
        a11y: {
            // An accessibility violation fails the story's test.
            test: 'error',
            options: {
                runOnly: ACCESSIBILITY_TAGS,
                // These judge a whole page, and a story is a piece of one. The e2e tests check them on real screens.
                rules: {
                    region: { enabled: false },
                    'landmark-one-main': { enabled: false },
                    'page-has-heading-one': { enabled: false },
                },
            },
        },
        // The app is dark only; stories sit on its background.
        backgrounds: { disable: true },
        layout: 'fullscreen',
    },
    // Runs before the addon's check. A screen's toolbar fits its options to the width it measures, so on its first frames
    // its tools still sit over the tabs: axe should judge what the user gets to click.
    afterEach: async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
    },
    decorators: [
        story => {
            const Story = story();

            // Like `app.vue`: every screen sits inside reka-ui's `ConfigProvider`.
            return defineComponent({
                setup: () => () => h(ConfigProvider, { dir: 'ltr' }, { default: () => h(Story) }),
            });
        },
    ],
};

export default preview;

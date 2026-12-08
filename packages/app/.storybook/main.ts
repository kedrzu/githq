import { fileURLToPath } from 'node:url';

import type { StorybookConfig } from '@storybook/vue3-vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import { mergeConfig } from 'vite';

import { appPath, cssOptions } from '../viteShared.js';

const config: StorybookConfig = {
    // Components and screens live anywhere in the app. Storybook skips `node_modules` and dot-folders
    // (`.nuxt`, `.output`) on its own.
    stories: ['../**/*.stories.@(ts|tsx)'],
    addons: ['@storybook/addon-a11y', '@storybook/addon-docs', '@storybook/addon-vitest'],
    // No component docgen: the server-side one Storybook 11 turns on by default, and the builder one.
    features: {
        docgenServer: false,
    },
    framework: {
        name: '@storybook/vue3-vite',
        options: {
            docgen: false,
        },
    },
    // Storybook builds the app's components without Nuxt, so this repeats what Nuxt's Vite setup gives them:
    // the Vue and Vue JSX plugins, the shared CSS options, the build-time constants, the `@` alias and Nuxt's
    // components (`nuxtComponents.ts`). The Vitest
    // plugin (`vitest.config.ts`) takes its Vite config from here too.
    viteFinal: viteConfig =>
        mergeConfig(viteConfig, {
            plugins: [vue(), vueJsx()],
            css: cssOptions,
            // As in `nuxt.config.ts`: code review's tokenizer loads a language's grammar when first needed.
            worker: { format: 'es' },
            // `shims.d.ts`: the stories show the web app. A client ID all the same, for the desktop pages' specs
            // (`desktop/DesktopSignInPage.spec.ts`), which sign in through githq's own app.
            define: {
                __LOCAL_BUILD__: 'false',
                __NATIVE__: 'false',
                __DESKTOP__: 'false',
                __MOBILE__: 'false',
                __GITHUB_CLIENT_ID__: '"Ov23liTestClient0000"',
                __WORKER_ORIGIN__: '""',
                __MOBILE_BUILD__: 'null',
            },
            resolve: {
                alias: {
                    '@': appPath,
                    '#components': fileURLToPath(new URL('./nuxtComponents.ts', import.meta.url)),
                },
            },
        }),
};

export default config;

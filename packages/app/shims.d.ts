// Types for tools that cannot read single-file components themselves (tsgo, oxlint's type-aware rules).
// vue-tsc resolves `.vue` files on its own and never falls back to this declaration.
declare module '*.vue' {
    import type { DefineComponent } from 'vue';

    const component: DefineComponent;
    export default component;
}

/**
 * `true` in the local build (`GITHQ_TARGET=local`, `nuxt.config.ts`): the built app with the development
 * sign-in (`auth/DevTokenForm.vue`) — what the e2e tests run. `false` in the production build, which drops the
 * code behind it. A literal Vite writes into the code at build time.
 */
declare const __LOCAL_BUILD__: boolean;

/**
 * `true` in the desktop build (`GITHQ_TARGET=desktop`, `nuxt.config.ts`): the app the desktop app bundles, with its
 * desktop code (`desktop/installDesktop.ts`). `false` in the web builds, which drop the code behind it — nothing of
 * the desktop app ships to githq.dev. A literal Vite writes into the code at build time.
 */
declare const __DESKTOP__: boolean;

/**
 * The client ID of the OAuth App the desktop app signs in with (chosen by `GITHQ_ENV` at build time), which its
 * browser sign-in puts in GitHub's authorize URL (`desktop/BrowserSignIn.ts`) — in the desktop build only; `null` in
 * the web builds, which sign in and link through the Worker.
 */
declare const __GITHUB_CLIENT_ID__: string | null;

/**
 * Where the Worker's API is, prefixed to its paths: `''` (the app's own origin) on the web, under `nuxt dev` (the
 * desktop app's `dev:desktop` too) and in the e2e tests' desktop build (`GITHQ_ENV=e2e`); in a desktop build, whose
 * window is not on any web origin, `https://githq.dev` for the production OAuth App (`GITHQ_ENV=prod`) and the
 * development Worker behind `bun run dev`, `http://localhost:8787`, otherwise (`nuxt.config.ts`).
 */
declare const __WORKER_ORIGIN__: string;

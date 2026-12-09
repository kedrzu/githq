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
 * `true` in the native builds, desktop and mobile (`GITHQ_TARGET=desktop` or `mobile`, `nuxt.config.ts`): the app a
 * native app bundles, with the native code both share (`desktop/installNative.ts`). `false` in the web builds, which
 * drop the code behind it — nothing of the native apps ships to githq.dev. A literal Vite writes into the code at build
 * time.
 */
declare const __NATIVE__: boolean;

/**
 * `true` in the desktop build only (`GITHQ_TARGET=desktop`, `nuxt.config.ts`): the desktop app's own code
 * (`desktop/installDesktop.ts`: the updater, the window controls, the history keys, the quit hint, its sign-in in the
 * browser). `false` in the web and mobile builds, which drop the code behind it. A literal Vite writes into the code at
 * build time.
 */
declare const __DESKTOP__: boolean;

/**
 * `true` in the mobile build only (`GITHQ_TARGET=mobile`, `nuxt.config.ts`): the phone app's own code. `false` in the
 * web and desktop builds, which drop the code behind it. A literal Vite writes into the code at build time.
 */
declare const __MOBILE__: boolean;

/**
 * The client ID of the OAuth App the native apps sign in with (chosen by `GITHQ_ENV` at build time), which their
 * sign-in puts in GitHub's authorize URL (`desktop/BrowserSignIn.ts`) — in the native builds only; `null` in the web
 * builds, which sign in and link through the Worker.
 */
declare const __GITHUB_CLIENT_ID__: string | null;

/**
 * Where the Worker's API is, prefixed to its paths: `''` (the app's own origin) on the web, under `nuxt dev` (the
 * native apps' `dev:desktop` and `dev:mobile` too) and in the e2e tests' desktop build (`GITHQ_ENV=e2e`); in a native
 * build, whose window is not on any web origin, `https://githq.dev` for the production OAuth App (`GITHQ_ENV=prod`) and the
 * development Worker behind `bun run dev`, `http://localhost:8787`, otherwise (`nuxt.config.ts`).
 */
declare const __WORKER_ORIGIN__: string;

/** Which build of the phone app runs, as Settings · Updates shows it (mobile D5). */
interface MobileBuild {
    /** Three numbers, as iOS takes them: `0.3.0` of the desktop's `0.3.0-dev.214`. */
    readonly version: string;
    /** The build number, the commit count: `214`; `local` in a local build. */
    readonly build: string;
    /** TestFlight's (`development`) or the App Store's (`stable`). */
    readonly stream: 'development' | 'stable';
    /** The commit it was built from; `null` in a local build. */
    readonly commit: string | null;
}

/**
 * The phone app's build, baked in by `nuxt.config.ts` from what `.github/workflows/ios-build.yml` sets, in the mobile
 * build only; `null` in every other build.
 */
declare const __MOBILE_BUILD__: MobileBuild | null;

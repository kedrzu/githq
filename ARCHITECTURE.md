# githq architecture

githq is a fast, keyboard-first client for GitHub Issues, Projects, pull requests and Actions, for individuals and small teams who already live on GitHub. GitHub is the only source of truth: the browser and desktop apps hold a local cache that can be rebuilt from it, and the one Worker stores nothing.

## Stack

- **Runtime and package manager:** Bun, with Bun workspaces.
- **Language:** TypeScript, ESM.
- **Framework packages:** `@nzyme/*`, built from source from the `nzyme/` git submodule.
- **Build orchestration:** Nx, without a daemon, with its cache in each worktree.
- **Frontend:** Nuxt 4 and Vue, a static SPA plus one prerendered landing page; SCSS.
- **Data:** GitHub through GraphQL (generated SDK) and REST conditional requests; an in-memory store backed by IndexedDB.
- **Hosting:** a Cloudflare Worker on https://githq.dev serves the static app, the OAuth token endpoints (sign-in, refresh, revoke) and a pass-through to GitHub's file uploads, which answer no CORS. The desktop app is Tauri and uploads from Rust. Why: `docs/decisions/attachments-through-the-worker-and-rust.md`.

## Packages

|Package|Path|Owns|
|-|-|-|
|`@githq/app`|`packages/app`|The Nuxt app: screens by feature, the store, the sync engine, components and their stories. It holds no credentials.|
|`@githq/github`|`packages/github`|The GitHub client: `.gql` operations, the committed schema, the generated SDK, the requester, rate limits and OAuth helpers.|
|`@githq/worker`|`packages/worker`|The Cloudflare Workers: the signed-in/landing choice at `/`, the docs' 404 under `/docs/*`, the OAuth token endpoints (sign-in, refresh, revoke), the pass-through to GitHub's file uploads, the `www` redirect. Stateless.|
|`@githq/docs`|`packages/docs`|The documentation site (VitePress), served at githq.dev/docs from the web builds.|
|`@githq/desktop`|`packages/desktop`|The Tauri shell around the app's desktop build and, for the iPhone (`src-tauri/gen/apple`, `docs/ios/README.md`), its mobile build, and their native commands.|
|`@githq/e2e`|`packages/e2e`|Playwright tests of the built app against a mocked GitHub, and the screen harnesses.|
|`@githq/secrets`|`packages/secrets`|Every secret's declaration, the Bitwarden store they live in, and the loader that puts them in a script's container.|
|`@githq/cli`|`packages/cli`|The `githq` CLI, `bun githq …`: the `secrets` commands over `@githq/secrets`, and the `pen` commands.|

## App and UI

The app builds with `nuxt generate` for one of four targets (`GITHQ_TARGET`): `production`, `local` (adds the development sign-in, for e2e), `desktop` and `mobile` (the phone app's). The two native targets share their native code (`__NATIVE__`); what belongs to one of them only is behind `__DESKTOP__` or `__MOBILE__` and absent from the other's build (mobile D7). Each has its own output folder and a script that checks the result. `/` is prerendered signed out into `_landing.html`; every other route and `index.html` stay a SPA. Why: `docs/decisions/prerendered-landing-and-signed-in-hint.md`.

The documentation site (`packages/docs`, VitePress with base `/docs/`) is built by the `production` and `local` build scripts through Nx and copied into the output as `docs/`; the native builds have none, and the build checks assert both. The Worker runs for `/docs/*` but the hashed `/docs/assets/*`, so an unknown docs address gets the docs' 404 page with a 404 instead of the app's shell. Under `nuxt dev`, `/docs/**` is proxied to VitePress's dev server on 8789. Why: `docs/decisions/docs-site-under-githq-dev-docs.md`.

Routes live only in `app/router.options.ts`; a file Nuxt would route fails the build. Nothing is auto-imported. `plugins/iocPlugin.ts` creates the one IoC container, and other plugins state `dependsOn: ['ioc-plugin']`.

Every screen reads the local store, and the sync engine refreshes it in the background, so navigation never waits on the network. The exception is a repository only browsed, not tracked: no sync loop touches it, and its screen reads GitHub itself, on demand, while it is on screen (`docs/design/githq/DECISIONS.md` D34). Its rows still live in the local store, so re-entering shows them at once, but the first read of a section waits on GitHub. Components have stories that run as tests in a real Chromium, with axe failing a story on an accessibility violation. Tokens are in `styles/tokens.scss`, injected through `viteShared.ts`. The product design is in `docs/design/`.

## Integrations

- **GitHub:** `packages/github` holds the client. Users' tokens come from the sign-in and stay on their device.
- **GitHub OAuth Apps:** `githq` in production and `githq (dev)` in development. `GITHQ_ENV` (`prod`, `dev`, or `e2e` for the tests' dummy) picks one. Client IDs are public, in `packages/github/src/oauthClientIds.json`; the Worker and the app's builds, the desktop's included, read that file. Client secrets are in the secret store, and production's is also a Worker secret.
- **Cloudflare:** Workers and static assets; `packages/worker/wrangler.jsonc`.
- **Bitwarden Secrets Manager:** the OAuth Apps' client secrets and the desktop updater's signing key, read through `@nzyme/secrets` (`secrets` skill). Declarations and store: `packages/secrets`; the loader is `loadSecretsConfig` from `@nzyme/secrets`. Code resolves a secret through an IoC container: a Bun script loads it from the store (`loadSecretsConfig`), the Worker from its bindings (`packages/worker/src/workerContainer.ts`); only external tools (wrangler, Tauri, CI steps) get it as an environment variable.

## Tooling and workflow

- **Setup:** `zsh setup.sh` catches a worktree up with `main`, copies local files, checks out the pinned submodule, builds and generates the code map. `setup.build.sh` is the build half, which CI runs too.
- **Checks:** `.github/workflows/checks.yml` holds them, as parallel jobs: the static checks (typecheck, lint, format, the production build), tests, component tests, e2e in three Playwright shards and the desktop app's Rust checks. They run on a pull request that is ready for review (`pr.yml`, nothing on a draft, only lint and format when no code changed) and on each push to `main` before it deploys (`deploy.yml`). The `verify` skill is the protocol.
- **Design:** githq designs in [Pen](https://pen.dev), in `githq.pen` at the repo root, on every branch that needs it. `.gitattributes` routes `*.pen` to the `bun pen merge` driver, which `setup.sh` registers and which merges the file node by node; `bun pen check` runs in `lint` and `lint:check`, so in CI. Design rounds and renders run the pinned `@pen.dev/cli` (dev dependency) and need `pen login` once per machine; CI needs none. Commands: the `githq` CLI (`packages/cli`). How: the `ui-design` skill.
- **Package updates:** weekly, on Wednesdays at 13:00 (Europe/Warsaw), a Paseo schedule runs `/dev:update-packages` in a fresh worktree, and the run lands its own pull request once CI is green. `.claude/schedules/update-packages.md` holds what the repo adds to the skill. The schedule lives in a machine's Paseo daemon, not in the repo, so it is created on each machine that should run it.
- **Build cache:** `scripts/nxInputs.test.ts` fails when a cached task stops being invalidated by its own sources or by the nzyme packages it uses.
- **Git:** one task, one worktree, one branch, one squash-merged pull request with a Conventional Commits title (`git-workflow` skill). A commit moving the gitlink moves the nzyme pin.
- **Agents:** `AGENTS.md`, the skills under `.claude/skills/`, and the shared settings in `.claude/settings.json`. One skill per area (`code-conventions`, `ioc`, `logging`, `testing`, `app` for UI, `composables`, `forms`, `translations`, `integrations` for API clients, `secrets`, `ui-design`) holds what is true here and inlines nzyme's practice document for it from `nzyme/docs/practice/`.
- **Ignores:** each `.gitignore` lists only what the repo produces. The root one holds what any directory can produce (contributors' OS and editor files, dependencies, `dist`, caches, nzyme's generated files, env files, logs, agent scratch); output owned by one directory is ignored in that directory's own `.gitignore` (`packages/app`, `packages/e2e`, `packages/worker`, `packages/desktop/src-tauri`, `packages/docs`, `.claude`), as is a hand-written `tsconfig.json` (`!tsconfig.json`). `.oxfmtrc.json` and `eslint.config.mjs` ignore the same build output.

## Decisions

- **Project instructions live in `AGENTS.md`.** Claude Code loads it in this repo, and other agents read the same file.
- **Markdown is formatted by ESLint.** `lint` and `lint:check` cover it through the `markdown()` preset; `format:md` runs only that part, and `format` includes it.
- **There is no separate UI package.** One app uses the components, so they live in `packages/app`.
- **Pull requests do not run component tests or e2e.** They are the slow part of the checks, and they run before each deploy.
- **Stories and the e2e screens are checked with axe, as errors:** WCAG 2.2 AA and axe's best practices (`packages/app/testing/accessibilityTags.ts`). Stories leave out the three rules that judge a whole page; `packages/e2e/src/accessibility/` checks those on real screens, in the layers a story can't reach, and walks Tab through them. `packages/app/styles/tokens.test.ts` holds the contrast of what axe doesn't measure: icons, outlines, graph lines. Decision: `docs/design/githq/DECISIONS.md` D30.
- **Client secrets live in Bitwarden Secrets Manager, in one project shared with the owner's other repos, each key prefixed `GITHQ_` and its environment (`GITHQ_DEV_`, `GITHQ_PROD_`, `GITHQ_STATS_`).** It is the one store `@nzyme/secrets` implements, and a machine-account token cannot reach vault items. A worktree reads it through the keychain, so no credentials are copied between checkouts. Cloudflare cannot give a secret back, so the store is the only readable copy of production's, which `secrets:put:prod` pushes to the Worker. `.env` still wins where it exists, until [#118](https://github.com/kedrzu/githq/issues/118) removes it.
- **`bun run dev` works without access to the store.** The repo is open to contributors who have no Bitwarden account, so `scripts/withSecrets.sh` warns and goes on; the development token form signs them in.
- **`wrangler.jsonc` declares the Worker's secrets under `secrets.required`.** It is what lets `wrangler dev` read them from its environment without binding the whole shell, and it makes a deploy fail when production lacks one.
- **Prerendering is hybrid, not `ssr: true` everywhere.** Only the landing page is public and needs search engines to see it.

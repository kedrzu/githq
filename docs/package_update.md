# Package Update Notes

Last updated: 2026-12-30

Read by every dependency update of this repository (`/dev:update-packages`, scheduled weekly by
`.claude/schedules/update-packages.md`). The `nzyme` submodule keeps its own notebook in
`nzyme/docs/package_update.md`; its constraints bind this repository's runs too, because nzyme's
packages are workspaces here and share this repository's `bun.lock`.

## General Rules

Persistent constraints that hold whatever the version: couplings ("update only together with Y",
"must match the version X bundles"), the reason behind each root `overrides` entry, and the
project's own procedures — how to collapse duplicate dependency trees, which bumps need a rebuild or
a restart. A version pinned outside the package manager and how to bump it goes in `UPDATES.md`,
not here. One `###` per package. Remove an entry only when its constraint is gone.

### Packages nzyme declares too — nzyme decides

nzyme's packages are workspaces of this repository, and the weekly run never edits a manifest or
lockfile inside `nzyme/` (`.claude/schedules/update-packages.md`, Scope). So a package that nzyme
also declares can move here only as far as nzyme lets it:

- **The root tools** — Bun with `@types/bun`, `@typescript/native-preview` (tsgo), `oxlint`,
  `oxlint-tsgolint`, `oxfmt`, `eslint`, `eslint-plugin-package-json` and `nx` — stay at the versions
  in nzyme's root `package.json`. nzyme's own lint and build run on this repository's copies, so
  they move when the nzyme pin moves, never ahead of it.
- **An exact pin in an nzyme package** (`oxfmt` in nearly every package, `@types/node` 26.6.6,
  `nuxt` 4.4.8 and `typescript` 6.0.3 in `logging-ui`, `vite` 7.3.7 in the Vue packages) — moving
  ours installs a second copy beside it. Held until nzyme moves.
- **An nzyme range that excludes the new major** (`vite` `^7`, `vitest` and
  `@vitest/browser-playwright` `^4`) — the same: a second copy. nzyme's notebook says why the range
  holds (its Known Issues on nuxt 4.5+ / vite 8 and vitest 5). `sass` 2 is the same case:
  `@nzyme/vue` declares `^1`, so ours follows the 1.x line only.
- **An nzyme range that allows the new version** (`vue-router`, `sass` 1.x, `vue-tsc`, `playwright`,
  `@vitejs/plugin-vue`) — move ours freely; one copy serves both.

### Root `overrides`

- `vue`, `vue-router`: one copy across this repository and nzyme, whose `logging-ui` pins `vue`
  exactly. Move the override with the app's pin.
- `playwright`, `playwright-core`: must equal `@playwright/test`, which depends on `playwright`
  exactly. Move all three together; `bunx playwright install chromium chromium-headless-shell`
  fetches the matching browsers locally (CI's setup does it on its own).
- `@types/bun`: one copy; it follows nzyme's rule (`@types/bun`, the `packageManager` Bun pin and the
  patched `bun-types` move together — `nzyme/docs/package_update.md`).

### Collapsing a transitive dependency left on its old version

`bun install` keeps a locked version that still satisfies a range, so a bump can leave packages
reached through `^` ranges on the old version beside the new one. Seen with `vue` 3.5.47: the
`@vue/compiler-*` and `@vue/shared` packages under `@vue-macros/common`, `vue-docgen-api` and
`depcheck` stayed at 3.5.44. To collapse them: add root `overrides` pinning the new version of each,
`bun install`, remove the overrides, `bun install` again. The lockfile keeps the single copy.
Compare the lockfile's keys before and after any bump
(`grep -oE '^    "[^"]+": \["[^"]+"' bun.lock | sort`) to spot such leftovers.

Seen again on 2026-12-16, each collapsed the same way: `@graphql-codegen/typescript-operations` 7.0.5
nested `@graphql-codegen/visitor-plugin-common` 8.0.5 beside the hoisted 8.0.4, and `vue-router` 5.7.1
hoisted `nostics` 1.4.0 and nested 1.3.0 under `@nuxt/kit`. On 2026-12-30 `@graphql-codegen/cli` 8.0.1 left `graphql-config` on `@graphql-tools/url-loader` 10.0.10
beside 10.2.1; overriding `url-loader`, `utils` and the `executor-*` packages together collapsed them.
Overriding a package as widely shared as
`tslib` reshuffles which dependents nest it instead of collapsing it; leave such a split alone.
Babel 7 is another: `@vitejs/plugin-vue-jsx` 5.1.8 moved `@babel/core` 7 to 7.29.21 and left some of its
helpers on 7.29.17. An override is global and would also hit the Babel 8 tree nzyme uses, so it stays.

### `@vitejs/plugin-vue` and `@vitejs/plugin-vue-jsx` move together

Both pin `@rolldown/pluginutils` exactly, to the same version when released together (6.1.2 and 5.1.8).
Moving one alone nests a second copy under the other.

### `packages/app/.storybook/storybook.lock` is committed

Storybook 11.1 and later write it when a Storybook command runs, and its header asks for it to be
committed. Without it every worktree would create an untracked one. Never edit it by hand (it carries a
checksum); when a Storybook command changes it, commit the change with the bump.

### `vue-tsc` pins `@vue/language-core` exactly

`vue-tsc` depends on its own `@vue/language-core` version exactly, while `@storybook/vue3` and
`unplugin-dts` take it through `^3` ranges. A `vue-tsc` bump therefore nests the new
`@vue/language-core` under `vue-tsc` and leaves the hoisted copy on the old one. Collapse it as above
(an override pinning the new `@vue/language-core`, install, remove, install); the separate copies under
`vue-component-meta` and `typescript-vue-plugin` are pinned by those packages and stay. 3.4.5 also moved
`@volar/*` to 2.5.0-alpha.3, upstream's own exact pin, while `unplugin-dts` and `vue-component-meta` keep
2.4.30; that split stays too.

### `@floating-ui/vue` moves with `reka-ui`

`reka-ui` 2.11 and later depend on `@floating-ui/vue` `^2`, and 2.10 on `^1`. Moving the app's
`@floating-ui/vue` alone installs a second copy beside reka-ui's, so the two move together.

## Known Issues

Version-specific failures from past attempts. Never retry a listed version; delete the entry when a
newer version fixes it. One `###` per package and attempted version.

### reka-ui 2.11.0, 2.12.0 and 2.13.1 (last attempted 2026-12-30, reverted)

- **Problem**: dropdown menus built on `DropdownMenuRoot` (`packages/app/components/Menu.vue` and
  everything using it: header tabs, split buttons, list toolbars, the sidebar, context menus) no
  longer open in the component tests. 50 tests in about 20 spec files fail, at normal machine load
  and in isolation.
- **Error**: `VitestBrowserElementError: Cannot find element with locator: getByRole('menu')`, and
  `AssertionError: expected [] to deeply equal [ '1', '2', '3', '4' ]` in
  `components/HeaderTabs.spec.ts` (the compact menu's items); elsewhere `locator.click` timeouts on
  menu items.
- **Status**: needs-migration
- **Notes**: 2.10.5 passes with `@floating-ui/vue` 2.0.1 in the app, so the cause is reka-ui 2.11
  itself, not floating-ui. 2.11 and 2.12 reworked the menu and popper layers (dismissal layers
  released at close start, trigger pointer-down reading the open ref, the Popper's positioning).
  Reproduce: set `reka-ui` 2.11.0 or later in `packages/app/package.json`, `bun install`, then
  `bun --cwd packages/app test:stories -- components/Menu.spec.ts components/HeaderTabs.spec.ts`.
  2.13.1 (with `@floating-ui/vue` 2.0.2) fails the same way: 4 of the 12 tests in those two files.
  Retry on a later 2.x, or plan the change as its own task.

### graphql 17.1.0 and 17.2.0 (last attempted 2026-12-30, reverted)

- **Problem**: `packages/github`'s codegen (`bun --cwd packages/github codegen`) fails to validate
  GitHub's schema (`packages/github/src/schema.graphql`). graphql 17 enforces that an implementation
  field is not deprecated where its interface field is not, and GitHub's schema breaks that rule.
- **Error**: 8 errors like `Interface field Subscribable.viewerCanSubscribe is not deprecated, so
  implementation field Team.viewerCanSubscribe must not be deprecated.`, then `script "codegen"
  exited with code 1`.
- **Status**: incompatible
- **Notes**: `graphql` is only the codegen's dev dependency here, so nothing else needs 17;
  GraphQL Codegen 8 peers `graphql ^16 || ^17` and runs on 16.16.0; the 16.x line keeps moving, so
  check it for updates (`bun outdated` shows only 17). Retry when GitHub's schema
  (`bun --cwd packages/github schema`) no longer has such fields, or a graphql release makes the
  check optional. nzyme's `packages/linear` pins graphql 17.1.0 separately, which installs its own copy.

### oxlint-tsgolint 7.0.2009 (attempted 2026-12-07, reverted)

- **Problem**: `typescript/no-meaningless-void-operator` (enabled by nzyme's oxlint preset) now
  reports `void ref.value;`, the statement a computed or getter uses to read a reactive value as a
  dependency without using it. Its autofix deletes the `void`, leaving a bare expression.
- **Error**: `typescript(no-meaningless-void-operator): void operator is useless here; it should only
  discard a call's return value`, in `packages/app/review/ReviewFiles.ts` (7×) and
  `packages/app/item/useItemArrangement.ts`.
- **Status**: skip — the version is held at nzyme's root anyway (General Rules).
- **Notes**: 7.0.2008 does not report it. When nzyme moves past 7.0.2008, the rule's options or
  nzyme's preset need deciding (in nzyme), not this repository's code. 7.0.2008 also adds
  `typescript/no-unsafe-class-instance-assignment`, whose two findings here were fixed on
  2026-12-07.

### @fontsource/commit-mono and @fontsource/monaspace-{argon,neon,xenon} 6.0.1 (not attempted, 2026-12-30)

- **Problem**: version 6 cuts the fonts into new subsets. `latin-*.css`, the only files
  `packages/app/styles/main.scss` imports for these four, no longer has Polish and other extended Latin
  letters or arrows, nor Commit Mono's box drawing; they moved to the new `extra-*.css`. The covered
  characters fall from 1175 to 225 (Commit Mono) and from 487 to 225 (Monaspace). The latin files also lose
  OpenType features: all of them in Commit Mono, the stylistic sets among others in Monaspace. Monaspace's
  ascent and descent (`hhea`) change from 0.7825 / -0.2175 to 0.945 / -0.2 em, so its lines may sit
  differently.
- **Error**: none; every check could pass while code in these fonts falls back to another font.
- **Status**: needs-migration
- **Notes**: found by comparing the font files (character maps, features, metrics) of 5.3.1 and 6.0.1.
  Moving means importing `extra-*.css` too, and looking at line height in the app. The other
  families moved to 6 on 2026-12-30: their imported files cover at least what they did, at the same widths
  and vertical metrics.

### @fontsource/geist 6.0.1 (not attempted, 2026-12-30)

- **Problem**: version 6 ships WOFF2 only. `packages/app/scripts/generateIcons.ts` reads
  `geist-latin-700-normal.woff`, and opentype.js cannot read WOFF2 without a separate decompressor.
- **Error**: `bun --cwd packages/app icons` would not find the file; no check runs that script.
- **Status**: needs-migration
- **Notes**: the CSS is fine: same widths and metrics, wider coverage. Move it (in `packages/app` and
  `packages/docs` together) once the script reads the font another way, such as from a copy of the file in
  the repository or through a WOFF2 decompressor.

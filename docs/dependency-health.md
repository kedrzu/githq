# Dependency Health

Last full review: 2026-12-07

Direct dependencies of this repository's own workspaces (the root and `packages/*`) that were
deprecated, renamed or abandoned, found by the registry `deprecated` check or the monthly full review
of `/dev:update-packages`. nzyme's dependencies have their own log, `nzyme/docs/dependency-health.md`.
The update run never migrates one; it raises each finding until the owner decides. One `###` per
package with the fields below. A decided finding is raised again only when its situation changes; a
`pending` one goes into every run report.

## Findings

### lucide-vue-next

- **Found**: 2026-12-07 — registry deprecation
- **Used in**: `@githq/app` (317 files import icons from it), `@githq/docs` (7 files)
- **Evidence**: npm: "Package deprecated. Please use @lucide/vue instead." (`bun info lucide-vue-next deprecated`)
- **Successor**: `@lucide/vue`, the same icon set under Lucide's new package name; nzyme's `logging-ui`
  already uses it (1.70.0).
- **Recommendation**: migrate. The icon components keep their names, so the change is mostly the import
  path in each file plus the two manifests; check that the icon names the app uses all exist in
  `@lucide/vue` and that the rendered SVGs (stroke width, size props) are unchanged.
- **Decision**: pending

### Not findings, recorded so a later review does not re-raise them

- **`fast-myers-diff`**: last release 3.2.0 (2024-01), last commit 2024-06; not archived, no notice. A
  small finished algorithm library.
- **`vue-draggable-plus`**: last release 2026-01, 107 open issues, no notice. Quiet, not abandoned; worth
  a look at the next review.
- **`vitepress`**: stable 1.6.4 (2025-08) with 2.0 in alpha; active.
- **`@resvg/resvg-js`**: the repository moved from `yisibl/resvg-js` to `thx/resvg-js`; npm metadata
  still names the old one, which redirects. Active.
- **`@graphql-codegen/typescript-generic-sdk`**: lives in the community repository, released 6.0.x in
  2026-11; not deprecated (only `typescript-react-apollo` there is).
- **The families** — `@fontsource/*`, `@storybook/*`, `@graphql-codegen/*`, the oxc tools, the Vue and
  Nuxt cores, Playwright, axe — are on their current generation and actively released.

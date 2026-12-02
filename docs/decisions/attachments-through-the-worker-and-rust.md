# Attachments through the Worker and Rust

## Status

Accepted (2026-12-01).

## Context

The Markdown editor should attach images and videos as github.com does: paste, drop or pick a file, and its Markdown
lands in the text. GitHub's REST and GraphQL APIs have no upload; github.com and GitHub CLI use a separate endpoint.

Facts the decision rests on:

- `POST https://uploads.github.com/user-attachments/assets?name=…&content_type=…&repository_id=…` with the raw bytes
  and `Authorization: token gho_…` answers `201 {"url":"https://github.com/user-attachments/assets/<uuid>"}`; `text/plain`
  and `application/pdf` answer `422 … "content_type is not included in the list of allowed content types"`. (Checked
  2026-12-01 with curl and `gh auth token` against kedrzu/githq, repository id 1407056857.)
- `OPTIONS` there with `Origin: http://localhost:8787` answers `400 {"message":"Bad Content-Length"}` with no
  `Access-Control-*` headers: no CORS, so a web page can't call it. (Checked 2026-12-01.)
- `Authorization: Bearer` answers 404 there (cli/cli issue #14495, 2026-09-22).
- GitHub CLI's `--attach` (gh v2.99.0, GitHub changelog 2026-09-01) uses the same endpoint. It needs write access to the
  repository; the limits are 10 MB for images, 10 MB for video on Free and 100 MB on paid plans.
- User tokens of third-party GitHub Apps are refused (cli/cli #14495 comments, 2026-10-14). githq signs in through
  OAuth Apps (`docs/design/githq/DECISIONS.md` D3, D50), whose `gho_` tokens with `repo` scope work.
- Cloudflare caps request bodies at 100 MB on Free and Pro: a larger one gets a 413 from the edge before the Worker
  runs.
- The desktop app talks to nothing but GitHub, and githq.dev plays no part in it (D23, D50).

## Options Considered

- **A pass-through in the Worker on the web, Rust on the desktop.** The web gets uploads at the cost of the token
  passing through githq's server; the desktop keeps D23's promise. Two callers of one contract
  (`packages/github/src/attachments.ts`). Chosen (owner).
- **The Worker for both.** Less code, but the desktop's token would pass through githq.dev, which D23 avoids. Rejected.
- **The desktop only.** No token through the Worker, but no upload on the web. Rejected.
- **Committing files to the repository and linking their raw URLs.** Writes commits into the user's repository, and a
  private repository's raw URLs don't render through GitHub's image proxy. Rejected.
- **Full validation in the Worker with a type table shared with the app.** Rejected (owner, 2026-12-01): GitHub refuses
  a bad type itself.

## Decision

- **Web.** The app posts to `POST /api/attachments` on its own origin with GitHub's query, the raw bytes and
  `Authorization: token <t>` (`packages/app/services/UploadAttachmentCommand.ts`). The Worker
  (`packages/worker/src/attachments.ts`) streams the request to GitHub and GitHub's answer back, status and body as
  they are. It checks only what keeps a malformed request from GitHub (owner, 2026-12-01): the method, a `token` header,
  a numeric repository id and Content-Length. It stores nothing and logs neither the token nor the file.
- **Desktop.** Rust uploads straight to GitHub (`packages/desktop/src-tauri/src/attachments.rs`, called by
  `packages/app/desktop/NativeUploadAttachmentCommand.ts`); each upload can be cancelled by its id.
- **Types.** Images and video only, as GitHub accepts. The app refuses another type, or a file over 10 MB (images) or
  100 MB (video), before sending it (`packages/app/attachments/attachmentTypes.ts`); what else GitHub refuses, it says.
- **Editor** (`packages/app/components/useMarkdownAttachments.ts`, `MarkdownEditor.vue`). Each file stands as a
  placeholder at the caret until its URL replaces it. Closing an editor aborts its uploads, and placeholders a closed
  editor left are removed when an editor opens (owner, 2026-12-01). While an upload runs the editor reports it, and its
  callers hold back whatever posts the text, including the item view's `⇧X`, which posts the draft before closing.
- **Permission.** Below WRITE on the repository the control is off, as GitHub refuses the upload; a permission GitHub
  hasn't told allows it.

## Consequences

- A user's token passes through githq's server outside the OAuth exchange for the first time, on the web only. The
  Worker still stores nothing; the desktop's token never reaches githq.dev.
- The Worker gains a request body it streams; files over 100 MB never reach it (Cloudflare's 413), which GitHub's own
  limits make moot for images and Free plans.
- Nothing but images and video can be attached, until GitHub's endpoint takes more.
- The endpoint is outside GitHub's REST and GraphQL APIs, shared with github.com and GitHub CLI; a change on GitHub's
  side breaks uploads on both platforms at once.

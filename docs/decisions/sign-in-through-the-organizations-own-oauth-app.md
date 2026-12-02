# Sign in through the organization's own OAuth App

## Status

Accepted (2026-11-30).

## Context

githq signs in through its own GitHub OAuth App (`docs/design/githq/DECISIONS.md` D3). An organization with OAuth app
access restrictions, the default for new organizations, hides its private repositories and projects from that app until
an owner approves it. People hesitate to ask for, and owners to grant, approval of a third-party app that would hold
`repo` access to the organization.

Facts the decision rests on:

- "Applications that are owned by the organization are automatically given access to the organization's resources."
  (GitHub Docs, "About OAuth app access restrictions", checked 2026-11-30.) An app owned by a member's personal account
  gets no such access.
- GitHub's Device Flow needs only the app's client ID, no secret, and the app must have "Enable Device Flow" ticked; a
  client ID GitHub doesn't know, or an app with Device Flow off, is refused when the code is requested.
  (DECISIONS.md Q1 and D23, checked 2026-10-12.)
- GitHub's Device Flow endpoints answer no CORS, so a web page can't call them (D23, checked 2026-10-12).
- Renewing an expiring user token and revoking a token both need the client secret.
- GitHub keeps at most ten tokens per user, OAuth App and scope combination; the next authorization revokes the
  oldest (GitHub Docs, "Authorizing OAuth apps").

## Options Considered

- **The organization's own OAuth App, by Device Flow with the client ID the user enters.** The organization owns and
  controls the app, deletes it to end everyone's access, and githq never has its secret. Costs: githq can't renew or
  revoke its tokens. Chosen.
- **The organization's app with its client secret given to githq**, running the web flow and refresh through the
  Worker. Expiring tokens and revoke would work, but githq would hold an organization's secret: the very trust the
  option exists to avoid. Rejected.
- **A GitHub App.** Installing it in the organization still needs an owner, its user tokens reach only installations,
  and it has no REST access to user-owned Projects (D3). Rejected.
- **Classic personal access tokens in production.** Organizations can restrict them too, and a long-lived broad
  credential would sit in the browser (D1). Rejected.
- **Reading the app's name and logo from GitHub's public sign-in page**, to show it before the code step. Nothing
  without the secret gives them otherwise; scraping is fragile (owner). Rejected: GitHub's own screen, where the code is
  entered, shows the real name and logo.

## Decision

- **Sign-in.** A second way to sign in, on the web and the desktop: on the Sign in page, "Sign in with your
  organization's app" opens `/auth/organization-app`. Its first step guides an owner through creating the app at
  `github.com/organizations/<org>/settings/applications/new` (callback URL required by GitHub's form, unused, shown as
  `http://localhost` since 2026-12-02; Device Flow on; expiring user tokens off; githq's icon offered as the app's logo
  since 2026-12-02). The user enters the client ID, which must match `OAUTH_APP_CLIENT_ID_PATTERN` (`Ov23` and 16
  characters, or 20 hex; shared by the form, the Worker and Rust through
  `packages/github/src/oauthClientIdExamples.json`), then enters the code at github.com/login/device. One `DeviceSignIn`
  (`packages/app/auth/`) runs both platforms behind a `DeviceFlow` seam.
- **Web.** The Worker passes the two requests through, `POST /api/auth/device/code` and `POST /api/auth/device/token`
  (`packages/worker/src/githubDeviceFlow.ts`). It holds no secret for the app, stores nothing, logs no device code,
  user code or token, and counts `token_created` unless usage statistics are off. The token passes through it once on
  the way to the browser, as with githq's own app's code exchange.
- **Desktop.** The native Device Flow takes the client ID per attempt; Rust calls GitHub, githq.dev takes no part. Since
  2026-12-02 it serves organization apps only and requires the client ID: githq's own app signs in on the desktop in the
  browser, through the Worker ([decision record](desktop-signs-in-in-the-browser-over-a-loopback-redirect.md)).
- **Tokens.** Scopes stay `repo project read:org`, and a narrower grant is refused. A grant with a refresh token or an
  expiry is refused and never stored. The session's credentials carry `clientId` (`null` for githq's own app).
- **Sign-out and approval.** A session through an organization's app never calls the revoke endpoint; Settings ·
  Account says the token stays valid on GitHub and links to `github.com/settings/connections/applications/<client id>`,
  where approval links of that session also point. A token GitHub stops accepting ends the session on the
  organization-app page with the client ID filled in.
- **Remembered apps.** The device keeps the apps it signed in through (`githq.organizationApps`: client ID,
  organization login if given, last use), also after sign-out, for one-click sign-in; each can be forgotten.
- **A Sign in page on the web** at `/login`, the same column as the desktop's first screen. Every "Sign in" on the
  landing page opens it, and failures come back to it. This reverses "no sign-in screen of our own on the web"
  (DECISIONS.md D21, superseded by D50).

## Consequences

- An organization that won't approve githq can still use it with its private data, while keeping the app, its
  secret and the power to end access to itself.
- Signing out leaves the token valid on GitHub until the user revokes it there; up to 10 stay live per user and app.
  The account screen and the docs say so.
- An organization app whose tokens expire can't be used; the page says which setting to change.
- Signing in from the landing page takes one more click, through the Sign in page.
- The Worker gains two endpoints; it still holds no task data and only githq's own app's secret.
- Every session stored before this change fails to parse and signs out once (greenfield, no migration).

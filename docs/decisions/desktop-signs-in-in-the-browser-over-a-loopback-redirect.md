# The desktop app signs in in the browser over a loopback redirect

## Status

Accepted (2026-12-02).

## Context

The desktop app signed in through githq's own OAuth App with GitHub's Device Flow (`docs/design/githq/DECISIONS.md`
D23): githq showed a code, the user copied it, opened `github.com/login/device`, pasted it and approved. D23 chose it so
the app would hold no client secret, githq.dev would play no part, and the token would never pass through githq's
server.

Since #274 those reasons no longer hold. GitHub's OAuth App tokens expire after 8 hours, and the desktop app renews its
token through the Worker's `POST /api/auth/refresh`, which holds the secret: the app already depends on githq.dev, and
its refresh token already passes through the Worker. Device Flow only cost the user clicks.

An organization's own OAuth App (D50, [its decision record](sign-in-through-the-organizations-own-oauth-app.md)) still
needs Device Flow: githq never has that app's secret, and Device Flow is the only flow without one.

Facts the decision rests on (GitHub Docs, "Creating an OAuth app" and "Authorizing OAuth apps", checked 2026-12-01):

- An OAuth App takes up to 10 callback URLs.
- "The `redirect_uri` does not need to match the port specified in the callback URL for the app" for a loopback
  address, so one registered `http://127.0.0.1/auth/callback` covers a random port. The same page's section on
  wildcards says the port must match. **Checked 2026-12-02 against the development OAuth App** with
  `http://127.0.0.1/auth/callback` registered: GitHub redirected an authorization with
  `redirect_uri=http://127.0.0.1:53211/auth/callback` to that port, adding `code`, `state` and `iss`. The port need not
  match.
- PKCE is supported, S256 only. When the authorization request carried a `code_challenge`, the exchange requires the
  `code_verifier`. The exchange still requires `client_secret`.
- RFC 8252 (OAuth 2.0 for Native Apps) recommends the system browser and a loopback redirect on a port the app picks
  at run time.

## Options Considered

- **The system browser with a loopback redirect, the code exchanged by the Worker with PKCE.** GitHub's consent screen
  opens in the browser, where the user is usually signed in to GitHub already, and sends it back to a port the app
  listens on. The Worker adds the secret; the app keeps the PKCE verifier, so a code caught on the way is useless.
  Costs: the token passes through githq.dev once, as on the web, and both OAuth Apps need a second callback URL.
  Chosen.
- **Keep Device Flow.** Four steps for the user (copy a code, open GitHub, paste, approve) and, since #274, nothing
  bought by them. Rejected.
- **The web flow on githq.dev with a deep link back into the app** (`githq://`). The browser asks "Open githq?" before
  handing over, deep links are unreliable on Linux, and another app can register the same scheme and receive the
  code. Rejected (owner, 2026-12-01).
- **A loopback redirect with the client secret in the app.** Anyone can read a secret shipped in a binary, and the
  Worker already holds it. Rejected (owner, 2026-12-01).

## Decision

- **Flow.** "Sign in with GitHub" on the desktop, through githq's own app:
  1. The webview (`packages/app/desktop/BrowserSignIn.ts`) makes a random `state` and a PKCE verifier and its S256
     challenge.
  2. Rust (`packages/desktop/src-tauri/src/loopback.rs`) listens on `127.0.0.1` on a random port for this attempt
     only, and the system browser opens GitHub's consent screen with the client ID,
     `redirect_uri=http://127.0.0.1:<port>/auth/callback`, the state and the challenge.
  3. GitHub sends the browser to the listener. It takes the single `GET /auth/callback` whose `state` matches and
     answers anything else with a 404, leaving the attempt open. It answers the browser with a 302 to
     `https://githq.dev/auth/desktop?result=received|denied|failed`, a web page with no sign-in that says to return to
     githq or that the sign-in was cancelled or failed (G36–G38). It brings the window to the front and hands the code
     to the webview.
  4. The webview posts `{ code, redirectUri, codeVerifier }` to the Worker's `POST /api/auth/desktop/token`
     (`exchangeDesktopToken` in `packages/worker/src/githubOAuth.ts`), which adds the client secret and returns the
     token. It accepts only a `redirectUri` of `http://127.0.0.1:<1024–65535>/auth/callback` and a verifier of 43–128
     characters, and answers CORS to any origin, like the refresh: a code is useless without its verifier. It stores
     nothing and logs no code or token.
- **The attempt** ends on success, Cancel, a new attempt or after 10 minutes. "Open GitHub again" reopens the same
  address with the same port and state.
- **Tokens** as before: scopes `repo project read:org`, a narrower grant refused, kept in the OS keychain, renewed
  through `/api/auth/refresh` and revoked through the Worker on sign-out.
- **Usage statistics.** The exchange counts `token_created` with the client `desktop`, unless usage statistics are off,
  as the web's sign-in does.
- **Organization apps keep Device Flow**, on the web and the desktop. The native `device_start` requires a client ID;
  the compiled-in fallback to githq's own is gone.
- **Development.** `bun run dev:desktop` also starts the Worker on 8788. A local `bun run build:desktop` (`GITHQ_ENV`
  unset or `dev`) trades its code at the dev Worker on `http://localhost:8787`, so `bun run dev` has to run; a dev-only
  CSP in `packages/desktop/src-tauri/tauri.local.conf.json` allows it.

## Consequences

- Signing in on the desktop takes one click and an approval on GitHub, as on the web.
- The token passes through githq.dev once at sign-in. Together with the renewal and the revocation, the desktop app now
  depends on githq.dev for every operation that needs the secret; GitHub's API calls still go straight from the app.
- githq's OAuth Apps, production and development, need `http://127.0.0.1/auth/callback` as a second callback URL
  (`docs/desktop/RELEASING.md`); GitHub ignores its port, so one entry covers every attempt's random port.
- Desktop sign-ins are now counted like the web's.
- Device Flow remains in Rust and in the Worker for organization apps only.

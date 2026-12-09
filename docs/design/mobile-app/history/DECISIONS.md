# Retired decisions

Decisions that held once, in full, under their original IDs. Never edited after being written.

## D3

Retired 2026-12-07, replaced by [D8](../DECISIONS.md#d8): its "how" — a Worker bounce to `githq://`, the exchange on the
native side — was the design agent's proposal; the desktop's sign-in built on main (#399) and the reopened `https`
callback changed both.

**The phone app signs in with GitHub's ordinary web flow through our Worker, the way the website does, not with the
Device Flow the desktop app uses.** (2026-11-15, owner)

How, as the design agent proposes it (not yet confirmed): the app opens GitHub's consent screen in an
`ASWebAuthenticationSession` (iOS's system sign-in sheet, which shares Safari's cookies, so a user signed in to
GitHub in Safari only taps Authorize). GitHub returns to a githq.dev path under the registered callback, which the
Worker answers with a redirect to the app's own scheme (`githq://…`) carrying the code and `state`; the sheet hands
that address to the app. The app trades the code for tokens at the Worker's token endpoint, with PKCE, so a code
caught by another app that claimed the same scheme is worthless without the verifier the app kept.

**Why.** On a phone the Device Flow means copying a code, pasting it on github.com and coming back — three steps
more than one tap on Authorize, on the very first screen a new user meets. The cost the desktop app avoided — the
token passing through our Worker — is already paid on the web, and by the desktop app too since GitHub's tokens
expire after 8 hours and every refresh goes through the Worker ([githq D1](../githq/DECISIONS.md#d1)).

> **Checked 2026-11-15:** GitHub supports PKCE on the OAuth App web flow since 2025-07-14, optional, `S256` only —
> [changelog](https://github.blog/changelog/2025-07-14-pkce-support-for-oauth-and-github-app-authentication/). The
> token request still lists `client_secret` as "Required", so PKCE adds to the Worker's exchange, it does not replace
> it — [authorizing OAuth apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps).
> A `redirect_uri` may point at "a subdirectory of the callback URL" on the same host and port (with wildcard
> matching on); nothing on that page allows a custom scheme as the callback, hence the Worker's bounce.

> **Checked 2026-11-15:** the token endpoint answers only the app's own origin, while refresh and revoke answer
> every origin because the desktop webview calls them — `packages/worker/src/githubOAuth.ts:117-125,171`. The phone
> app's origin is not githq.dev. The native side runs the exchange (design agent, stated to the owner 2026-11-15
> without objection), so the endpoint's same-origin guard stays as it is.

> **Checked 2026-11-15:** `ASWebAuthenticationSession` exists since iOS 12; an `https` callback
> (`Callback.https(host:path:)`) only since iOS 17.4 —
> [Apple](https://developer.apple.com/documentation/authenticationservices/aswebauthenticationsession/callback/https(host:path:)).
> No official Tauri plugin wraps it; the community `tauri-plugin-auth-session` 0.2.2 does (3 stars, last push
> 2026-03-23) — [crates.io](https://crates.io/crates/tauri-plugin-auth-session).

**Rejected.**

- The Device Flow, as on the desktop — no client secret and the token never touches the Worker, but copying and
  pasting a code on a phone is too clumsy for a first sign-in (owner).

## D4

Retired 2026-12-07: main built the desktop's sign-in differently (#399) — a loopback redirect to `127.0.0.1` with
PKCE and the Worker's `POST /api/auth/desktop/token`, the Device Flow kept for an organization's own OAuth App — and
rejected this decision's deep link back through a githq.dev page. The desktop's sign-in is governed by
[githq D23](../../githq/DECISIONS.md#d23) and [githq D50](../../githq/DECISIONS.md#d50), no longer by this design.

**The desktop app signs in the same way as the phone app: GitHub's web flow through the Worker, with PKCE, landing
back in the app through the `githq://` address; the Device Flow goes from githq entirely.** (2026-11-15, owner)

On the desktop the consent screen opens in the system browser, and the Worker's bounce to `githq://` reaches the
app through the deep link it already registers ([desktop deep links](../../decisions/desktop-deep-links-and-web-hand-off.md)).
The Worker's callback path, its bounce and the PKCE exchange are one mechanism for both apps; only what opens the
consent screen differs (iOS's sign-in sheet, the desktop's browser).

**Why.** The desktop's reason for the Device Flow — the token never passes through our server — stopped holding once
every 8-hour refresh went through the Worker ([D3](#d3)). One way to sign in in the native apps is one thing to
build, test and explain.

**Rejected.**

- Keeping the Device Flow on the desktop next to the web flow on the phone — it works and costs nothing to keep, but
  two sign-ins to maintain for no remaining reason (owner; the design agent had recommended keeping it).
- A loopback redirect on the desktop (a local port catching the callback) — rejected for the desktop originally
  because it needed the client secret in the app; with the Worker doing the exchange that is gone, but it would
  still be a second mechanism beside the phone's.

## D5

Retired 2026-12-08, replaced by [D5](../DECISIONS.md#d5): a Stable build's number became `<count>.1`, since the
Development build of the same commit already holds `<count>` in App Store Connect; the streams and the version stay.

**The iPhone app follows the desktop's two streams: every Development build also goes to TestFlight, and every
Stable release is submitted to the App Store and released automatically once Apple approves it. Its version is the
desktop's version split in two: `0.3.0` as the version, the count of commits on `main` as the build number.**
(2026-11-15, streams and versions the design agent's proposal, accepted by the owner; release on approval the
owner's pick)

**Why.** The desktop already has the streams, the version arithmetic and the owner's word to release
([desktop releases](../../desktop-releases/README.md)); the phone joins them instead of getting a process of its own,
so "wydajemy" stays one word for every platform. TestFlight's internal testers are what the Development stream is on
the desktop: the owner gets every merge on their iPhone. iOS refuses the desktop's `0.3.0-dev.214` as a version, so
the `-dev.N` part moves into the build number, which every upload needs anyway and which only grows.

> **Checked 2026-11-15:** `CFBundleShortVersionString`: "The required format is three period-separated integers,
> such as 10.14.1" — [Apple](https://developer.apple.com/documentation/bundleresources/information-property-list/cfbundleshortversionstring).
> TestFlight: "up to 100 internal testers"; "Your build becomes unavailable for testers after 90 days" —
> [TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview).
> Beta App Review is described only for external testers
> ([external testers](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers));
> no page states verbatim that internal builds skip it.

> **Checked 2026-11-15:** Tauri builds for the store with `tauri ios build --export-method app-store-connect` and
> uploads with `xcrun altool --upload-app --type ios … --apiKey … --apiIssuer …` —
> [Tauri](https://v2.tauri.app/distribute/app-store/); Apple lists altool among the current upload tools —
> [upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds). No CI recipe in
> either.

Consequence accepted: when Apple rejects a release, the desktop already has that version and the phone does not;
the fix ships in the next release.

**Rejected.**

- Holding an approved release for a second word from the owner — control over the moment, but every release becomes
  two steps days apart (owner).
- A release process of the phone's own, separate from the desktop's — a second version line and a second word to
  release, for nothing the shared one cannot do.

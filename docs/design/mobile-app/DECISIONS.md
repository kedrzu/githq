# Decisions

The decisions in force: grepped and re-entered, never read front to back. A heading is the decision's ID alone, so
`DECISIONS.md#d3` keeps resolving after the wording is sharpened. Retired decisions, the journal and notes from
reviews live in [history/](history/).

**Before proposing a change in an area, read the Rejected lines of its decisions and the history they link to.**
Reopening a rejected option is right when its premise changed; repeating it without knowing it was rejected is not.

## D1

**The phone app ships the built web app inside its bundle, as the desktop app does, and is published on the App
Store (later Google Play) for anyone; iOS comes first.** (2026-11-15, owner: published, must pass every review check,
paid Apple Developer account; bundling was the design agent's recommendation, accepted by the owner)

**Why.** The three reasons the desktop app rejected a thin webview hold on a phone unchanged
([githq D23](../githq/DECISIONS.md#d23)): it cannot start offline, the code holding a `repo`-scoped token would be
whatever githq.dev serves at that moment, and native APIs (the Keychain) would be reachable from a remote origin.
On top of that, App Review turns down repackaged websites, and the app is meant to be published.

> **Checked 2026-11-15:** App Review Guidelines 4.2: "Your app should include features, content, and UI that elevate
> it beyond a repackaged website." 2.5.2: apps may not "download, install, or execute code which introduces or
> changes features or functionality of the app" —
> [guidelines](https://developer.apple.com/app-store/review/guidelines/).

Consequence accepted: no self-updater on iOS; every web change reaches the phone only with a new build through
review, so the app trails githq.dev.

> **Checked 2026-11-15:** a free Apple ID can install a build from Xcode, but "You can register up to 3 devices,
> which expire after 7 days" — [compare memberships](https://developer.apple.com/support/compare-memberships/). Moot:
> the owner has the paid program.

**Rejected.**

- A thin WKWebView loading githq.dev, with the browser's cache — updates for free, but the three desktop reasons
  above plus the 4.2 risk for a published app. Would win only for an app that never goes to the public store.
- Downloading new web bundles over the air into a bundled app — 2.5.2 forbids code that changes features, and it
  brings back "the code is whatever we serve today".

## D2

**The phone app is built with Tauri v2, as further targets of the existing desktop project, not with Capacitor or a
native app.** (2026-11-15, design agent's proposal, confirmed by the owner the same day)

**Why.** The desktop app's native side — the Device Flow, opening links, deep links — is Rust in
`packages/desktop/src-tauri`, and the SPA talks to it through one bridge (`packages/app/desktop/NativeBridge.ts`).
Tauri's mobile targets reuse both; Capacitor would start the native side from nothing.

> **Checked 2026-11-15:** mobile ships in Tauri 2.0, with caveats: "We are not completely happy about the developer
> experience at the moment" and "On mobile not all of the official plugins are supported" —
> [Tauri 2.0](https://v2.tauri.app/blog/tauri-20/). Deep links support iOS, universal links and custom schemes —
> [deep linking](https://v2.tauri.app/plugin/deep-linking/). The updater's setup is guarded by `#[cfg(desktop)]` —
> [updater](https://v2.tauri.app/plugin/updater/). No official Keychain plugin found.

> **Checked 2026-11-15:** the desktop keeps the token with the `keyring` crate 4.2
> (`packages/desktop/src-tauri/Cargo.toml:15`, `src/credentials.rs`). Its companion stores cover both phones:
> `apple-native-keyring-store` ("On iOS there is just one secure store: the 'protected data' store") and
> `android-native-keyring-store` (SharedPreferences and the Keystore; the app must first initialise `ndk-context`'s
> application context, so some Kotlin glue) — [docs.rs](https://docs.rs/apple-native-keyring-store/latest/apple_native_keyring_store/),
> [docs.rs](https://docs.rs/android-native-keyring-store/latest/android_native_keyring_store/). Read through a
> summarising fetch, not verbatim; entitlements not checked. So the token store is not where Tauri falls short; the
> one native piece with no maintained wrapper is iOS's sign-in sheet ([D8](#d8)), a small Swift plugin of our own.

**Rejected.**

- Capacitor — mature on mobile, but none of the desktop's native code carries over. Would win if Tauri's iOS target
  blocks something we need.

## D5

**The iPhone app follows the desktop's two streams: every Development build also goes to TestFlight, and every
Stable release is submitted to the App Store and released automatically once Apple approves it. Its version is the
desktop's version split in two: `0.3.0` as the version, and as the build number the count of commits on `main` for a
Development build, `<count>.1` for a Stable one.** (2026-11-15, streams and versions the design agent's proposal,
accepted by the owner; release on approval the owner's pick; the Stable build number the owner's, 2026-12-08)

**Why.** The desktop already has the streams, the version arithmetic and the owner's word to release
([desktop releases](../desktop-releases/README.md)); the phone joins them instead of getting a process of its own,
so "wydajemy" stays one word for every platform. TestFlight's internal testers are what the Development stream is on
the desktop: the owner gets every merge on their iPhone. iOS refuses the desktop's `0.3.0-dev.214` as a version, so
the `-dev.N` part moves into the build number, which every upload needs anyway and which only grows. A Stable release
is built from a commit whose Development build already went to App Store Connect as `<version> (<count>)` when the
version is a new minor, and App Store Connect takes a build number only once per version, so the Stable build adds
`.1`; the Development builds keep the plain count.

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

> **Checked 2026-12-08:** the Release workflow names the Stable build `$(git rev-list --count HEAD).1`
> (`.github/workflows/release.yml`, step "Name the version"), and `ios-submit.yml` looks the build up by the same
> number (`waitForBuild` in `packages/app/scripts/appStoreSubmit.ts`).

Consequences accepted: when Apple rejects a release, the desktop already has that version and the phone does not;
the fix ships in the next release. A Stable release published while the previous version is still with Apple
(waiting for or in review) is not submitted by itself: App Store Connect takes no new version until that one is
released or rejected, and `ios-submit` is re-run once it is (owner, 2026-12-08).

**Rejected.**

- The plain commit count as every build's number, Stable too — App Store Connect refuses the Stable upload when the
  same commit's Development build already took the number for that version
  ([history](history/DECISIONS.md#d5)).
- Withdrawing the version still waiting for review so the new release goes in at once — automatic, but it throws
  away a review in progress for a release that may be a day newer (owner, 2026-12-08).
- Holding an approved release for a second word from the owner — control over the moment, but every release becomes
  two steps days apart (owner).
- A release process of the phone's own, separate from the desktop's — a second version line and a second word to
  release, for nothing the shared one cannot do.

## D6

**Apple's reviewers sign in with a token: the phone app, and only the phone app, offers a small "Sign in with a
token" link under the main sign-in, reusing the token form that today exists only in the local test build; a
dedicated GitHub demo account with a repository, issues, pull requests and a project supplies the token, given to
Apple in the review notes.** (2026-11-15, design agent's proposal, accepted by the owner; phone only the owner's pick)

**Why.** App Review needs a working demo login (2.1(a): "include demo account info … if your app includes a
login"), and GitHub's own sign-in page stops a reviewer either way: an account without 2FA may be asked for a code
sent to its email from an unrecognised device, and an account with 2FA needs a live code. A token skips GitHub's
page entirely. The web and the desktop have no reviewer, so they get no second way to sign in.

> **Checked 2026-11-15:** "GitHub will not ask you to perform device verification when you have 2FA enabled, or
> when you sign in using a passkey"; without 2FA it may, "when you access your account from an unrecognized device
> for the first time" — [docs.github.com](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/verifying-new-devices-when-signing-in)
> (via a summarising fetch). Recovery codes: "it cannot be reused" —
> [docs.github.com](https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa/configuring-two-factor-authentication-recovery-methods).
> The token form: `packages/app/auth/DevTokenForm.vue`, built only for `GITHQ_TARGET=local`.

Consequences accepted: a second way to sign in is visible in the published phone app; the demo token must be replaced
before it expires, or the next review fails.

**Rejected.**

- A demo account without 2FA plus a mailbox whose password goes to Apple, so the reviewer reads the code themselves
  — no app change, but two sign-ins for the reviewer, and a fiddly demo is a common reason for rejection.
- A demo mode on the mocked GitHub the e2e tests use — the nicest for a reviewer, but needs Apple's prior approval
  and ships test code in the published app.
- The token link on every platform — nobody reviews the web or the desktop app (owner).

## D7

**The phone app's web app is built for a fourth target, `mobile`, beside `production`, `local` and `desktop`: native
code shared with the desktop goes into both native targets, and what belongs to one of them only is cut out at build
time. One `mobile` target serves iOS and Android; Tauri settles what differs between them.** (2026-11-16, design
agent's proposal, accepted by the owner)

Shared by both native targets: the bridge to Tauri, the PKCE exchange at the Worker, an organization's own app's
Device Flow ([githq D50](../githq/DECISIONS.md#d50)), the token store, opening links. What opens GitHub's consent
screen differs: the desktop's loopback listener ([githq D23](../githq/DECISIONS.md#d23)), the phone's sign-in sheet
([D8](#d8)). Desktop only: the updater and its status bar segment, the stream choice
in Settings · Updates, the macOS window controls. Phone only: the token link ([D6](#d6)). iOS runs its own build through a
platform config file of Tauri's, so `tauri ios build` builds the `mobile` target.

**Why.** It is how the desktop's code is kept out of the web today — a build target, with a script after the build that
asserts what is absent (`packages/app/nuxt.config.ts:24`, `checkProductionBuild.ts`) — so the same check can prove the
token link never reaches the desktop and the updater never reaches the phone. On the phone the stream is which app you
installed (TestFlight or the App Store, [D5](#d5)), so there is nothing to choose in Settings and no updater to show.

**Rejected.**

- One native build for both, asking Tauri at run time which platform it is on — one build fewer, but the desktop's
  code ships to the iPhone and keeping the token link off the desktop rests on a run-time check rather than on the code
  being absent. Would win if the fourth build became a burden to maintain.

## D8

**The phone app signs in with GitHub's ordinary web flow through the Worker, as the website and the desktop do, not
with a code copied to github.com. GitHub's consent screen opens in iOS's own sign-in sheet (`ASWebAuthenticationSession`)
and GitHub returns to an `https://githq.dev/…` address, which the sheet catches itself
(`Callback.https`), so there is neither a page that forwards to the app nor a `githq://` scheme. The app keeps a PKCE
verifier and its webview trades the code at the Worker's native token endpoint, `POST /api/auth/desktop/token`, which
learns to accept the phone's return address beside the desktop's loopback one. The minimum iOS is 17.4.** (sign-in
through the Worker: owner, 2026-11-15; the sheet, the `https` return and the exchange: design agent's proposal,
accepted by the owner 2026-12-07)

An organization's own OAuth App keeps its Device Flow on the phone, as on the web and the desktop
([githq D50](../githq/DECISIONS.md#d50)): the shared Rust asks GitHub directly, and the user enters the code at
github.com — clumsy, but the only way without that app's secret, and the rare path.

Owner action before it can work: the phone's return address added as a callback URL on githq's production and
development OAuth Apps, as `http://127.0.0.1/auth/callback` was for the desktop.

**Why.** On a phone the Device Flow means copying a code, pasting it on github.com and coming back — three steps more
than one tap on Authorize, on the first screen a new user meets. The sheet shares Safari's cookies, so a user signed in
to GitHub there only taps Authorize. Returning through `https` needs nothing new on githq.dev's side but a line in the
file Apple already reads there; the desktop's objections to `githq://` (the browser asking "Open githq?", another app
claiming the scheme) do not arise inside the sheet, but with `https` there is no scheme to defend at all. The exchange
follows the desktop's, so both native apps meet the Worker the same way.

> **Checked 2026-11-15:** GitHub supports PKCE on the OAuth App web flow since 2025-07-14, optional, `S256` only —
> [changelog](https://github.blog/changelog/2025-07-14-pkce-support-for-oauth-and-github-app-authentication/). The
> token request still lists `client_secret` as "Required", so the Worker stays in the exchange —
> [authorizing OAuth apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps).

> **Checked 2026-11-15:** `ASWebAuthenticationSession` exists since iOS 12; `Callback.https(host:path:)` since iOS
> 17.4 —
> [Apple](https://developer.apple.com/documentation/authenticationservices/aswebauthenticationsession/callback/https(host:path:)).
> Whether it needs the Associated Domains entitlement was not confirmed from Apple's page. No official Tauri plugin
> wraps the sheet; the community `tauri-plugin-auth-session` 0.2.2 does (3 stars, last push 2026-03-23) —
> [crates.io](https://crates.io/crates/tauri-plugin-auth-session). So a small Swift plugin of our own.

> **Checked 2026-12-07:** githq.dev already serves `/.well-known/apple-app-site-association`, for the desktop's
> links (`packages/app/public/.well-known/apple-app-site-association`, appID `36227N57ZP.dev.githq.desktop`, `/auth/*`
> excluded). `POST /api/auth/desktop/token` answers open CORS and accepts only
> `http://127.0.0.1:<port>/auth/callback` today — `packages/worker/src/githubOAuth.ts:63,186`.

**Rejected.**

- The Device Flow for githq's own app on the phone — no secret and no Worker, but copying a code is too clumsy for a
  first sign-in (owner, 2026-11-15).
- Returning through `githq://` from a githq.dev page that forwards to the app — works on any iOS, but adds that page
  and a scheme for nothing the `https` return lacks. Would win if githq had to run on iOS older than 17.4.
- A loopback listener on the phone, as on the desktop — the sheet does not close by itself on such a return.
- The token exchange on the native side, keeping the Worker's endpoint closed — the desktop's open-CORS endpoint
  with PKCE already exists, so a second path would be built for nothing
  ([history](history/DECISIONS.md#d3)).

## D9

**The iPhone app forgets the Keychain's token on the first launch after an install. A marker file in the app's data
folder tells that launch apart, and the marker is written only once the Keychain has deleted the token.** (2026-12-07,
owner)

**Why.** iOS keeps an app's Keychain items after the app is deleted, but removes its data folder, so without this a
reinstall would find the previous install's token and sign straight back in. Deleting the app usually means "forget
me". Writing the marker last means a delete that fails is tried again on the next launch rather than leaving the token
for good.

> **Checked 2026-12-07:** `forget_after_install` in `packages/desktop/src-tauri/src/credentials.rs` runs on iOS only,
> before the window asks for the token (`lib.rs`), and looks for the file `installed` in Tauri's `app_data_dir`;
> `forget_without_marker` writes it only after `Credentials::delete` succeeded, and its tests cover both orders.

**Rejected.**

- Keeping the token across a reinstall, as iOS does by default — one sign-in fewer after a reinstall, but the user
  who deleted the app to sign out stays signed in (owner).
- Writing the marker before deleting the token — simpler, but a delete that fails once leaves the token for good.

## D10

**The token sign-in tells GitHub's refusal from GitHub out of reach. Any 4xx answer, or a token with a character
outside printable ASCII, is a refusal (IP8: "GitHub didn't accept this token"); no network, a timeout or a 5xx is GitHub
out of reach (IP12: "githq can't reach GitHub"), with the field keeping the token and not marked wrong.** (owner,
2026-12-07 and 2026-12-08)

**Why.** A token GitHub never judged may well be good, and calling it wrong sends a reviewer hunting for another one.
A character outside printable ASCII (a pasted line break, a zero-width space, a letter beyond ASCII) makes no token
GitHub could accept, and the webview refuses to send most of them in a header, which would otherwise read as GitHub
out of reach; so the app refuses it before asking. The 4xx rule is the sign-in's only: a signed-in session still ends
on a 401 alone, so a 403 rate limit keeps it.

> **Checked 2026-12-08:** `isRefusedAtSignIn` in `packages/app/auth/AuthStore.ts` treats every `GitHubApiError` with a
> 4xx status as a refusal; `packages/app/mobile/TokenSignInPage.vue` refuses a token failing `/^[ -~]+$/` and raises
> `TokenUncheckedError` for the `failed` result; `TokenSignInPage.spec.ts` covers a 403. The two states are drawn as
> IP8 and IP12 in `githq.pen` ([changelog](../githq/changelog/iphone-app.md)).

**Rejected.**

- Every failure shown as a refusal (IP8 alone) — one state fewer, but a user with no signal is told their good token
  is wrong.
- Only a 401 as a refusal, as for a signed-in session — any other 4xx would read as GitHub out of reach, though
  GitHub did answer.

## D11

**Signing in through an organization's own OAuth App has a phone variant of its page in the phone app (IP13–IP15):
the same steps as the web's (G20–G31) and the desktop's (S6–S7), with the phone's fields, a copy button for every
value to type into GitHub's form, and the device code centred with "Copy code and open GitHub" as the main button.**
(2026-12-07, owner)

**Why.** The desktop's parts have fixed widths (a 180 px key column, one-line step heads) that overflow at 358 px, and
on a phone GitHub's form is more often filled on another device, so every value needs its own copy button.

> **Checked 2026-12-07:** `packages/app/auth/OrganizationAppPage.vue` picks the phone's layout in the mobile build
> (`__MOBILE__`); `OrganizationAppCreateStep.vue`, `OrganizationAppClientIdForm.vue` and `DeviceCodePanel.vue` carry
> the IP13–IP15 variants. The screens and their parts: [changelog](../githq/changelog/iphone-app.md), round 3.

**Rejected.**

- The desktop's page as it is on the phone — no new parts, but its fixed-width columns overflow at 390 px.

## D12

**The App Review demo account of [D6](#d6) is the GitHub account `githq-review`. Its repositories, issues, pull
requests and project are made by `packages/app/scripts/appReviewDemo.ts`, which creates only what is missing; its token
is `APP_REVIEW_GITHUB_TOKEN` in the secret store under `GITHQ_ENV=review`.** (2026-12-08: the account's name the
owner's; the script and the token's environment built with the app, confirmed by the owner 2026-12-09)

**Why.** A reviewer who signs in to an empty account sees nothing to judge the app by. A script that only adds what is
missing can be re-run safely and finishes an interrupted run. The token is a credential for a real account, so it lives in an environment of its own rather than in
`prod`, where `secrets run` stops until it is stored and every signed build would carry it, as the statistics token
lives under `stats`.

> **Checked 2026-12-08:** `packages/app/scripts/appReviewDemo.ts` (`bun --cwd packages/app app-review-demo`) finds
> everything by name or title before creating it; `docs/desktop/RELEASING.md`, "App Review Information", says where the
> token goes in App Store Connect.

**Rejected.**

- The token under `GITHQ_ENV=prod` with the other secrets — one environment fewer, but every `secrets run` and every
  signed build would need and carry it.

## D13

**The iPhone app's sign-ins, token renewals and sign-outs are counted as their own client, `mobile`, in the usage
statistics, beside `web` and `desktop`.** (2026-12-08, owner)

**Why.** The phone is a separate app with its own release path, and a count that lumps it with the desktop cannot say
whether anyone uses it. Its webview calls the Worker from the macOS desktop app's origin, so the origin cannot tell
them apart: the mobile build marks the body of each OAuth request with `client: 'mobile'`, and the Worker takes the
mark only from a native app's origin, so a request from the web is never counted as the phone's.

> **Checked 2026-12-08:** Tauri 2.12.5 serves the app from `tauri://localhost` on every platform but Windows and
> Android (`protocol::origin` in `tauri/src/protocol/mod.rs`: "On Windows and Android custom protocols are served over
> `http(s)://{scheme}.localhost`; everywhere else they are served over `{scheme}://localhost`"). The mark:
> `USAGE_CLIENT_FIELD` in `packages/github/src/usageStatistics.ts`, read by `getUsageClient` in
> `packages/worker/src/usage.ts`; the stats script prints the client column as it is.

**Rejected.**

- Counting the phone as `desktop`, as both apps first were — no change, but the phone's use is invisible.

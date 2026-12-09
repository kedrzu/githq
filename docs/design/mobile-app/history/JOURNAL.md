# Journal — iPhone and Android app

Append-only. One line per decision, rejection or answer from the owner.

- 2026-11-15 — Owner's opening request (translated): build a mobile app, a hybrid one with a WebView; another agent
  is doing the phone layout. iOS first so it can be tried on an iPhone, then Android. Question: ship all the code
  inside the app, or just a WebView onto the site with caching?
- 2026-11-15 — Found: the desktop app already decided this (githq D23: bundled, thin webview rejected); the phone
  layout design already says the hybrid app shows the same layout (mobile D8). Recommended bundling; named the cost —
  no self-updater on iOS, every change through review.
- 2026-11-15 — Owner: the app is for publishing, must pass every check; has a paid Apple Developer account. Recorded
  D1 (bundled, published, iOS first) and D2 (Tauri, proposal). README written up to here. Next: signing in on a
  phone.
- 2026-11-15 — App Review findings (2026-11-15, guidelines page; 4.8 from a summary of the page, not verbatim): 4.8
  exempts "a client for a specific third-party service", so no Sign in with Apple; 2.1(a) needs "demo account info …
  if your app includes a login", demo mode only "with prior approval by Apple". GitHub's mandatory 2FA covered code
  contributors only ("If you didn't receive a notification, then you were not part of a group required to enable
  2FA" — docs.github.com, configuring 2FA), so a fresh reviewer account that contributes no code can likely sign in
  without 2FA; not guaranteed. Not yet a decision.
- 2026-11-15 — Owner: sign in through the Worker (D3), Device Flow rejected for the phone. Mechanism (system sign-in
  sheet, Worker bounce to `githq://`, PKCE) recorded as the design agent's proposal. Open: does the desktop app follow.
- 2026-11-15 — Owner: unify — the desktop app moves to the web flow through the Worker too, Device Flow removed (D4).
  Marked the sign-in part of githq D23 superseded in place (that folder still uses inline supersession notes).
  `docs/decisions/usage-statistics-with-an-opt-out.md` and `docs/desktop/RELEASING.md` mention the Device Flow as
  built; they change with the implementation, not here. Next: Keychain / Tauri plugins on iOS.
- 2026-11-15 — Checked: the desktop's `keyring` crate has iOS and Android stores, so the token keeps the desktop's
  code path; recorded under D2. Only the iOS sign-in sheet needs our own Swift. D2 still awaits the owner.
- 2026-11-15 — Owner confirmed Tauri (D2) and took builds as the next topic. Checked (2026-11-15): TestFlight allows
  "up to 100 internal testers" and a build "becomes unavailable for testers after 90 days"; review language appears
  only for external testing (no-review for internal not stated verbatim); `CFBundleShortVersionString` is "three
  period-separated integers", so no `-dev.N`; `CFBundleVersion` is one to three integers (uniqueness per upload not
  found stated); altool upload is current; Tauri documents `tauri ios build --export-method app-store-connect` and
  `xcrun altool --upload-app … --apiKey … --apiIssuer` (v2.tauri.app/distribute/app-store/), no CI recipe.
  Proposed to the owner: Development stream → TestFlight, Stable → App Store, version `0.3.0` + build number N.
- 2026-11-15 — Owner: release to the App Store automatically after approval. Recorded D5 (Development → TestFlight,
  Stable → App Store, version split into `x.y.z` + build number). README folded up to here.
- 2026-11-15 — Reviewer account, checked (2026-11-15, docs.github.com "Verifying new devices when signing in", via a
  summarising fetch): an account without 2FA may get an emailed code "when you access your account from an
  unrecognized device for the first time"; "GitHub will not ask you to perform device verification when you have 2FA
  enabled, or when you sign in using a passkey"; recovery codes are single-use. So neither a plain account nor a TOTP
  account lets an Apple reviewer sign in through GitHub's page unaided. Put to the owner: a token sign-in for the
  reviewer vs a dedicated mailbox vs demo mode.
- 2026-11-15 — Owner: token sign-in for reviewers, phone app only (D6). Next put to the owner: how the phone build
  differs from the desktop build (a target of its own or the desktop target deciding at run time).
- 2026-11-16 — Owner accepted a fourth build target `mobile` (D7). README now has the build order and what is left
  for later; folded up to here. Next: rightsize, then propose closing.
- 2026-11-16 — Rightsize (three passes). Dropped, the owner chose with the simpler version in front of them: keeping
  the Device Flow on the desktop (D4); one native build with a run-time platform check (D7). Dropped by the design
  agent: an `https` callback on iOS 17.4+ instead of the `githq://` bounce — the desktop needs the bounce anyway
  (D4), so it would be a second mechanism, not a smaller one; PKCE — cheap and answers a real interception case.
  Settled: the token exchange runs on the native side (recorded under D3). Put to the owner: the system browser
  instead of iOS's sign-in sheet (no Swift plugin), and a 2FA account with its TOTP secret in the review notes
  instead of the token link.
- 2026-12-07 — Main moved on (72 commits). #399 built the desktop's sign-in as a loopback redirect to `127.0.0.1` with
  PKCE and `POST /api/auth/desktop/token` (open CORS, loopback `redirectUri` only), kept the Device Flow for an
  organization's own app (#397, githq D50), and rejected a deep link back through githq.dev ("Open githq?",
  unreliable on Linux, another app can register `githq://`). Retired D4 to history; removed this design's
  supersession note from githq D23; dropped build step 1 (done). D7's shared list now names the PKCE exchange and
  D50's Device Flow. #337 moved the changelog into Settings · Updates (desktop only), so "what changed" is no longer
  a shared piece. `apple-app-site-association` already exists on githq.dev for the desktop's links (#223). Put to the
  owner: the phone's sign-in mechanism given that the desktop is loopback.
- 2026-12-07 — Owner accepted the proposal: the phone signs in in iOS's sheet with an `https` return to githq.dev
  (no forwarding page, no `githq://`), PKCE exchange at `POST /api/auth/desktop/token` extended to the phone's
  address, iOS 17.4 minimum, an organization's own app via Device Flow (D8). D3 retired to history (its mechanism
  replaced). README: drawing step before building, the OAuth App callback as an owner action. Folded up to here.
- 2026-12-07 — Owner closed the design. Next: the drawings in `githq.pen`, then building (`/dev:deliver`).
- 2026-12-07 — Building (M4), the owner settled three things the design had not: the phone app forgets the Keychain's
  token on the first launch after an install, the marker written only once the delete succeeded (D9); the token
  sign-in tells GitHub's refusal from GitHub out of reach, drawn as IP8 and IP12 (D10); the organization's own app's
  page gets a phone variant, IP13–IP15 (D11).
- 2026-12-08 — Building (M6), the owner settled: a Stable build's number is `<count>.1`, since the same commit's
  Development build already took `<count>` (D5 rewritten, its prior form to history); a Stable release published
  while the previous version is with Apple waits for `ios-submit` to be re-run, over withdrawing the waiting version
  (D5); the demo account is `githq-review`, its data made by `appReviewDemo.ts` and its token under `GITHQ_ENV=review`
  (D12, refining D6); the iPhone app's sign-ins are counted as their own client, `mobile`, marked in the request's body
  because the phone's webview has the macOS app's origin (D13).

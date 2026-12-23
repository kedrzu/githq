# Releasing the desktop app

The desktop app (`packages/desktop`, decision [D23](../design/githq/DECISIONS.md#d23)) is released on demand by
the Release action. It works out the version from the PR titles, tags `main`, and CI builds every platform into a
draft GitHub release, which is then published. Apps on the Stable stream update from the release GitHub marks "latest". Every
push to `main` also builds the [Development stream](#the-development-stream).

An agent does all of it. Say "release" (`/release`, the `release` skill): that word covers everything up to and including
publishing, and the agent asks only about what really needs you. The steps below are what it follows, and what to follow
by hand.

## When to release

The web deploys on every push to `main`. The desktop app is released on demand, when a release is worth a restart
to its users.

## Releasing a version

1. See what the next release would be. On GitHub, Actions → Release → Run workflow (or from the terminal):

   ```sh
   gh workflow run release.yml -f mode=preview
   ```

   `preview` is the default. It releases nothing: the run's summary page shows the next version and its notes.
   With nothing user-visible since the last stable tag it says so.

2. Release it, from `main` (other branches are refused):

   ```sh
   gh workflow run release.yml -f mode=stable
   ```

   The version is worked out from the PR titles since the last stable tag, and the first one is 0.1.0. While 0.x
   a breaking change bumps minor, from 1.0 major; `feat` bumps minor, `fix` and `perf` patch. The scopes `web` and
   `cloud` (see the `git-workflow` skill) do not count. With nothing user-visible since the last stable tag,
   `stable` fails with a clear message and makes no tag. The version comes from the tag only: CI
   writes it into `tauri.conf.json` before building, and the committed `version` there is just for local builds. A
   tag pushed by hand builds nothing.

3. The run (`.github/workflows/release.yml`) has these jobs:

   - `prepare` works out the version and the notes, creates the tag at the commit the run started on, and a draft
     release `githq v0.2.0` with the generated notes;
   - `spa` builds the desktop SPA once on Ubuntu (`bun --cwd packages/app build:desktop`, with `GITHQ_ENV=prod`);
   - `bundle` builds on GitHub-hosted runners: macOS Apple Silicon and Intel (`.dmg`, `.app.tar.gz`), Windows x64
     (NSIS `-setup.exe` only), and Linux x64 (`.AppImage`, `.deb`). Each build signs its updater bundles
     (`.sig`) and uploads them;
   - `updater-manifest` runs after every build and composes the release's `latest.json` from what they uploaded;
   - `updater-json` fails the release if `latest.json` lacks a platform: an app on that platform would never
     update;
   - `ios` builds the iPhone app and uploads it to App Store Connect ([The iPhone app](#the-iphone-app-on-a-stable-release)).
     Nothing waits for it: its failure leaves the draft complete, though the run shows red.

   The release keeps the installers under the names Tauri gives them, with the version (`githq_0.3.0_aarch64.dmg`).
   The landing page and `/download` link to `githq.dev/download/<build>` instead, which the Worker redirects to that
   file of the latest release (`packages/worker/src/download.ts`), so the links never change.

4. Check the draft under [Releases](https://github.com/kedrzu/githq/releases):
   - the installers for every platform, each updater bundle with its `.sig`;
   - `latest.json` with the right `version` and the platforms `darwin-aarch64`, `darwin-x86_64`, `windows-x86_64`
     and `linux-x86_64`;
   - each platform's `signature` in `latest.json` equal to the `.sig` file of the bundle its `url` names.

5. Add the plain-language summary (the `release` skill). The list under it is generated from the PR titles. A forgotten
   summary leaves the list, which is still correct. Descriptions stay editable after publishing, and the app reads them
   when opened, so a correction reaches everyone.

6. **Publish** the draft, once the run is green. Published and not a prerelease, it becomes GitHub's "latest". Installed apps
   read `releases/latest/download/latest.json` at launch and every hour, so they pick it up within the hour. The download
   links on githq.dev follow within 5 minutes, the time the Worker caches which release is the latest. Publishing also
   submits the iPhone app to App Review (below).

### The iPhone app on a Stable release

Every Stable release goes to the App Store and is released by Apple as soon as it approves it (mobile
[D5](../design/mobile-app/DECISIONS.md#d5)). Nothing here is done by hand.

1. **On the release run:** the `ios` job (`.github/workflows/ios-build.yml`) builds the iPhone app at the tagged commit and
   uploads it to App Store Connect as version `0.7.0`, build `<commit count>.1`. The `.1`: when the release is a new
   minor, the Development build of the same commit is already there as `0.7.0 (<commit count>)`, and App Store Connect
   takes no build number twice for a version. If `ios` fails, re-run failed jobs once; if it fails again, stop and
   don't publish: a published release whose build never reached App Store Connect leaves the phone without that
   version, which D5 accepts only for an Apple rejection.
2. **On publish:** `.github/workflows/ios-submit.yml` runs for a published release with a `v*` tag that is not a
   prerelease (never for `development`). Its script, `packages/app/scripts/appStoreSubmit.ts`, waits up to an hour for
   App Store Connect to finish processing the build, makes the App Store version `0.7.0` (or renames the one not yet
   submitted: the `1.0` App Store Connect made with the app, or a rejected one), sets it to be released after approval,
   writes the release's notes as plain text into the `en-US` "What's New" (not on the app's first version, where Apple
   refuses it), attaches the build and submits it for review: through the review submission Apple sent back holding
   the rejected version, a stopped run's draft, or a new one. The run's summary says what it did.
3. **Apple reviews it**, usually within a day or two, and releases it to the App Store on approval. Phones update
   through the App Store.

When it goes wrong:

- **Apple rejects the version:** the phone skips it; there is no resubmission of the same version. Read Apple's reason
  in App Store Connect → Apps → githq → App Review, fix it, and the fix goes out with the next Stable release, which
  reuses the rejected version under its own number. Apple keeps a rejected version in the review submission it sent
  back (Unresolved Issues), moves it to no other submission and takes no new items into that one, so `ios-submit`
  marks the version's item resolved and sends that same submission again. A rejection about the listing rather than the app (a screenshot,
  the review notes) can be fixed in App Store Connect and resubmitted there by hand.
- **`ios-submit` says the version is still with Apple:** an earlier release is waiting for review, and App Store
  Connect takes no new version until it is released or rejected. Once it is, re-run the `ios-submit` run.
- **`ios-submit` finds no build after an hour:** the release run's `ios` job failed or is still uploading. Re-run its
  failed jobs, then the `ios-submit` run. A build App Store Connect marks invalid comes with an email to the account
  holder saying why; that fix is a code change and goes out with the next release.
- **Anything else** (a refused request): the run's error names the request and Apple's own explanation. A re-run is
  safe: a version already submitted is left alone, and a stopped run's half-made version and review submission are
  reused. A submission Apple sent back holding a version other than the one being released blocks the run: resubmit or
  remove that version in App Store Connect → App Review, then re-run.

To see where App Store Connect stands without changing anything (the key written to a temporary file, as in CI):

```sh
GITHQ_ENV=prod bun secrets run APPLE_API_KEY_P8 -- sh -c 'umask 077; d=$(mktemp -d); trap "rm -rf \"$d\"" EXIT
  printf %s "$APPLE_API_KEY_P8" | base64 --decode > "$d/key.p8"
  APPLE_API_KEY=H8K8649WSP APPLE_API_ISSUER=ac142eb6-e772-4d50-8064-803568e1635c APPLE_API_KEY_PATH="$d/key.p8" \
  bun packages/app/scripts/appStoreSubmit.ts status --version 0.7.0'
```

It prints the app, its latest builds with their processing state and each App Store version with its state.

### If a build fails

Use "Re-run failed jobs" on the run; it continues with the tag and the draft the first attempt made. "Re-run all jobs" is
refused, because it would work out a new version.

If `updater-json` fails because `latest.json` lacks a platform, re-running failed jobs only repeats the check. Re-run that
platform's build alone instead (`gh run rerun --job <job id>`), one platform at a time, each after the last has finished. The
build replaces its own files and adds itself to `latest.json`.

To start over, delete the draft release and the tag (`git push origin :refs/tags/v0.2.0`), then run the action again.

There is no way yet to force a version. When 1.0 is near, 1.0.0 needs a small PR that adds an input to the action.

## The Development stream

`.github/workflows/development.yml` runs after the Deploy action succeeds on `main`, unless only documentation changed since the published build. It builds
macOS and Linux, signed and notarized like a release, as a draft under the tag `development`, checks the draft's `latest.json`, then deletes
the published release and publishes the draft. The tag never moves; the description names the commit. Nothing here is done by hand.

The version is the last stable version with its minor raised plus the commit count: `0.3.0-dev.214` after `0.2.0`, `0.1.0-dev.N`
before any stable release. Apps on the stream read `releases/download/development/latest.json`. Windows has no Development builds.

The same run builds the iPhone app and uploads it to TestFlight (`ios-build.yml`, `docs/ios/README.md`): version
`0.3.0`, build `214` for `0.3.0-dev.214`. Publishing waits for it, so a cancelled iPhone build is never left behind a
published desktop one, but its failure doesn't hold publishing back.

A failed build leaves the last published one in place, and the next run builds everything since it. A newer build cancels an older one,
and the draft it left is removed by the next run. A run never publishes a commit older than the published build.

## Local development

- `bun run dev:desktop` — the app in a desktop window, against `nuxt dev` (http://localhost:8787, hot reload), with
  the Worker on 8788 behind it (both started by Nx). Sign-in uses the OAuth App "githq (dev)" (`GITHQ_ENV` defaults
  to `dev`) in the browser; trading its code needs `GITHUB_CLIENT_SECRET` (`secrets` skill). The updater is off in dev.
- `bun run build:desktop` — a local installer for this machine, under
  `packages/desktop/src-tauri/target/release/bundle/`. It signs in through the development Worker, so `bun run dev`
  has to run (`src-tauri/tauri.local.conf.json` lets the window reach http://localhost:8787). It needs no signing
  key: the signed updater bundles are switched on only in CI and in `bun run build:desktop:signed`.

Both need Rust (`rustup`) and, on Linux, Tauri's
[prerequisites](https://v2.tauri.app/start/prerequisites/#linux).

## One-time setup

### The native apps' callback URLs on both OAuth Apps

On GitHub → Settings → Developer settings → OAuth Apps, open **githq** and **githq (dev)** and add two callback URLs
beside the web's; without them GitHub refuses the `redirect_uri`. Both apps hold only the public client ID; the Worker
trades the code with the secret.

- `http://127.0.0.1/auth/callback`, for the desktop app. It signs in in the browser and has GitHub send it back to a
  port on `127.0.0.1` (any port).
- `https://githq.dev/auth/phone/callback`, for the iPhone app, the same on both Apps (`OAUTH_PHONE_CALLBACK_URL` in
  `packages/github/src/oauth.ts`). GitHub matches it exactly, with no wildcard. iOS's sign-in sheet catches the address
  itself and never loads it, so the development App needs it too.

### Updater key

The updater bundles are signed with a minisign key. Its public half is `plugins.updater.pubkey` in
`packages/desktop/src-tauri/tauri.conf.json`. The private key and its password live in the secret store (the `secrets`
skill), as `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (keys `GITHQ_PROD_…`), enabled only with
`GITHQ_ENV=prod`, so that `bun run dev` never holds them. The store is the only readable copy: GitHub secrets can't be read
back. If the key is lost, installed apps can never update again: they accept only updates signed by this key, so every
user would have to reinstall by hand from a build with a new key.

On any machine, once logged in with `bun secrets login`:

- `bun run build:desktop:signed` builds the app with signed updater bundles, as a release does, reading the key from the
  store.
- To set or replace the repository secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, which the
  Release action signs with:

  ```sh
  GITHQ_ENV=prod bun secrets run -- sh -c '
    printf %s "$TAURI_SIGNING_PRIVATE_KEY" | gh secret set TAURI_SIGNING_PRIVATE_KEY
    printf %s "$TAURI_SIGNING_PRIVATE_KEY_PASSWORD" | gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD'
  ```

### Apple signing and notarization (once the Developer ID exists)

Without these secrets the macOS app is ad-hoc signed (`bundle.macOS.signingIdentity: "-"`), and macOS calls it
from an unidentified developer. With them, the build signs and notarizes. Follow Tauri's
[macOS code signing](https://v2.tauri.app/distribute/sign/macos/) guide:

1. Join the Apple Developer Program. As the Account Holder, create a **Developer ID Application** certificate from a
   certificate signing request made in Keychain Access, and open the downloaded `.cer` to install it.

2. Export it from Keychain Access (My Certificates) as a `.p12` with a password.

3. Put everything in the secret store, under `GITHQ_ENV=prod`, the only place it can be read back from:

   ```sh
   base64 -i certificate.p12 | GITHQ_ENV=prod bun secrets set APPLE_CERTIFICATE --no-prompt
   GITHQ_ENV=prod bun secrets set APPLE_CERTIFICATE_PASSWORD --prompt="The .p12's export password"
   GITHQ_ENV=prod bun secrets set APPLE_SIGNING_IDENTITY --prompt="Developer ID Application: Name (TEAMID)"
   GITHQ_ENV=prod bun secrets set APPLE_ID --prompt="The Apple Account's email"
   GITHQ_ENV=prod bun secrets set APPLE_PASSWORD --prompt="An app-specific password from account.apple.com"
   GITHQ_ENV=prod bun secrets set APPLE_TEAM_ID --prompt="The team ID, developer.apple.com → Membership"
   ```

   `bun run build:desktop:signed` then signs and notarizes on any machine, with no certificate in its keychain.

4. Set the repository secrets from the store, which is what the workflows read:

   ```sh
   GITHQ_ENV=prod bun secrets run -- sh -c '
     printf %s "$APPLE_CERTIFICATE" | gh secret set APPLE_CERTIFICATE
     printf %s "$APPLE_CERTIFICATE_PASSWORD" | gh secret set APPLE_CERTIFICATE_PASSWORD
     printf %s "$APPLE_SIGNING_IDENTITY" | gh secret set APPLE_SIGNING_IDENTITY
     printf %s "$APPLE_ID" | gh secret set APPLE_ID
     printf %s "$APPLE_PASSWORD" | gh secret set APPLE_PASSWORD
     printf %s "$APPLE_TEAM_ID" | gh secret set APPLE_TEAM_ID'
   ```

The workflow exports each one only when it is set: an empty `APPLE_CERTIFICATE` would fail the bundle. Then
update the macOS line in the root README's download section and its Code signing policy.

### Universal Links on macOS (once, after the Developer ID)

With these a `https://githq.dev/...` link opened from Safari or from a native app (Mail, Messages, Notes) opens the app.
Chrome and Firefox keep it in a tab, where the browser's hand-off to `githq://` takes over
([decision](../decisions/desktop-deep-links-and-web-hand-off.md)). Without the secret, signed builds have no Universal
Links and everything else works. Only the workflows use it: `bun run build:desktop` and `build:desktop:signed` stay without.

1. On [developer.apple.com](https://developer.apple.com/account/resources/identifiers/list) → Identifiers, open the App
   ID `dev.githq.desktop` (register it if it is missing) and tick **Associated Domains**.

2. Under Profiles, create a **Developer ID** profile (Distribution → Developer ID) for that App ID and the Developer ID
   Application certificate the app is signed with, and download it. Two such certificates can look the same in the list
   (same name and expiry date): download them and pick the one whose serial matches the one in `APPLE_CERTIFICATE`
   (`openssl x509 -inform DER -in <file>.cer -noout -serial`). Before signing, the build checks the profile with
   `packages/desktop/scripts/check-provisioning-profile.sh` and fails if it names another certificate or another App ID,
   as macOS would kill that app at launch.

3. Put it in the secret store and in the repository secrets:

   ```sh
   base64 -i githq.provisionprofile | GITHQ_ENV=prod bun secrets set APPLE_PROVISIONING_PROFILE --no-prompt
   GITHQ_ENV=prod bun secrets run -- sh -c \
     'printf %s "$APPLE_PROVISIONING_PROFILE" | gh secret set APPLE_PROVISIONING_PROFILE'
   ```

4. Check it on the next Development build, installed in `/Applications`. Its log says `Universal Links: on`, then:

   ```sh
   codesign -d --entitlements - /Applications/githq.app   # lists applinks:githq.dev
   swcutil show --bundle dev.githq.desktop                # needs sudo; the domain's state
   ```

   Click a `https://githq.dev/<owner>/<repo>/issues/1` link in Notes: the app opens on that issue. Also try it with the
   app closed; delivery on a cold start has not been tried on a signed build yet. Apple's CDN can take a while to pick up
   a change to `/.well-known/apple-app-site-association`.

### The iPhone app's App Store Connect key

The iPhone app is signed and uploaded to App Store Connect with an App Store Connect API key
(`.github/workflows/ios-build.yml`), and a Stable release is submitted to App Review with it (`ios-submit.yml`). Without
it both skip with a notice and the desktop builds as before.

1. In [App Store Connect](https://appstoreconnect.apple.com) → Users and Access → Integrations → App Store Connect API
   → Team Keys, generate a key with **Admin** access: Xcode's automatic signing in CI creates the distribution
   certificate and profiles with it, which App Manager can't. Download the `.p8`; Apple offers it once.
2. Its Key ID and the Issuer ID (on the same page) are not secret: they are `APPLE_API_KEY` and `APPLE_API_ISSUER` at
   the top of `ios-build.yml` and of `ios-submit.yml`, and in the `status` command further down. A new key means
   changing the Key ID in all three.
3. Put the `.p8` in the secret store, base64, and copy it to the repository secrets:

   ```sh
   base64 -i AuthKey_H8K8649WSP.p8 | GITHQ_ENV=prod bun secrets set APPLE_API_KEY_P8 --no-prompt
   GITHQ_ENV=prod bun secrets run -- sh -c 'printf %s "$APPLE_API_KEY_P8" | gh secret set APPLE_API_KEY_P8'
   ```

   Then delete the downloaded file. The workflow writes the key to `~/private_keys` on the runner, readable by its user
   only, right before the steps that sign and upload, in a job that runs nothing from npm but the Tauri CLI; it never
   prints it and removes it after them.

The app record for `dev.githq.mobile` must exist in App Store Connect (Apps → +), and testers are added in TestFlight
(`docs/ios/README.md`).

### The iPhone app's App Store listing

Before the first Stable release can pass review, fill in once, in [App Store Connect](https://appstoreconnect.apple.com)
→ Apps → githq. The release only writes "What's New", the build and the release type; everything else is yours and
carries over from version to version.

- **App Information:** the name (`githq`), the subtitle, the category (Developer Tools), the content rights and the
  age rating questionnaire (no objectionable content: 4+).
- **The version page** (the `1.0` App Store Connect made, which the first release renames), `en-US`: the description,
  the keywords, the support URL (`https://githq.dev/docs`), the marketing URL (`https://githq.dev`), the screenshots
  (6.9" iPhone at least), the copyright.
- **Pricing and Availability:** free, the countries.
- **App Compliance → Digital Services Act:** the EU's trader status; an app whose developer never answered is not
  offered in the 27 EU countries. githq is free, has no ads, purchases or paid tier, so the answer is the second
  option, "I'm not a trader under the DSA or I don't plan to distribute in the EU": the app stays available in the EU
  and no contact details are shown. A trader's address, phone and email would be shown on the EU store page. Change it
  to trader if githq ever earns money.
- **App Compliance → Security Assessment** and **→ AI Generated or Synthetic Content:** both concern China mainland
  only (end-to-end encrypted messaging or AI-generated content needs an assessment there). githq has neither, so both
  are **No**; the app stays available in China. Unanswered, they block every submission
  (`STATE_ERROR.PPM.compliance.form…NEW_APP_SUBMISSION_BLOCK`).
- **App Privacy:** the privacy policy URL, `https://githq.dev/docs/how-it-works/privacy-and-permissions`, and the data
  collection answers, which follow that page: the token and the cache stay on the phone, and the app talks to GitHub.
  Sign-ins, token renewals and sign-outs are counted anonymously unless turned off, so declare **Usage Data → Product
  Interaction**: not linked to the user, not used for tracking, for Analytics. Then **Publish**: saved but unpublished
  answers block the submission (`STATE_ERROR.APP_DATA_USAGES_REQUIRED`).
- **App Review Information:** a contact, and the reviewer's sign-in (mobile [D6](../design/mobile-app/DECISIONS.md#d6)):
  GitHub's own sign-in page would stop a reviewer, so the notes tell them to tap "Sign in with a token" under the main
  sign-in and give the demo account's token, `APP_REVIEW_GITHUB_TOKEN` in the secret store under `GITHQ_ENV=review`
  (`GITHQ_ENV=review bun secrets run -- printenv APP_REVIEW_GITHUB_TOKEN` prints it). Copy it there by hand and
  replace it whenever it is rotated: a token that no longer works gets the version rejected.
  The account's repositories, issues, pull requests and project are made by `bun --cwd packages/app app-review-demo`
  (`packages/app/scripts/appReviewDemo.ts`), which creates only what is missing.

### Windows signing through SignPath Foundation (follow-up)

SignPath Foundation signs open-source projects for free, with a certificate issued to the foundation. Its
conditions are at [signpath.org/terms](https://signpath.org/terms.html), summarised in D23.

1. Keep githq AGPL-only: SignPath requires a license "without commercial dual-licensing" (D23). The CLA lets the
   maintainer offer other terms, so say in the application that this right is unused and no commercial license is
   offered.
2. Publish the first public (unsigned) release: SignPath signs only software already released in that form.
3. Make sure the root README's **Code signing policy** is current: the team roles, the privacy statement, and how
   to uninstall.
4. Apply at [signpath.org](https://signpath.org), with the answers in [SIGNPATH-APPLICATION.md](SIGNPATH-APPLICATION.md).
   MFA is required on GitHub and on SignPath.
5. Once accepted, a follow-up PR wires
   [`signpath/github-action-submit-signing-request`](https://github.com/signpath/github-action-submit-signing-request)
   into the Windows `bundle` job, and adds "Free code signing provided by SignPath.io, certificate by SignPath
   Foundation" to the Code signing policy. Every release then waits for a manual approval in SignPath.

The follow-up's design: Tauri's NSIS installer wraps the app's `.exe`, so signing happens twice. First the app
`.exe`, after compiling and before bundling. Then the `-setup.exe` installer, after bundling. The updater
signature (`.sig`) and `latest.json` must be computed over the **signed** installer, so the updater bundle is
signed after SignPath returns it, not by `tauri-action` as today. Product name and version metadata must match
across builds (SignPath's artifact configuration).

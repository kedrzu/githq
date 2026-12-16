# The iPhone app

The iPhone app is the desktop app's Tauri project (`packages/desktop/src-tauri`) built for iOS, around the app's
`mobile` build (`bun --cwd packages/app build:mobile` → `packages/app/.output-mobile/public`). Why: mobile D1, D2 and D7
(`docs/design/mobile-app/DECISIONS.md`).

## What differs from the desktop

- **Config:** `tauri.ios.conf.json` on top of `tauri.conf.json`: the identifier `dev.githq.mobile`, iOS 17.4 and up,
  Apple team `36227N57ZP`, the `mobile` web build.
- **Rust:** the commands both apps share (the token, the Device Flow, opening links, job logs, attachments) are in
  both; the updater, deep links, the loopback sign-in, single instance and the window's size and macOS tricks are the
  desktop's alone (`#[cfg(desktop)]` in `src/lib.rs`, the desktop-target dependencies in `Cargo.toml`).
  `capabilities/mobile.json` lets the phone's window call only the shared commands and the sign-in sheet.
- **The token:** in the iPhone's Keychain, a generic password under the service `dev.githq.mobile`, readable after the
  first unlock since a restart and never moved to another device (`KeychainStore` in `src/credentials.rs`; `keyring`
  has no iOS store). The account follows `GITHQ_ENV` as on the desktop. iOS keeps Keychain items across an uninstall,
  so the first launch after an install forgets the token: it finds no marker file in the app's data folder, which an
  uninstall removes (`forget_after_install` in `src/credentials.rs`).
- **Sign in with GitHub:** GitHub's consent page opens in iOS's sign-in sheet (`ASWebAuthenticationSession`, mobile D8)
  through a plugin of our own, `src-tauri/plugins/auth-session`: a Swift package (`ios/`) answering
  `plugin:auth-session|start`, built and linked for iOS only. GitHub returns to `https://githq.dev/auth/phone/callback`,
  which the sheet catches itself only because githq.dev is an associated domain of the app: the entitlement
  `webcredentials:githq.dev` (`githq_iOS.entitlements`, also in `project.yml`) and githq.dev's
  `apple-app-site-association` naming `36227N57ZP.dev.githq.mobile`. The page does the rest (`mobile/PhoneSignIn.ts`).
- **The web view and the keyboard:** a plugin of our own, `src-tauri/plugins/web-view-keyboard`, a Swift package
  (`ios/`) registered for iOS only, sets the web view up as it loads: the page itself never scrolls or bounces
  (`isScrollEnabled` and `bounces` off on the web view's scroll view, and its offset held at zero: WebKit pans the page to a focused field whatever `isScrollEnabled` says, so a field on the keyboard is kept there by the page itself, `usePhoneSheetOnKeyboard`), and the bar of ∧ ∨ ✓ over the keyboard is
  hidden. So every screen scrolls inside a container of its own, as `MobileSignIn`, `TokenSignIn`,
  `OrganizationAppScreen` and `AuthCallbackPage` do; a screen that relies on the page scrolling can't be scrolled on
  the iPhone. Hiding the bar relies on WebKit's private `WKContentView`: its class is swapped at run time for a
  subclass whose `inputAccessoryView` is `nil`. App Store review may object to that, and a WebKit update may rename the
  class, in which case the bar silently comes back.
- **The Xcode project:** `src-tauri/gen/apple`, written by `tauri ios init` and committed. Its `project.yml` is
  XcodeGen's source of `githq.xcodeproj`: after changing it, run `xcodegen generate` in that folder. iPhone only
  (`TARGETED_DEVICE_FAMILY` 1), portrait only.
- **Icons:** `Assets.xcassets/AppIcon.appiconset`, written by `bun --cwd packages/app icons` with the others
  (`docs/design/githq/app-icons.md`): square, opaque (the App Store refuses an alpha channel), each drawn for the size
  iOS shows it at.

## Setup, once

- Xcode, selected as the developer directory: `sudo xcode-select -s /Applications/Xcode.app`. `DEVELOPER_DIR` alone
  is not enough, as `tauri ios build` runs `xcodebuild` without it; without sudo, put
  `/Applications/Xcode.app/Contents/Developer/usr/bin` first on `PATH` as well.
- The iOS Simulator runtime of Xcode's own SDK version (`xcodebuild -downloadPlatform iOS`, about 8 GB):
  `tauri ios build` refuses a Simulator build without it, and `tauri ios dev` only opens Xcode.
- Rust's iOS targets: `rustup target add aarch64-apple-ios aarch64-apple-ios-sim`.
- XcodeGen, libimobiledevice and CocoaPods (`brew install xcodegen libimobiledevice cocoapods`): `tauri ios` checks
  for them even though the project has no pods.

## Run it in the Simulator

- `bun run dev:ios` — the app in a Simulator against `nuxt dev` (http://localhost:8787, hot reload), with the Worker on
  8788 behind it, as `bun run dev:desktop` does. Tauri asks which Simulator; name one to skip the question:
  `bun --cwd packages/desktop dev:ios "iPhone 17"`.
- `bun run build:ios` — a debug build of the bundled app for the Simulator, at
  `packages/desktop/src-tauri/gen/apple/build/arm64-sim/githq.app`. Install and start it on the booted Simulator:

  ```sh
  xcrun simctl install booted packages/desktop/src-tauri/gen/apple/build/arm64-sim/githq.app
  xcrun simctl launch booted dev.githq.mobile
  ```

  The page's log: `xcrun simctl spawn booted log show --last 2m --predicate 'process == "githq"'`; the page itself in
  Safari's Web Inspector (Develop → Simulator).

## Run it on an iPhone

Signing is Xcode's automatic signing with the team `36227N57ZP`; the developer account has to be signed in to Xcode
(Settings → Accounts) and the phone in Developer Mode.

- `bun --cwd packages/desktop tauri ios dev --host --config src-tauri/tauri.local.conf.json` with the phone on the same
  network: the dev server is served on the computer's address, which the phone loads.
- `bun --cwd packages/desktop tauri ios build --config src-tauri/tauri.local.conf.json`, or open the project in Xcode
  (`bun --cwd packages/desktop tauri ios open`) and run it on the phone from there.

## Builds to TestFlight

Every Development build of the desktop app also builds the iPhone app and uploads it to App Store Connect, where it
lands in TestFlight (mobile D5): `.github/workflows/development.yml` calls `.github/workflows/ios-build.yml` beside the
desktop's build. The desktop's Development build is published once the iPhone's has finished, whether or not it
succeeded, so a newer run that cancels the iPhone's build also finds the desktop unpublished and builds that commit again.

- **The version:** the desktop's split in two, as iOS takes only three numbers: `0.3.0-dev.214` is version `0.3.0`,
  build `214`, the commit count (`release.ts development-plan` outputs both). The workflow passes them to
  `tauri ios build` as a config merged over `tauri.ios.conf.json` (`version`, `bundle.iOS.bundleVersion`), which also
  empties `beforeBuildCommand`.
- **Two jobs, as for the desktop:** the `mobile` web build runs in a job without the signing key, and the macOS job that
  signs gets its files as an artifact and installs nothing from npm but the Tauri CLI. The key is written only right
  before `tauri ios build` and removed after the upload, whatever the outcome.
- **What the app knows of itself:** the workflow sets `GITHQ_APP_VERSION`, `GITHQ_APP_BUILD`, `GITHQ_APP_STREAM`
  (`development` or `stable`) and `GITHQ_COMMIT` for the `mobile` web build, which bakes them in
  (`__MOBILE_BUILD__`, `nuxt.config.ts`) for Settings · Updates. A local build, with none of them set, says
  `0.0.0 (local)` and reads its changelog from `main`.
- **Signing:** Xcode's automatic signing with the App Store Connect API key (`APPLE_API_KEY_P8`, the one-time setup in
  `docs/desktop/RELEASING.md`): Apple makes the distribution certificate and profile on the fly. Without the secret the
  workflow skips with a notice.
- **Export compliance:** `ITSAppUsesNonExemptEncryption` is `false` in `Info.plist` (and `project.yml`): its only
  encryption is standard TLS for HTTPS, which export rules exempt: the web view's through iOS, the Rust side's requests
  (reqwest: the device flow sign-in, job logs, attachments) through rustls. Nothing proprietary, so App Store Connect
  asks nothing per build.
- **Only from `main`:** the workflow has no manual run. App Store Connect takes only a build number above every
  earlier one of a version, so a build numbered from a branch's history could make it refuse `main`'s next one.

A build shows in TestFlight once App Store Connect has processed it, usually within half an hour.

### Getting the builds on your iPhone

Once, in [App Store Connect](https://appstoreconnect.apple.com) → Apps → githq → TestFlight:

1. Under Internal Testing, add a group (for example "Team") and add yourself; internal testers are members of the team
   in Users and Access, with any role. Turn on automatic distribution for the group, so every new build reaches it.
2. Accept the invitation email on the iPhone, which opens the TestFlight app (install it from the App Store), and
   install githq there.

TestFlight then offers each new build, and installs it by itself if automatic updates are on in its settings. Internal
testing needs no review by Apple.

## Releases to the App Store

Every Stable release of the desktop app is also an App Store release of the iPhone app, released by Apple once it
approves it (mobile D5): the Release action uploads the build (`release.yml` calls `ios-build.yml` with the `stable`
stream, build `<commit count>.1`), and publishing the release submits it to App Review (`ios-submit.yml`,
`packages/app/scripts/appStoreSubmit.ts`). A version Apple rejects is skipped; its fix ships with the next release.
What happens when, what to do when it fails and the one-time App Store listing: `docs/desktop/RELEASING.md`.

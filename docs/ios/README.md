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

# The desktop app signs in in the browser

The desktop app stops signing in with githq's own GitHub app through a device code: "Sign in with GitHub" opens
GitHub's consent screen in the system browser, GitHub sends the browser back to githq on this computer, and the window
comes to the front signed in. The device code stays for an organization's own app only (S6, S7). The browser tab
lands on a small githq.dev page saying the user can close it. Also on the organization-app page: the callback URL
shown as any address (`http://localhost`), githq's icon offered as the app's logo, and a larger hit area for Back.
Spec `.context/specs/2026-12-01-desktop-browser-sign-in.md`. Base: `7a6201da`.

## Round 1 · agent brief

Asked (brief `.context/desktop-browser-sign-in-brief.md`): S10–S12 for the browser sign-in, replacing S2 and S3; the
web page `githq.dev/auth/desktop` (G36–G38); the organization-app step 1 fixes and the Back link's hit area.

Changed: three desktop screens, three web screens, one new component, step 1 and the intro changed through their
components. Choices the brief left open, made here: the Sign in link is hidden in G36–G38's nav, so nothing there
signs this browser in; S7's caption no longer points at the deleted S2; Back's hit area is 8 px all round (the text is
16 px tall, so 6 px gave 28 px).

### Desktop · Sign in (`rV6qN`)

- [ ] Frame renamed `Desktop · Sign in with a device code` → `Desktop · Sign in`; title (`CYS8f`) and description
  (`V26N0F`) say the browser sign-in, the code only for an organization's app.
- [ ] S1 caption (`wk9Mg`): "asks GitHub for a code… S2" → "opens GitHub's consent screen… S10".
- [ ] New row `Row of screens · Signing in in the browser` (`hKQOF`):
  - `S10 · Finish signing in in your browser` (`IP7O7`, screen `Z0NuZ`): headline, lead, Open GitHub again (↵,
    `Button / lg · light`), Cancel (Esc), "Waiting for GitHub… · githq stops waiting after 10 minutes".
  - `S11 · … · cancelled on GitHub` (`w2gsbS`, screen `tY9Un`): S1 with the notice "You cancelled the sign-in on
    GitHub.", Sign in with GitHub, Why?.
  - `S12 · … · no answer in 10 minutes` (`jW5W4`, screen `DpGjB`): notice "The sign-in wasn't finished on GitHub
    within 10 minutes."; the caption gives the other failures' lines (offline, less access, anything else, the
    browser couldn't be opened).
- [ ] S2 (`SPRy8`) and S3 (`wUctD`) deleted, with S3's other reasons. S4 stays.
- [ ] S7 caption (`gXHqV`): "As S2 inside…" → "The code inside…".

### App · First sign-in (`Zk4sa`)

- [ ] New component `Sign in / Back from GitHub` (`ao0yH`) in `Row · Sign in page` (`ULBIz`): 440 px column, centred
  `Brand / Sygnet · large`, headline (`WEJB0`), one line (`mskPS`).
- [ ] New row `Row of screens · Back from GitHub, signing in on the desktop` (`oyxvo`), 1440 × 720, nav a
  `Landing / Toolbar` instance with Sign in hidden (`Y5X1m`):
  - `G36 · Back from GitHub · return to githq` (`nsCxF`, screen `Zkk8q`): "Return to githq", "GitHub sent you back.
    githq takes it from here: you can close this tab."
  - `G37 · … · cancelled` (`AoQcN`, screen `xPJmM`): "Sign-in cancelled", "You can close this tab and try again in
    githq."
  - `G38 · … · something went wrong` (`pSvRC`, screen `Y78fMK`): "Sign-in didn't finish", "Return to githq to try
    again. You can close this tab."

### Organization-app page

- [ ] Own app / Step 1 · open (`uJ8ax`), callback row (`F0cgVu`): value `https://githq.dev/auth/callback` →
  `http://localhost`; note → "GitHub's form requires one, but githq doesn't use it: any address works, this one
  included."
- [ ] Step 1's settings heading (`m0jhUB`): "Then, on the app's page, change two settings" → "Then, on the app's page".
- [ ] Own app / Setting row (`WCVtb`): new hidden link `Link` (`apSJ0`), a download icon and "Download icon".
- [ ] Step 1: new third setting `Setting logo` (`S3cGII`): "Optionally, upload a logo", "The app's page lets you
  upload one. With githq's icon there, people recognise the app on GitHub's consent screen.", Download icon.
- [ ] Own app / Intro (`gCkUr`), Back (`TGbjY`): new `Hit area` (`idUnP`), 8 px padding, radius 6, offset −8/−8, so
  32 px tall with the arrow and text in place; G20 (`CSaHy/B2X675/idUnP`) shows it hovered with `$bg-2`, its caption
  (`n3XzaF`) says so.

### Layout

- [ ] The platform row (`rV6qN`, `ohwJa`, `Ri8IR`, `jy6bO`) and the web and brand row (`JJOFX`, `ucqck`, `XCfAD`,
  `S5J7kt`, `nCTdq`, `PiKGF`, `jv9Tp`, `ykYxo`, `I5wWZ`) moved down 1188 px: App · First sign-in grew.

## Round 2 · merge with main

Forced by: main (#400's attachments design) also grew the flows and states row and moved the rows below by 860 px,
while round 1 moved them by 1188 px; the merge kept ours. Resolved by a `pen` run (brief
`.context/merge-layout-brief.md`) measuring the row bottoms.

- [ ] Platform row (`rV6qN`, `ohwJa`, `Ri8IR`, `jy6bO`): `y` 100631 → 101491 (bottom of `Zk4sa` 100291 + 1200).
- [ ] Web and brand row (`JJOFX`, `ucqck`, `XCfAD`, `jv9Tp`, `ykYxo`, `I5wWZ`, `S5J7kt`, `nCTdq`, `PiKGF`): `y`
  142926 → 144232 (bottom of `jy6bO` 143032 + 1200).

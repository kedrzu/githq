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

## Round 3 · agent brief

Asked (brief `.context/desktop-browser-sign-in-brief-3.md`): delete the superseded S1 and G1 instead of captioning
them, rebase S4, S11 and S12 on S5's `Sign in / Column`, and point every caption that cites S1 or G1 as a live screen
at S5 or G33.

Changed: two screens deleted, three screens rebuilt as column instances, the column gained two hidden parts, five
captions. Choices the brief left open, made here: the column had no place for a notice or the keychain line, so both
are hidden parts of the component, shown by override; S11 and S12 lose the "Why?" link for S5's permission explainer,
and S11's caption loses the sentence about it; MB133's caption says it was drawn before G33 rather than citing G33 for
a behaviour G33 changed; "Replaces G1's banner" (G33) and G1's quoted words (G32) stay as history, as "Replaces S2"
does in S10.

- [ ] Sign in / Column (`DjNAF`): new hidden `Notice` (`cXXrl`, text `egOci`) between the logo and the headline, S11's
  amber-icon notice; new hidden `Keychain notice` (`cLhNF`, text `T8xKX`) in Actions under Sign in with GitHub, S4's
  line. No other instance changes.
- [ ] `Slot · S1 · Before signing in` (`GsOTA`) deleted; S4 moves left in its row (`f85rR4`).
- [ ] S4 (`v2H2wH`): its own column (`yV6Lh`) → a `Sign in / Column` instance (`JdYTK`) with the keychain notice on;
  screen 900 → 1060 px tall.
- [ ] S11 (`tY9Un`): column (`Ydkoh`) → instance (`P1iEgL`), notice on, "You cancelled the sign-in on GitHub."; 900 →
  1060 px.
- [ ] S12 (`DpGjB`): column (`SGeQN`) → instance (`U9lnTI`), notice on, "The sign-in wasn't finished on GitHub within
  10 minutes."; 900 → 1060 px.
- [ ] `Slot · G1 · Back from GitHub · sign-in cancelled or failed` (`yYkmi`) deleted with its now empty row (`kXtO6`);
  the rows below it in App · First sign-in move up 1021 px, the frame shrinks 18979 → 17958 px. Top-level frames
  below stay where they are.
- [ ] S5 caption (`MV7ZB`): drops "Supersedes S1.".
- [ ] S10 caption (`InVd7`): "(S1, S5, S8, S9)" → "(S5, S8, S9)".
- [ ] S11 caption (`CndY9`): "S1 with the calm one-line notice" → "S5 with…"; "The explanation waits behind “Why?”."
  removed.
- [ ] G33 caption (`BV6D2`): "with the same one-line notice under the nav (Sign in / Notice banner, which G1 now uses
  too)" → "with a one-line notice under the nav (Sign in / Notice banner)".
- [ ] MB133 caption (`OjB1D`): "As on the computer (G1): no sign-in screen of githq's own, so a cancelled or failed
  sign-in on GitHub lands back…" → "Drawn before G33: on the computer, a cancelled or failed sign-in on GitHub now
  comes back to the Sign in page. Here it still lands back…".

## Round 4 · layout after round 3

Round 3 shortened App · First sign-in (`Zk4sa`) to 17958 px (bottom 99270) and left the rows below in place, so the
gap under the flows and states row grew to 2221 px. Brought back to 1200 px by a `pen` run (brief `.context/layout-gap-brief.md`); layout only.

- [ ] Platform row (`rV6qN`, `ohwJa`, `Ri8IR`, `jy6bO`): `y` 101491 → 100470 (bottom of `Zk4sa` 99270 + 1200).
- [ ] Web and brand row (`JJOFX`, `ucqck`, `XCfAD`, `jv9Tp`, `ykYxo`, `I5wWZ`, `S5J7kt`, `nCTdq`, `PiKGF`): `y`
  144232 → 143211 (bottom of `jy6bO` 142011 + 1200).

## Round 5 · agent brief

Asked (brief `.context/desktop-browser-sign-in-brief-5.md`): the phone's side of the web Sign in page (G32–G34) in
place of MB133, which still landed a cancelled sign-in on the landing page: MB275 Sign in, MB276 back from GitHub
cancelled or failed, MB277 one remembered app; MB133 deleted; captions that cite MB133 as live fixed.

Changed: three phone screens, drawn as `Question ·` because `Sign in / Column` (`DjNAF`) doesn't fit 350 px as it
is: its `Own app / Option` is a fixed 440 px, and at phone width its Button / md (32 px), the remembered row's 24 px
× and the two side-by-side Other ways buttons (183 + 166 px) fail the 40 px target or the width. Each screen draws what
the column would need as overrides on its instance; the captions propose a `Sign in / Column · phone` variant carrying
them, so G32–G35 and S5–S9 don't change. No component changed. Choices the brief left open, made here: no ↵ hints
on the phone; the notice banner's detail hidden (it doesn't fit one line) and its title carrying the reason; no forget
tooltip (no hover); the screens drawn whole (1012–1048 px) rather than cut at 844 px, since the page scrolls.

### App · Mobile (`jy6bO`), `Row · First sign-in` (`a6GGV`)

- [ ] `Slot · MB133 · Back on the landing page · sign-in cancelled` (`RNO9o`) deleted, with its screen (`JtINR`) and
  caption (`OjB1D`). The code is not reused.
- [ ] New `Slot · MB275 · Question · Sign in` (`ED8Ni`, amber; caption note `a3nNuk`, screen `ziQBW`): status strip,
  `Landing / Toolbar · phone`, body 32/20/56/20 with a `Sign in / Column` instance (`Vpjx4`) at fill width: wordmark
  hidden, "Where your data goes" → "In this browser…", ↵ key hidden; option fills the column (`xkuD5`), its actions
  row unindented and its button replaced by a full-width `Button / lg` (`n6mLo`).
- [ ] New `Slot · MB276 · Question · Sign in · back from GitHub, cancelled or failed` (`t4Xxu9`, amber; caption note
  `Hr3cS`, screen `aawaH`): MB275 with a `Sign in / Notice banner` (`dwXyU`) under the bar, detail hidden, title
  "Sign-in cancelled on GitHub."; column `nymag`, option button `EYDc1`.
- [ ] New `Slot · MB277 · Question · Sign in · one remembered app` (`b9heQo`, amber; caption note `t3IEPR`, screen
  `yrW8y`): column `p9sfg` as G34 (remembered apps and Other ways shown, Sign in with GitHub and the option hidden),
  Other ways stacked with both buttons full width, the row's ↵ hidden and its × replaced by a 44 px `Phone / Corner
  button` (`rS6K5`).
- [ ] Section `Setting up on a phone` (`RwOFW`): title (`lveII`) "MB133–MB172" → "MB134–MB172, MB275–MB277";
  description (`oSlcl`) starts "The Sign in page, the first sign-in after GitHub, …".

### Layout

- [ ] Web and brand row (`JJOFX`, `ucqck`, `XCfAD`, `jv9Tp`, `ykYxo`, `I5wWZ`, `S5J7kt`, `nCTdq`, `PiKGF`): `y`
  143211 → 143644 (bottom of `jy6bO` 142444 + 1200): the row grew 1013 → 1446 px.

## Round 6 · agent brief

Asked (brief `.context/desktop-browser-sign-in-brief-6.md`): the owner accepted round 5's proposal. A `Sign in / Column
· phone` variant carrying round 5's overrides, MB275–MB277 rebuilt on it, and their question settled.

Changed: one new component, three columns swapped for its instances, the three slots out of amber. The variant is an
instance of `Sign in / Column`, layout changes included (Other ways stacks through an override), so it needed no
component of its own. Choices the brief left open, made here: the variant also hides the wordmark and says "In this
browser", since every phone Sign in page is the web page under the phone bar; the second remembered app's × and ↵ get
the same treatment as the first's, so a G35-like phone screen needs no override; the component is a fixed 350 px (it
sits in a row, where it can't fill), which its instances keep, as 350 px is the phone body's width.

### App · First sign-in (`Zk4sa`)

- [ ] New component `Sign in / Column · phone` (`EW9Xm`) in `Row · Sign in page` (`ULBIz`), after `Sign in / Column`
  (`DjNAF`), an instance of it: width 440 → 350; wordmark (`AyqUn`) hidden; Sign in with GitHub's ↵ (`VCqyy`) hidden;
  both remembered apps' ↵ (`G7YQx/QVUzH`, `dYHLy/QVUzH`) hidden and their × (`Rwmil`) replaced by a 44 px `Phone /
  Corner button` (`Ta4Ol`, `e7Fju`, icon `x` 18 px); Other ways (`MfhU7`) vertical with both buttons (`x9Ihs`,
  `kMMQr`) full width; the option (`xkuD5`) fills the column, its actions row (`Vp4Im`) unindented with a full-width
  `Button / lg` (`KBxEH`, 40 px) in place of the Button / md; "Where your data goes" (`tnj3z`) → "In this browser, and
  nowhere else…". `ULBIz` and `Components · First sign-in` (`kXJQ5`) grow 2904 → 3302 px; the frame keeps its size.

### App · Mobile (`jy6bO`), `Row · First sign-in` (`a6GGV`)

- [ ] MB275: column `Vpjx4` (with `n6mLo`) → `Sign in / Column · phone` instance `Yw14P`, no overrides.
- [ ] MB276: column `nymag` (with `EYDc1`) → instance `A2VFKs`, no overrides; the banner (`dwXyU`) stays.
- [ ] MB277: column `p9sfg` (with `rS6K5`) → instance `HEFWY`, content only: remembered apps (`wuv2v`) and Other ways
  (`MfhU7`) shown, Sign in with GitHub (`XbGir`) and the option (`xkuD5`) hidden.
- [ ] Slots `ED8Ni`, `t4Xxu9`, `b9heQo`: `Question · ` dropped from their names, their screens' (`ziQBW`, `aawaH`,
  `yrW8y`) and their caption titles (`nz4UN`, `Np5ow`, `lxeyH`); amber fill, stroke and 24 px padding removed, as the
  other phone slots.
- [ ] Caption notes `a3nNuk`, `Hr3cS`, `t3IEPR`: the "Question:" paragraph removed; `a3nNuk` "then Sign in / Column
  without the wordmark" → "then Sign in / Column · phone, the column at the phone's width without the wordmark".

### Layout

- [ ] Web and brand row (`JJOFX`, `ucqck`, `XCfAD`, `jv9Tp`, `ykYxo`, `I5wWZ`, `S5J7kt`, `nCTdq`, `PiKGF`): `y`
  143644 → 143498 (bottom of `jy6bO` 142298 + 1200): the row shrank 1446 → 1300 px.

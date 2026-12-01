# Sign in through your organization's own OAuth App

githq signs in through its own GitHub OAuth App, which organizations with OAuth app access restrictions hide their
private data from until an owner approves it. GitHub lets an OAuth App owned by the organization itself reach that
organization's data, so githq gets a second, explicit way to sign in: an owner or app manager creates an OAuth App in
the organization once, and everyone signs in with its public client ID through GitHub's Device Flow. githq never gets
the app's client secret; revoking access is the organization's. It is presented openly, as the option for teams who
don't want to trust a third-party app. Base: `4ab608a4`.

## Round 1 · agent brief

Asked (brief `.context/own-oauth-app-brief.md`): a landing section about the option with variants for where it sits;
the own-app sign-in page on the web with every state; S1 on the desktop with the option, and the desktop's own-app
screen; G9 for a session through the organization's app.

Changed: new components for the own-app steps and the landing section; twelve web screens (G20–G31), three desktop
screens (S5–S7), one settings screen (T31) and an amber `Variants` frame with LP31–LP33 (removed in round 3). No existing screen changed;
S1 is superseded by S5. The platform and web rows moved down to make room for App · First sign-in.

Choices the brief left open, made here (no `Question ·` screen; correct them in the next round if wrong):

- The web page's address is drawn as `githq.dev/auth/organization-app` (G20's caption; corrected in round 2).
- Continue, Copy code and open GitHub, Open githq are `Button / lg · light`, not `primary`: `buttons.md` gives the main
  action of a sign-in page the light variant (S1–S4 do the same).
- On a failure the steps already done stay folded, and the notice sits on the step it concerns: the client ID on step
  2 (G23, G24), the code on step 3 (G25–G27, G29), the expiring-tokens setting on step 1, unfolded (G28), the revoked
  app above the steps (G30).
- G24 also names a pasted client secret's hint (caption only, not drawn).
- G31: signing in through another app needs signing out first, in Settings · Account.
- T31: fitloop, which approved githq's own app, shows its private data hidden again, since an approval is given to one
  app; acme-health, the app's owner, reads as reached through its own app.
- S5's window is 1000 px tall instead of S1's 900: the option block doesn't fit in 900 with S1's content.

### Components

- [x] Components · First sign-in (`kXJQ5`): new row `Row · Own app sign-in` (`WB3Aq`) with the components below.
- [x] Own app / Step head (`rH93S`), · done (`LTDez`), · later (`yDfYc`): new; a step's number (a check when done),
  title, summary or client ID (mono) and an action link (Change, Show the steps).
- [x] Own app / Field (`bQMgp`), · mono (`Wz6jD`), · mono, error (`k43Z2`): new text field with label, optional prefix,
  value and hint; the error variant has a red outline and hint.
- [x] Own app / Value row (`OZ765`): new; a value to paste into GitHub's form, mono, with a copy button.
- [x] Own app / Setting row (`WCVtb`): new; a setting to change on the app, with why.
- [x] Own app / Notice (`YEvdw`): new; an inline notice with title, what to do and an optional action link.
- [x] Own app / Step 1 · open (`uJ8ax`): new; the organization's login building the link to
  `github.com/organizations/<org>/settings/applications/new` with Open on GitHub and Copy link, "The app already
  exists? Enter its client ID", the three values (Application name `githq`, Homepage URL `https://githq.dev`,
  Authorization callback URL `https://githq.dev/auth/callback`) and the two settings (Enable Device Flow; opt out of
  expiring user tokens in Optional features); a hidden notice at its top.
- [x] Own app / Step 1 · done (`A7oo9`): new; step 1 folded, "Created once, by an owner · Show the steps".
- [x] Own app / Step 2 · open (`XHpYS`), · done (`E5wnXp`): new; the client ID field (mono) with its hint "An OAuth
  App's client ID, like Ov23li… Not the client secret: githq never asks for it.", a hidden notice and Continue;
  folded, the client ID and Change.
- [x] Own app / Step 3 · later (`rRIhi`), · open (`MdZ0S`): new; the code step, dim until reached; open, as desktop S2:
  the code large, Copy code and open GitHub, Cancel, waiting and expiry, a hidden notice.
- [x] Own app / Intro (`gCkUr`), Own app / Footnote (`vq3nl`): new; back link, headline and lead (web: "githq never
  has the app's client secret. Its sign-in service only passes the code and your token between GitHub and this
  browser, and keeps nothing."); the revoking note and How it works.
- [x] Own app / Column (`VRdEr`): new; the whole page column (intro, top notice, signed-in block, the three steps in
  both states, footnote), every state of G20–G31 and S6–S7 is an instance of it with visibility and text overrides.
- [x] Own app / Option (`hrsiS`): new; the block under Sign in with GitHub on the desktop's first screen, with
  Sign in with your organization's app.

### App · First sign-in and choosing what to track (`Zk4sa`)

- [x] New row `Row of screens · Own app sign-in` (`iiCNw`): `G20 · … · fresh` (`f9ZsHG`), `G22 · … · code shown,
      waiting for GitHub` (`m5U6c`). (`G21 · … · client ID from last time` was drawn here and deleted in round 3.)
- [x] New row `Row of screens · Own app sign-in, when it fails` (`WzXi8`): `G23 · … · GitHub doesn't accept the client
      ID` (`dpUMy`), `G24 · … · not an OAuth App's client ID` (`a5iVX`), `G25 · … · the code expired` (`X7uLsk`).
- [x] New row (`l1G2d`): `G26 · … · cancelled on GitHub` (`dhncT`), `G27 · … · offline` (`zhqh0`), `G28 · … · the app
      gives expiring tokens` (`irnlk`).
- [x] New row `Row of screens · Own app sign-in, afterwards` (`onLPF`): `G29 · … · less access than githq needs`
  (`q13G7Z`), `G30 · … · the app stopped working` (`Z9Zfe9`), `G31 · … · already signed in` (`I4PxF`).

### Desktop · Sign in with a device code (`rV6qN`)

- [x] New row `Row of screens · Your organization's app` (`nX5bS`).
- [x] New `S5 · Before signing in · with your organization's app` (`P66ET`): S1 with `Own app / Option` under Sign in
  with GitHub. S1 (`GsOTA`) changes to S5; S1 itself stays drawn as it was.
- [x] New `S6 · Sign in through your organization's app` (`KvL2r`): the own-app steps in the desktop window, without
  the landing page, Back to S5, the token into the system keychain.
- [x] New `S7 · Sign in through your organization's app · code shown` (`xHuuY`).

### App · Settings (`i3VkT`)

- [x] New `T31 · Settings · Account · through your organization's app` (`yXdpA`), next to G9 in row `iHgzs`: G9 with a
  Sign-in block (through your organization's OAuth App, the client ID, Review or revoke on GitHub, the
  `github.com/settings/connections/applications/<id>` link), the Who line "Through your organization's app",
  acme-health "Through its own app", fitloop hidden again, and Sign out saying the token stays valid on GitHub with
  a Revoke it on GitHub link.

### Canvas layout

- [x] The platform row (`rV6qN`, `ohwJa`, `Ri8IR`, `jy6bO`) and the web and brand row (`JJOFX`, `ucqck`, `XCfAD`,
  `jv9Tp`, `ykYxo`, `I5wWZ`, `S5J7kt`, `nCTdq`, `PiKGF`): moved down 1946 px, 94228 → 96174 and
  136523 → 138469, to keep 1200 px under App · First sign-in, which grew to 14522 px.

## Round 2 · agent brief

Asked (brief `.context/own-oauth-app-brief-2.md`): on the web, GitHub's Device Flow endpoints answer no CORS, so
githq's sign-in service (the Worker on githq.dev) passes the two Device Flow requests to GitHub and the token back to
the browser, keeping nothing and never having the secret; the copy said the token went "straight to this browser". The
page's address is `githq.dev/auth/organization-app`. Older OAuth Apps have a 20-hex client ID, so the hint can't say
"Ov23li and 14 more". Desktop (S5–S7) talks to GitHub directly and keeps "straight to this computer".

Changed: copy only; no layout, component structure or screen added. Round-1 entries above corrected in place where
they describe the same text.

- [x] Own app / Intro lead (`Z8UJZs`), so G20–G30's lead: "…githq never sees the app's client secret: your token goes
  from GitHub straight to this browser." → "…githq never has the app's client secret. Its sign-in service only
  passes the code and your token between GitHub and this browser, and keeps nothing."
- [x] S6 (`JP1zv`), S7 (`L8GRTw`) lead overrides: "githq never sees the app's client secret: your token goes…" →
  "githq never has the app's client secret, and your token goes from GitHub straight to this computer, into the
  system keychain." (wording aligned with the web; the claim stays).
- [x] Own app / Step 2 · open (`XHpYS`) field hint (`s059F/OZkbS`), so G20, G22, S6, S7: "An OAuth App's client ID:
  Ov23li and 14 more letters and digits. Not the client secret: githq never asks for it." → "An OAuth App's client
  ID, like Ov23li… Not the client secret: githq never asks for it."
- [x] G24 (`a5iVX`) error hint (`YUtlD/DR0Mo/qFLgW/OZkbS`): "…whose client ID starts with Ov23li: create one in step
  1." → "…whose client ID looks like Ov23li… Create one in step 1." (no longer claims every OAuth App's ID starts
  with Ov23li).
- [x] G20 caption (`n3XzaF`): address `githq.dev/sign-in/organization` → `githq.dev/auth/organization-app`; adds that
  the sign-in service passes the two Device Flow requests and the token because GitHub answers browsers no CORS,
  and keeps nothing.
- [x] G24 caption (`Jnaxo`): "anything else that isn't an OAuth App's" → adds "(Ov23li… now, 20 hexadecimal characters
  for older apps)".

## Round 3 · agent brief

Asked (brief `.context/own-oauth-app-brief-3.md`, the owner's review of rounds 1–2): no new landing section, only one
item in an existing list lower on the page; a Sign in page on the web, the same as desktop S5, that every Sign in on
the landing page leads to, and that a cancelled or failed sign-in comes back to; a returning user's Sign in page with
the organization apps the device remembers, on the web and the desktop; a note that GitHub requires the callback URL
and githq doesn't use it.

Changed: the landing variants (LP31–LP33) and their components are gone, and the landing page is as before round 1.
The one landing item is drawn as a `Question ·` (LP34, LP35): the Details bento has no free slot, so it fits only by
making Row 3 three cards across. Four web screens (G32–G35), two desktop screens (S8, S9), a reusable Sign in column
that S5 now uses too, and G21 deleted: a remembered app's row makes it unnecessary. Round 1 and 2 entries this
reverses are removed or corrected above.

Choices the brief left open, made here (correct them in the next round if wrong):

- The Sign in page's address is drawn as `githq.dev/sign-in` (G32's caption).
- With an app remembered, its row is the page's main action (light, ↵) and Sign in with GitHub becomes a secondary
  button beside Use another app; the "Prefer not to approve a third-party app?" block is hidden, since Use another app
  covers it. With two apps, the most recently used one is the light row and the other a secondary row.
- An app whose client ID was typed straight into step 2 has no organization login, so its row shows the client ID
  alone (G35, S9).
- Forgetting is the row's × with the tooltip "Forget this app · On this device only. The app stays on GitHub." With no
  app left, the page is G32 again.
- The phone's cancelled sign-in (`Setting up on a phone`, caption `OjB1D`, "As on the computer (G1)") is not changed:
  the brief covered the computer only.

### Landing

- [x] `Variants · Where the own-app option sits on the landing page` (`TJiU8`) with LP31–LP33: deleted. It was the
  last frame of the web and brand row, so no gap is left.
- [x] Components · Landing (`Uk4Lh`): row `Row · Your organization's app` (`YEpdN`) deleted with `Landing / Own app
      gain` (`FZjgg`), `Landing / Own app section` (`jD5Pr`), `· phone` (`KgS63`) and `Landing / Own app line`
  (`cwyVF`).
- [x] New top-level `Question · Your organization's app as one more item in the Details bento` (`tFRm7`), amber, at
  the end of the web and brand row:
  - `LP34 · Question · Your organization's app in the Details bento` (`pu1hl`): a copy of the Details bento (`yKsf3`)
    whose Row 3 takes a third card, "Your organization's own app" (icon building-2, "Sign in through an OAuth App your
    organization owns, for extra security: no third-party app to approve, and githq never has its secret."), and grows
    220 → 260 px like Row 2 so the bodies fit at a third of the width.
  - `LP35 · Question · … · on a phone` (`OU3Wo`): the phone bento (`fgrAC`) with the same card after "Stacks read as
    one".
- [x] Landing — githq.dev (`JJOFX`) and its mobile page (`ucqck`): unchanged; if LP34 is accepted, the card goes into
  `yKsf3` and `fgrAC`.

### Components

- [x] Own app / Value row (`OZ765`): the value moves into a new `Value column` (`k7OcE`) with a `Note` (`r0oj4`),
  hidden by default. Homepage URL (`hueNt`) and Authorization callback URL (`F0cgVu`) value overrides re-set after
  the move.
- [x] Own app / Step 1 · open, `Value Authorization callback URL` (`F0cgVu`): note shown, "GitHub's form requires it;
  githq doesn't use it, since signing in uses a code (Device Flow)." Reaches G20, G28, S6.
- [x] Components · First sign-in (`kXJQ5`): new row `Row · Sign in page` (`ULBIz`) with the components below.
- [x] Sign in / Remembered app (`lXTzc`): new; a light 54 px row: building-2 tile, the organization's login, the client
  ID (mono), ↵, and a × icon button that forgets the app.
- [x] Sign in / Remembered app · secondary (`O5NUpr`): new; an instance of it in the secondary look, without ↵.
- [x] Sign in / Notice banner (`Gj8XR`): new; G1's one-line banner (`ZYVNP`) made a component.
- [x] Sign in / Column (`DjNAF`): new; S5's column (`xQjfk`) made a component, plus `Remembered apps` (`wuv2v`:
  "Sign in with your organization's app", two remembered rows, the second hidden, and "GitHub shows the app's real
  name and logo on the screen where you enter the code.") and `Other ways` (`MfhU7`: Sign in with GitHub and Use
  another app, `Button / lg`), both hidden by default.

### App · First sign-in and choosing what to track (`Zk4sa`)

- [x] G1 (`yYkmi`): the banner is an instance of `Sign in / Notice banner` (`JmBt2`), same look; the caption starts
  "Superseded by G33: …". G33 replaces G1's landing banner.
- [x] New row `Row of screens · Sign in page` (`t90lH`): `G32 · Sign in` (`eoTeT`), the web Sign in page: the landing
  nav and `Sign in / Column` without the wordmark, "Where your data goes" reading "In this browser…";
  `G33 · Sign in · back from GitHub, cancelled or failed` (`JMfxz`), G32 with the notice banner under the nav.
- [x] New row `Row of screens · Sign in page, a returning user` (`VPP2h`): `G34 · Sign in · one remembered app`
  (`D62VN`), with the forget tooltip shown; `G35 · Sign in · two remembered apps` (`oiK0p`).
- [x] `G21 · Sign in through your organization's app · client ID from last time` (`fz9vb`): deleted; a remembered
  app's row goes straight to the code (G22). G22 moves left in its row.
- [x] G20 caption (`n3XzaF`): opened from the Sign in page (G32) and Use another app (G34, G35) instead of LP31 and G1;
  "Other ways to sign in" goes back to the Sign in page; a sign-in remembers the app.
- [x] G22 caption: adds that a remembered app's row opens this state directly.

### Desktop · Sign in with a device code (`rV6qN`)

- [x] S5 (`unJ75`): its column is an instance of `Sign in / Column` (`b8ONy`), same look.
- [x] New row `Row of screens · A returning user` (`VfnBh`): `S8 · Before signing in · one remembered app` (`UDx80`)
  and `S9 · Before signing in · two remembered apps` (`G3e9T`), S5 with the remembered apps as G34 and G35; the row
  opens S7.
- [x] S6 caption (`sbjUo`): Back returns to S5, or S8/S9 once an app is remembered; its web states no longer list G21.

### Canvas layout

- [x] The platform row (`rV6qN`, `ohwJa`, `Ri8IR`, `jy6bO`) and the web and brand row (`JJOFX`, `ucqck`, `XCfAD`,
  `jv9Tp`, `ykYxo`, `I5wWZ`, `S5J7kt`, `nCTdq`, `PiKGF`, `tFRm7`): moved down 3269 px, 96174 → 99443 and
  138469 → 141738, as App · First sign-in grew to 17772 px.

## Round 4 · implementation (the organization-app page)

Forced by: building G20–G31 and S6–S7 (`packages/app/auth/OrganizationAppScreen.vue`). The device sign-in ends an
attempt when GitHub can't be reached (`DeviceSignIn`, failure `offline`): the code is gone, nothing keeps retrying, so
G27's "the code still works, githq carries on by itself" can't be true. States the round left undrawn got copy from
the existing patterns (brief `.context/own-oauth-app-brief-impl-t7.md`).

- [x] G27 (`zhqh0`): drawn as G25 — step 3 without the code and the waiting line, the notice "githq can't reach
  GitHub." / "Check your connection, then get a new code." and Get a new code (↵); offline before a code: the notice on
  step 2, "…then continue again.", and Continue. Caption says so.
- [x] G24 caption (`Jnaxo`): adds the empty field's hint and the hint for anything else that isn't an OAuth App's
  client ID.
- [x] G31 caption (`RMP3e`): adds the session through githq's own app (headline, lead, an App row "githq's own" instead of the
  Client ID row).
- [x] G20 caption (`n3XzaF`): adds the organization field's error for a login that isn't a GitHub login, which hides
  the link box.
- [x] Own app / Setting row (`WCVtb`): built as part of step 1 (`OrganizationAppCreateStep.vue`), not a component of
  its own; the drawing is unchanged.

## Round 5 · implementation (signing out on a phone through an organization's app)

Forced by: building T31 (`packages/app/account/AccountView.vue`). The phone's sign-out sheet (MB157) says "Nothing
changes on GitHub", which is false for a session through an organization's own app: githq can't revoke its token
without the app's secret. The missing state is drawn from MB157 and T31's Sign out block (brief
`.context/own-oauth-app-brief-impl-t9.md`).

- [x] App · Mobile, row `H87JO`: new `MB273 · Settings · Signing out, through your organization's app` (slot `qfJ6T`,
  screen `etQWW`) after MB157, the rest of the row moved right. MB157 with the account behind it through the
  organization's app (acme-health "Through its own app", fitloop's hidden data not carried over); the sheet says the
  token stays valid on GitHub and links "Revoke it on GitHub ↗" to the app's page. MB157 unchanged.
- [x] MB273's sheet (`FMzI0` in that instance): the text node became a frame holding the text and the link, because
  `Phone / Sheet / Sign out` (`xH9iP`) has no place for a link; the component is unchanged. The link is 14 px, the
  sheet's text size, not T31's 12.5 px.

## Round 6 · implementation (the organization's-app card on the landing page)

Asked: the owner approved LP34 and LP35, the round 3 question whether Row 3 of the Details bento may take a third card.
Built in `packages/app/landing/LandingDetails.vue` (brief `.context/own-oauth-app-brief-impl-t10.md`).

- [x] Landing — githq.dev (`JJOFX`), Details bento (`yKsf3`), `Row 3` (`rCjly`): three cards across like Row 2, height
  220 → 260 px; new card `Your organization's own app` (`MGxpp`), LP34's card. The page grows by 40 px.
- [x] Landing — githq.dev (mobile) (`ucqck`), Details bento (`fgrAC`): new last card `Your organization's own app`
  (`RJyxD`), after "Stacks read as one", LP35's card.
- [x] `Question · Your organization's app as one more item in the Details bento` (`tFRm7`) with LP34 (`pu1hl`) and LP35
  (`OU3Wo`): deleted, the question settled. It was the last frame of the web and brand row, so nothing moved. The codes
  LP34 and LP35 are retired.

## Round 7 · implementation (the Sign in page's address)

Forced by: the Sign in page was built at `/login` (`packages/app/auth/SignInPage.vue`), the address the app already
had, not the `githq.dev/sign-in` that round 3 drew in G32's caption (brief `.context/own-oauth-app-brief-impl-t12.md`).
No other caption names the address.

- [x] G32 caption (`fQrFs`): "…opens this page, at githq.dev/sign-in, …" → "…at githq.dev/login, …".

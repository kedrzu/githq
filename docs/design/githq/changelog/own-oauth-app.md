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
screens (S5–S7), one settings screen (T31) and an amber `Variants` frame with LP31–LP33. No existing screen changed;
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

- [ ] Components · First sign-in (`kXJQ5`): new row `Row · Own app sign-in` (`WB3Aq`) with the components below.
- [ ] Own app / Step head (`rH93S`), · done (`LTDez`), · later (`yDfYc`): new; a step's number (a check when done),
      title, summary or client ID (mono) and an action link (Change, Show the steps).
- [ ] Own app / Field (`bQMgp`), · mono (`Wz6jD`), · mono, error (`k43Z2`): new text field with label, optional prefix,
      value and hint; the error variant has a red outline and hint.
- [ ] Own app / Value row (`OZ765`): new; a value to paste into GitHub's form, mono, with a copy button.
- [ ] Own app / Setting row (`WCVtb`): new; a setting to change on the app, with why.
- [ ] Own app / Notice (`YEvdw`): new; an inline notice with title, what to do and an optional action link.
- [ ] Own app / Step 1 · open (`uJ8ax`): new; the organization's login building the link to
      `github.com/organizations/<org>/settings/applications/new` with Open on GitHub and Copy link, "The app already
      exists? Enter its client ID", the three values (Application name `githq`, Homepage URL `https://githq.dev`,
      Authorization callback URL `https://githq.dev/auth/callback`) and the two settings (Enable Device Flow; opt out of
      expiring user tokens in Optional features); a hidden notice at its top.
- [ ] Own app / Step 1 · done (`A7oo9`): new; step 1 folded, "Created once, by an owner · Show the steps".
- [ ] Own app / Step 2 · open (`XHpYS`), · done (`E5wnXp`): new; the client ID field (mono) with its hint "An OAuth
      App's client ID, like Ov23li… Not the client secret: githq never asks for it.", a hidden notice and Continue;
      folded, the client ID and Change.
- [ ] Own app / Step 3 · later (`rRIhi`), · open (`MdZ0S`): new; the code step, dim until reached; open, as desktop S2:
      the code large, Copy code and open GitHub, Cancel, waiting and expiry, a hidden notice.
- [ ] Own app / Intro (`gCkUr`), Own app / Footnote (`vq3nl`): new; back link, headline and lead (web: "githq never
      has the app's client secret. Its sign-in service only passes the code and your token between GitHub and this
      browser, and keeps nothing."); the revoking note and How it works.
- [ ] Own app / Column (`VRdEr`): new; the whole page column (intro, top notice, signed-in block, the three steps in
      both states, footnote), every state of G20–G31 and S6–S7 is an instance of it with visibility and text overrides.
- [ ] Own app / Option (`hrsiS`): new; the block under Sign in with GitHub on the desktop's first screen, with
      Sign in with your organization's app.
- [ ] Components · Landing (`Uk4Lh`): new row `Row · Your organization's app` (`YEpdN`) with the components below.
- [ ] Landing / Own app gain (`FZjgg`): new; icon, title and one line.
- [ ] Landing / Own app section (`jD5Pr`), · phone (`KgS63`): new section: eyebrow, "Prefer not to approve a
      third-party app?", the body, Sign in with your organization's app (a `Landing / Sign in with GitHub` instance),
      How it works, and four gains (the app is yours; no approval request; githq never sees its secret, its body "The
      client secret stays with your organization. githq's sign-in service keeps nothing."; browser and desktop app).
- [ ] Landing / Own app line (`cwyVF`): new; one line under the hero's actions for Variant B.

### App · First sign-in and choosing what to track (`Zk4sa`)

- [ ] New row `Row of screens · Own app sign-in` (`iiCNw`): `G20 · … · fresh` (`f9ZsHG`), `G21 · … · client ID from
      last time` (`fz9vb`), `G22 · … · code shown, waiting for GitHub` (`m5U6c`).
- [ ] New row `Row of screens · Own app sign-in, when it fails` (`WzXi8`): `G23 · … · GitHub doesn't accept the client
      ID` (`dpUMy`), `G24 · … · not an OAuth App's client ID` (`a5iVX`), `G25 · … · the code expired` (`X7uLsk`).
- [ ] New row (`l1G2d`): `G26 · … · cancelled on GitHub` (`dhncT`), `G27 · … · offline` (`zhqh0`), `G28 · … · the app
      gives expiring tokens` (`irnlk`).
- [ ] New row `Row of screens · Own app sign-in, afterwards` (`onLPF`): `G29 · … · less access than githq needs`
      (`q13G7Z`), `G30 · … · the app stopped working` (`Z9Zfe9`), `G31 · … · already signed in` (`I4PxF`).

### Desktop · Sign in with a device code (`rV6qN`)

- [ ] New row `Row of screens · Your organization's app` (`nX5bS`).
- [ ] New `S5 · Before signing in · with your organization's app` (`P66ET`): S1 with `Own app / Option` under Sign in
      with GitHub. S1 (`GsOTA`) changes to S5; S1 itself stays drawn as it was.
- [ ] New `S6 · Sign in through your organization's app` (`KvL2r`): the own-app steps in the desktop window, without
      the landing page, Back to S5, the token into the system keychain.
- [ ] New `S7 · Sign in through your organization's app · code shown` (`xHuuY`).

### App · Settings (`i3VkT`)

- [ ] New `T31 · Settings · Account · through your organization's app` (`yXdpA`), next to G9 in row `iHgzs`: G9 with a
      Sign-in block (through your organization's OAuth App, the client ID, Review or revoke on GitHub, the
      `github.com/settings/connections/applications/<id>` link), the Who line "Through your organization's app",
      acme-health "Through its own app", fitloop hidden again, and Sign out saying the token stays valid on GitHub with
      a Revoke it on GitHub link.

### Landing

- [ ] New top-level `Variants · Where the own-app option sits on the landing page` (`TJiU8`), amber, at the end of the
      web and brand row:
  - `LP31 · Variant A · Its own section, before Open source` (`OnZZ1`), recommended: the section between the Details
    bento and Open source (Open source and Final CTA copied in for context).
  - `LP32 · Variant B · A line under the hero's sign-in, plus the section` (`pWx7U`): the hero with `Landing / Own app
    line` under the actions; the section as in LP31.
  - `LP33 · Variant A · On a phone` (`zjxL1`): the phone section before the mobile Open source.
- [ ] Landing — githq.dev (`JJOFX`) and its mobile page (`ucqck`): unchanged until a variant is picked; then the
      section goes in.

### Canvas layout

- [ ] The platform row (`rV6qN`, `ohwJa`, `Ri8IR`, `jy6bO`) and the web and brand row (`JJOFX`, `ucqck`, `XCfAD`,
      `jv9Tp`, `ykYxo`, `I5wWZ`, `S5J7kt`, `nCTdq`, `PiKGF`, `TJiU8`): moved down 1946 px, 94228 → 96174 and
      136523 → 138469, to keep 1200 px under App · First sign-in, which grew to 14522 px.

## Round 2 · agent brief

Asked (brief `.context/own-oauth-app-brief-2.md`): on the web, GitHub's Device Flow endpoints answer no CORS, so
githq's sign-in service (the Worker on githq.dev) passes the two Device Flow requests to GitHub and the token back to
the browser, keeping nothing and never having the secret; the copy said the token went "straight to this browser". The
page's address is `githq.dev/auth/organization-app`. Older OAuth Apps have a 20-hex client ID, so the hint can't say
"Ov23li and 14 more". Desktop (S5–S7) talks to GitHub directly and keeps "straight to this computer".

Changed: copy only; no layout, component structure or screen added. Round-1 entries above corrected in place where
they describe the same text.

- [ ] Own app / Intro lead (`Z8UJZs`), so G20–G30's lead: "…githq never sees the app's client secret: your token goes
      from GitHub straight to this browser." → "…githq never has the app's client secret. Its sign-in service only
      passes the code and your token between GitHub and this browser, and keeps nothing."
- [ ] S6 (`JP1zv`), S7 (`L8GRTw`) lead overrides: "githq never sees the app's client secret: your token goes…" →
      "githq never has the app's client secret, and your token goes from GitHub straight to this computer, into the
      system keychain." (wording aligned with the web; the claim stays).
- [ ] Landing / Own app section (`jD5Pr`) gain `m1DLuT` and · phone (`KgS63`) gain `d7xO9`, "githq never sees its
      secret": "Your token goes from GitHub straight to your browser, and nowhere else." → "The client secret stays
      with your organization. githq's sign-in service keeps nothing." Reaches LP31–LP33.
- [ ] Own app / Step 2 · open (`XHpYS`) field hint (`s059F/OZkbS`), so G20, G22, S6, S7: "An OAuth App's client ID:
      Ov23li and 14 more letters and digits. Not the client secret: githq never asks for it." → "An OAuth App's client
      ID, like Ov23li… Not the client secret: githq never asks for it."
- [ ] G24 (`a5iVX`) error hint (`YUtlD/DR0Mo/qFLgW/OZkbS`): "…whose client ID starts with Ov23li: create one in step
      1." → "…whose client ID looks like Ov23li… Create one in step 1." (no longer claims every OAuth App's ID starts
      with Ov23li).
- [ ] G20 caption (`n3XzaF`): address `githq.dev/sign-in/organization` → `githq.dev/auth/organization-app`; adds that
      the sign-in service passes the two Device Flow requests and the token because GitHub answers browsers no CORS,
      and keeps nothing.
- [ ] G24 caption (`Jnaxo`): "anything else that isn't an OAuth App's" → adds "(Ov23li… now, 20 hexadecimal characters
      for older apps)".

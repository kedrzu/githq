# Markdown editor attachments

The Markdown editor (`Activity / Editor`, used for a new comment, a comment or description edited in place and a code
review comment) attaches images and videos as on github.com: paste into the text, drop on the editor, or click the
footer's "Paste, drop, or click to add files". Each file uploads at once into a placeholder at the caret that becomes
its Markdown. The editor's head grows to the footer's 48 px, with 13 px tabs and 32 × 32 tools. Base: `425ba978`.

## Round 1 · agent brief

Asked: the attach control in the footer, the taller head, screens F39–F44 for the attach states and MB274 for the
phone. Changed: the editor and its tool components; new attach components; every narrow editor that the larger tools or
the new control no longer fitted folds its tools into ⋯ or its attach control to the paperclip; six new screens and
one phone screen.

Choices the brief didn't settle:

- The attach label is `$fg-dim`, not `$fg-3`: `$fg-3` on `$bg-2` is 3.3:1, under AA for text. The paperclip stays
  `$fg-3`. Disabled is the rest state at 45 % opacity, as the other disabled buttons, because `$fg-dim` is lighter than
  `$fg-3`.
- While uploads run, Close with comment waits too (it sends the same text).
- The drop hint sits centred under the text, not over it.
- F44 is drawn at 490 px (the reply editor about 440 px): at 420 the reply's three buttons and the paperclip don't fit.
- Where even the paperclip has no room (a 312 px card, some review editors with three long buttons), the footer drops it;
  attaching still works by paste and drop.

### Components

- [x] Activity / Editor (`OXAXr`) Head (`P4PPsX`): height 38 → 48, padding `[6,10,0,8]` → `[0,8,0,8]`.
- [x] Activity / Editor (`OXAXr`) tabs Write (`i9EnYj`), Preview (`IvDOQ`): height fill → 40, padding `[0,14]` →
  `[0,16]`; labels (`r2Swy`, `owmXV`) 12 → 13 px, line height 18 px.
- [x] Activity / Editor (`OXAXr`) Format (`ro5XW`): gap 10 → 2; the eleven 14 px lucide icons → `Activity / Editor
  tool` instances (`DMeAF`, `BKSGf`, `r18NG`, `RNji3`, `n6nPC`, `wq1KQ`, `dNn9u`, `gklcN`, `SXNGo`, `STBYn`, `hQidQ`);
  rules (`jrMGq`, `IaBDm`) 14 → 16 px; new hidden More tools (`PQ9EA`, `pcGit`) at the end, shown by narrow instances
  that hide the second half.
- [x] Activity / Editor (`OXAXr`) Footer (`Y9bgGG`): padding left 12 → 6 (the paperclip lines up with the text); new
  Attach (`I0db6y`, `Activity / Attach`) first, hidden Attach · icon (`B5QUI`), hidden Attach errors (`RrCuh`) with
  Error (`p8JE0`) and hidden Error 2 (`O22wIb`).
- [x] Activity / Editor (`OXAXr`) Text area (`Yv5Fn`): new hidden Drop hint (`aElmk`): paperclip and "Drop to attach"
  in `$accent`, centred, 16 px above.
- [x] Components · Activity (`X7uA3I`): new row Attaching (`yervD`) with new components Activity / Editor tool
  (`J4IeZU`, `Icon button / md`, icon `$fg-3`), Activity / Attach (`X29BP0`, `Button / md · ghost`, padding `[7,6]`,
  paperclip `$fg-3`, label `$fg-dim`), Activity / Attach · hover (`hAXzh`, fill `$bg-3`, label `$fg`, icon `$fg-2`),
  Activity / Attach · uploading (`E06Iu4`, `loader-circle`, "Uploading 2 files…"), Activity / Attach · disabled
  (`JKWhn`, opacity 0.45), Activity / Attach · icon (`RVeFa`, `Icon button / md`, paperclip), Activity / Attach error
  (`f7dTK4`, red `circle-alert` 16 px and 13 px `$red` text).
- [x] Activity / Editor · more tools (`pcGit`): 22 × 22 → 32 × 32, corner radius 5 → 7, icon 14 → 16 px (`KYOL3`
  follows).
- [x] Activity / Editor tools · review, folded (`niV8c`): height 24 → 32, gap 10 → 2, icons → `Activity / Editor tool`
  instances (`N3GOSV`, `YtUjk`, `CRo55`, `bTVju`, `bBUKw`, `r5uLmv`), rules 16 px; Rule 3 (`wDeAw`) hidden (it doubled
  the rule before ⋯).
- [x] Activity / Editor tools · folded (`xvz0F`): hides Suggest a change by its new id (`N3GOSV`).
- [x] Activity / Editor · preview (`pAVb7`), Activity / Composer (`sWprg`) and its states `G3hGNp`, `AljH1`, `G7spc`,
  `BWMUY`, `yL1Bq`: follow the editor, no overrides. Editor tools menu (`ujkXe`) and Composer · read-only (`fBQzF`):
  unchanged.
- [ ] Activity / Composer · preview: `d7Rk1Q` → re-created as `IDWOj` with the same content (the old node had lost its
  editor in the editing session); its instance in I4 `R8ZiO` → `nFPVd`.
- [x] Activity / Comment · editing, discard? (`BVHXx`): Attach hidden while the footer asks.
- [ ] Activity / Comment · narrow, editing (`DFWqj`): Attach and Attach · icon hidden (no room at 312 px); its folded
  tools (`UP6a5`) also hide heading, code and link. Activity / Comment · narrow, editing · phone (`w6BzvV`): the same,
  so the phone card is unchanged.
- [x] Review / New comment (`SAmev`), editor `Lu92c`: its own tool row (`lsh7O`) → `Activity / Editor tool` instances,
  gap 2, rules 16 px; its own footer (`y5QcQW`) padding left 6, new Attach · icon (`VQGWc`, shown), Attach (`ysfaP`,
  hidden), Attach errors (`X33HI`, hidden).
- [x] Review / New comment · asks to discard (`y4kGY9`) and · tools folded (`N9dDSZ`): Attach · icon hidden.
- [x] Review / Thread · replying (`Bc2hQ`) and the reply band's editor (`Vmijc` in `OMVhL`): tools → folded `niV8c`
  (the full set no longer fits at 546 px); `N6qt3`'s own override of the same is superseded.
- [x] Review / Comment · editing (`n2U14`), editor `AkmAG`: attach → icon.
- [x] Item view / PR panel (`pX8Wm`), composer `QI3ug`, and Item view / stacked (`jOPlc`), composer `J35os`: attach →
  icon, tools folded (second half hidden, More tools shown).
- [x] Phone / Menu / Editor tools · attach (`J5UxAe`): new, `cFbzw` with its spare Slot 8 shown as Attach files
  (paperclip) under Insert.

### Screens

- [x] App · Pull request (`XN8vf`): new Row of screens · Attachments (`b5Ok1`): `F39 · Attaching · the attach
  control` (`FgbzD`), `F40 · Attaching · a file dragged over` (`EuNfq`), `F41 · Attaching · uploading` (`F6x6L`),
  `F42 · Attaching · a file refused` (`qHL3G`), `F43 · Attaching · no write access` (`QIoEU`), `F44 · Attaching · a
  narrow editor` (`C4mh1`).
- [x] App · Mobile (`jy6bO`) Row · Writing (`Cy2sA`): new `MB274 · Attaching on a phone` (`xPMci`), a copy of MB237
  with the attach menu; its pane 131 → 76 px so the menu fits.
- [x] Narrow composers folded (attach → icon, tools → ⋯): PR panel instances `dkAgO`, `EFhBM`, `b6sPUF`, `J1a6U`,
  `WdIL6` (Format → `xvz0F`); issue composers `JwYfT`, `NAyAz`, `L3VHj` (Format → `xvz0F`); States `x9HJtl`; Merging
  `fyNyh`; Stacks `m0v5B`, `Yu2ky`, `dZB5P`, `yNXbB`, `qHeBr`, `DQ0Lh`, `n0jCP`, `LuCIC`, `qSUQ5`, `r5yzG`.
- [x] App · Code review (`CEDLB`) comment boxes `V7lTCY`, `b6KYNz`, `z7gxlc`, `rTcPm`, `IGdAp`, `HtInY`, `C49EK`,
  `KaXxH`, `elB07`: tools → folded `niV8c`; `z7gxlc`, `KaXxH`: Attach · icon hidden.
- [ ] App · Code review CR152 thread `U57Ff5` → re-created as `SwowX`, same content (a workaround for an editor bug
  with its replaced comment).
- [ ] App · Issue I2 item view `Uoboy` → re-created as `AXAI0` with the same overrides and its closed composer
  (`L2xjd`), which had been lost; folded like the panel composers.
- [ ] Thirty top-level frames below App · Pull request (from App · Command menu down to the docs) moved 860 px down to
  make room for the new row.

## Round 2 · owner feedback

Asked: "fix the contrast". The disabled attach control was the whole control at 45 % opacity, 2.14:1 on `$bg-2`.
Changed: it is drawn at full opacity with the paperclip and the label in `$fg-3` (3.26:1 on `$bg-2`), darker than the
enabled label (`$fg-dim`, 5.51:1), so it still reads as disabled. No other attach component used opacity, and there is
no icon-only disabled variant. Checked, unchanged: the enabled paperclip, the icon-only paperclip and the uploading
spinner are already `$fg-3` (3:1 for a graphic). F43 (slot `M5ZdEy`) follows from the component; F44 (slot `HfULs`) shows only the
enabled icon-only control.

- [x] Activity / Attach · disabled (`JKWhn`): opacity 0.45 → 1; paperclip (`JGIqs`) `$fg-3` (inherited) → `$fg-3`
  (explicit); label (`IJGA7`) `$fg-dim` → `$fg-3`.

## Round 3 · implementation

Built as drawn, but for what the drawing didn't show:

- A refusal longer than its room wraps under itself, the icon by its first line (F42 draws only one-line refusals).
- The same line twice shows once: files dropped or pasted without write access give one "no access" line, not one
  per file. That line is for a role known to be below write, nothing sent; a file GitHub itself refused for access
  (401, 403, 404) has a line of its own naming it: "shot.png: GitHub refused it, check you can write to acme/web and
  are still signed in".
- The Narrow story is 490 px wide, as F44, not the reply editor's 440 px.

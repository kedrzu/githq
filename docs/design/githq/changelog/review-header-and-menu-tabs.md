# Code review: the header, its stack, and tabs in the command menu

The review's header was one 48 px line in four type styles (back, state, `owner/name`, `#1202`, the title and a grey
"Review"), and the left column's stack head repeated the stack's name, which the title already carries under the
convention "Stack — Part". The header becomes structured and calm, the left column stops repeating the name, and the
command menu gets tabs under its input row, contextual to the screen: All · Files · Stack on a review in a stack, All ·
Stack on an opened pull request in a stack, none elsewhere. ⌘K opens All, ⌘P Files (what Go to file's nested level
was), ⌘J Stack; Tab and ⇧Tab cycle the tabs, the typed text kept. Base: `aa7d7c08`.

## Round 1 · agent brief

Asked (`.context/review-header-tabs-brief.md`): two amber variant questions (the review's header; the stack in the left
column) and the menu with tabs drawn plainly, on the healedcare/healed stack "[DEV-516] Remove patient-linkable
identifiers from production Sentry [Drata compliance]" (#699, #728–#732), based on CR47's layout. Changed: eleven new
components, one hidden hint in the menu's footer, a group of ten review screens (CR160–CR169), one stacks screen (SP94),
and the frames from the menus row down moved.

Where it departs from the brief, and why:

- Variant A's second line starts with the pull request's state icon (open, green), as the old header did: the brief's
  line 2 listed only the number and title, but the state is the one thing the header said that nothing else on the
  page says.
- Variant B puts the stack chip before `#699`, not between `#699` and the title, so the number stays with its title.
  Its stack name is cut by hand ("[DEV-516] Remove patient-linkable identifiers…"): on one line it cannot fit beside
  the title and the controls.
- The stepper reads `1 / 6` on the stack's screens (it read `2 / 4` in CR47's stack of four) and `3 / 12` outside a
  stack.
- The stack's states are a guess beyond the brief: #699 checks passing, #728 running, #729–#732 waiting for their
  base. #730 carries the amber draft dot, to show it in the rows and the menu.
- CR169: "tele" matches three pull requests, not two: #729 "telemetry_id column and insert helpers" matches too. The
  filtered rows keep the stack's order.
- All (CR166) gains a row "Go to a pull request of the stack ⌘J" after "Go to file ⌘P", its twin for the Stack tab.
  Go to file loses its chevron: picking it switches tabs, it no longer enters a level.
- The Files tab's placeholder is "Find a file…", and its footer note "42 files" (the backdrop's count; round 2 of
  `go-to-file.md` drops "· type to find one" under 100 files). Its Back hint is gone: there is no level to step out of.
- A stack row's title is cut to its first line (a clip box, as the stack strip's name); the draft dot sits at the end
  of the 300 px column's row.

Nodes:

- [ ] Components · Code review (`crvke`), Chrome parts › Bars (`RM6JQ`):
  - `Review / Header` (`r704w`), new: 58 px, two lines in `$font`. Line 1 (12, `$fg-2`): Repository, a chevron, and
    `Stack button` (`jlGsA`: layers and the stack's name; radius 5, padding 2 6). Line 2 (14, medium): State icon,
    Number in `$fg-dim`, Title in `$fg`, then the stack's place (round 2). Then a spacer and copies of
    `Review / Toolbar`'s stepper, divider, View options, Panels and Open on GitHub (that toolbar has no component for
    them).
  - `Review / Header · stack hovered` (`XcS6b`), instance: the stack button in `$bg-3`, its name in `$fg`. Not used
    on a screen yet.
  - `Review / Header · outside a stack` (`rh7Uj`), instance: chevron and stack button hidden, #702 "Show the clinic's
    opening hours on the booking page", stepper `3 / 12`.
- [ ] Components · Command menu (`B7AwZ`):
  - Parts · Tabs (`l4wmG`): the pill tabs `Command / Tab` (`h5xRa`), `Command / Tab · selected` (`dYwo0`) and
    `Command / Tabs` (`e5n06`). Deleted in round 3 with the frame; the menu's tabs are round 2's underlined ones.
  - Parts · Stack results (`Eodco`): new frame. Its one-line rows `Command / Result · pull request` (`zmKGq`) and
    `· selected` (`MKEMu`) were deleted in round 3 for two-line rows (see there).
- [ ] `Command / Footer` (`Tkzk6`): new hidden `Hint Switch tab` (`N6h4LE`: `Kbd` "Tab", "Switch tab") before
  `Hint Close`. Hidden, so nothing that uses the footer changes.
- [ ] App · Code review (`CEDLB`): new group "Header and stack tabs" (`aYhkJ`) at its end. Every screen is a copy of
  CR47 (`TOHX8`) with its toolbar and stack replaced; the diff, the file list and the conversation are CR47's.
  - Row `vCIHU` (round 2; was the amber frames `DvQM3` and `UTeri`):
    - CR160 (`AfiCV`, screen `pJE1o`): `Review / Header`, no stack section in the left column.
    - CR162 (`iqWfE`, screen `wz0oF`) outside a stack: `Review / Header · outside a stack`, no stack section.
    - CR165 (`AULW3`, screen `tOhYp`): no stack in the left column, the column starts with Files.
  - Row `hIoTg`, the menu over CR160 with no stack in the left column (scrim `#05060899`, 680 px card at 380, 96), chip `healed#699`, tabs under the
    input row:
    - CR166 (`MmE4j`, screen `Rua3b`) ⌘K, All: CR148's rows for #699, Go to file without its chevron, the new "Go to
      a pull request of the stack ⌘J" row; footer as ⌘K's plus Switch tab.
    - CR167 (`EJJeH`, screen `c0ucs`) ⌘P, Files: CR144's rows without the crumb, sync.md's check hidden (the cursor is
      in engine.ts); footer Move, Open, Switch tab, Close, "42 files".
    - CR168 (`ecYaO`, screen `B0Lpg`) ⌘J, Stack: the six pull requests, #699 checked, #728 selected, #730's dot;
      footer Move, Open, Switch tab, Close. The menu fits its rows.
  - Row `KvpW2`: CR169 (`qQE07`, screen `XM5up`) ⌘J with "tele": #728, #729, #730, matches in `$accent`.
- [ ] App · Stacked pull requests (`LIEPU`): new group "The stack in the command menu" (`NKBIO`) and row `k1ljL` with
  SP94 (`hyo2j`, screen `g2H9n`): SP35's full page of tasklet#41 with the menu on Stack, tabs All · Stack (Files
  hidden), #36 selected, #41 checked.
- [ ] Layout: `CEDLB` grew 4928 px; the 25 top-level frames from the menus row down moved down 4928 px.

Not done: CR29's key sheet (`GOlGu`) doesn't list ⌘J, and code review's D16 and D25 and githq's D36/D42 aren't amended:
both wait for the owner's picks. The new header leaves `Review / Toolbar` (`Tt0Pa`) and `Review / Stack` (`d1GzBA`)
as they were; once a variant is picked, the screens that use them move over.

## Round 2 · agent brief

Asked (`.context/review-header-tabs-brief-2.md`): the owner picked the two-line header; the place ("1 of 6") moves
from the stack on line 1 to after the pull request's title on line 2; the stack leaves the left column, its place
shown in the header instead (a new amber question: squares or text); round 1's left-column variants go; the menu's
tabs had too little contrast and didn't read as tabs (a new amber question with three ways to draw them). Changed: the
header component, one new header variant, six new tab components, nine new screens (CR170–CR178), the round-1
screens on the new header with no stack in the left column, and the frames from the menus row down moved again.

Where it departs from the brief, and why:

- The stepper's "1 / 6" is hidden on a stack's header: the place now follows the title in the same header, so it
  said the same thing twice. K and J stay. Outside a stack it still shows the position in the list (3 / 12).
- Variant A shows no "1/6" before the squares: each square carries its number and the open one has the full outline and
  the mark under it, so a count would repeat it.
- The squares' tints follow the stack bar: #699 green (checks passing, open), #728 amber (checks running), the rest
  grey (waiting for their base); #730 carries the amber draft dot (`Stack bar / Place · soft, draft`).
- Variant B's "1 of 6" takes line 1's style (`$font` 12, `$fg-dim`), so the header keeps two type styles.
- CR172's title is cut by hand with "…" where it leaves 24 px before the stepper; the canvas has no ellipsis.
- CR165 was deleted with its round-1 frame by mistake and redrawn from CR160 (identical once the stack left the left
  column): new ids `AULW3` / `tOhYp`.
- The tab question has a Variant C (underlined tabs on the separator). Variant A is recommended: its selected tab has a
  `$fg-3` outline at 3.3:1 against the card's `$bg-2`, a `$bg-3` fill and a `$fg` label (14.8:1), and the boxed tab
  holds its key chip as one unit, like the app's buttons. Variant B reuses the repository view's segmented group as
  asked, but its current segment differs from the card only by a `$bg-3` fill (1.1:1), round 1's weakness again. C
  reads most plainly as tabs (a 2 px `$accent` line, 5.5:1) but puts a second accent "selected" mark next to the
  selected row's accent outline.
- `Review / Stack row` and `Review / Stack row · current` were deleted with `Review / Stack · without its name`: they
  were its rows and nothing else used them.

Nodes:

- [ ] Components · Code review (`crvke`), Chrome parts › Bars (`RM6JQ`):
  - `Review / Header` (`r704w`): Line 1's stack button loses "1 of 6" and ⌘J (layers and the name remain). Line 2 gains
    `Stack place` (`H6yItd`: gap 10, 6 px left padding) after the title, holding `Squares` (`XK15P`, gap 6, six
    stack-bar places: `Stack bar / Place · soft, current` for #699, `· soft` amber for #728, grey for the rest,
    `· soft, draft` grey for #730) and `Kbd ⌘J` (`t93AW`); round 3 moved both into the `Review / Stack place`
    component. The stepper's `Position` (`ItzlF`) hidden.
  - `Review / Header · outside a stack` (`rh7Uj`): `Stack place` hidden, `Position` shown ("3 / 12").
  - `Review / Header · one line` (`ywNs8`): deleted.
- [ ] Components · Code review (`crvke`), Chrome parts › Left column parts (`c9jmMT`): `Review / Stack · without its
  name` (`DPNlB`), `Review / Stack strip · without its name` (`BZB0M`), `Review / Stack row` (`e5Bf7w`) and
  `Review / Stack row · current` (`W7jspv`) deleted.
- [ ] Components · Command menu (`B7AwZ`), a new parts frame (round 2 also drew outlined and segmented tabs; both
  were deleted with their frames in round 3):
  - Parts · Tabs, underlined (`a545A3`): `Command / Tab · underlined` (`ztLOA`: padding 10 2, gap 8, a 2 px bottom
    stroke transparent, label `$font` 12.5 `$fg-2`, a `Kbd / icon + key`), `Command / Tab · underlined, selected`
    (`LN4IB`, instance: stroke `$accent`, label `$fg` medium), `Command / Tabs · underlined` (`F7Iu6`: 680 px, padding
    0 14, gap 20, 1 px `$border` under it).
- [ ] App · Code review (`CEDLB`):
  - Variants · The review's header (`DvQM3`) deleted; CR161 (`cfw3E`) deleted; CR160 and CR162 moved to the new row
    `vCIHU` and renamed: "CR160 · Variant A · Two-line header (recommended)" → "CR160 · Two-line header", "CR162 ·
    Variant A · Outside a stack" → "CR162 · Outside a stack", captions rewritten.
  - Variants · The stack in the left column (`UTeri`) deleted with CR163 (`UhsFc`) and CR164 (`ovcsK`); CR165 ·
    Variant B · No stack in the left column redrawn in `vCIHU` as "CR165 · No stack in the left column" (`AULW3`,
    screen `tOhYp`).
  - CR160, CR166, CR167, CR168, CR169: the left column's stack (`DPNlB` instances) removed, the file list takes the
    column; their headers follow `Review / Header`.
  - Group note (`A79HjE`) rewritten for the settled header and the open questions.
  - The stack's place in the header, settled in round 3: CR170 (`DmyWZ`, screen `AtID9`), squares and ⌘J after the
    title, and CR172 (`b8H1c`, screen `j5WGC0`) at 1280 px with a long title (redrawn in round 3). Round 2 drew them
    with CR171 (Variant B, "1 of 6" after the title) in an amber variants frame; the frame and CR171 are deleted.
  - The tabs in the command menu, settled in round 3: CR177 (`EGWvV`, screen `lPtl8`, Stack) and CR178 (`u4zCM`,
    screen `j6NoS`, Files), copies of CR168 and CR167 with `Command / Tabs · underlined`. Round 2 drew them with
    outlined (CR173, CR174) and segmented tabs (CR175, CR176) in an amber variants frame; the frame and those four
    screens are deleted.
- [ ] Layout: `CEDLB` grew 3123 px more; the 25 top-level frames from the menus row down moved down 3123 px.

Not done: SP94 shows an opened pull request, not a review, so it has no review header and stays as it was. A tooltip on
a square is not drawn (the browser's own, as SP83).

## Round 3 · agent brief

Asked (`.context/review-header-tabs-brief-3.md`): the owner picked the squares for the stack's place and the underlined
tabs. Settle both questions; the squares collapse into one compact "1 of 6 ⌘J" button when they and the whole title
don't both fit, and only then is the title cut; the Stack tab's rows become two-line found items like
`Command / Item result`; the underline sits on the separator, bottom-aligned; a new amber question, icons in the tabs.
Changed: three new header components and one header variant, two new stack-row components, hidden slots in
`Command / Item result` and `Command / Tab · underlined`, one tabs variant, three new screens (CR179–CR181), the
stack-tab and tab screens redrawn, eleven components and nine screens deleted, the frames from the menus row down moved
up.

Where it departs from the brief, and why:

- In a Stack row the place starts line 2 ("2 of 6", `$font` 11.5 `$fg-2`, before the `$mono` reference), so the places
  line up in one column down the list and line 1 stays a found item's title line. The open one's check and your
  draft's amber dot follow the title on line 1, where a found item's facts about the title go; the age stays at its end.
- The Stack rows hide the avatar: one author per stack, six identical faces say nothing.
- The stack rows' kind-and-state icon is the open pull request's (green), as every found item; round 1's per-row icons
  (a check, a loader, an hourglass) became line 2's checks and standing: #699 "Checks passed" and "Waiting for
  review", #728 "Checks running", #729–#732 "Waiting for #728" … "#731" (their base).
- The underline fix: the tab row's 1 px `$border` bottom edge and the tab's 2 px bottom edge are both inner strokes, and
  each tab fills the row's height, so the selected tab's `$accent` bar covers the separator under it, bottom-aligned. The
  tab row is the separator: there is no second line.
- Icons: Variant A (with icons) is recommended. The `layers` icon ties the Stack tab to the header's stack button and its
  compact "1 of 6" button that open it, and the file icon to the file rows; a tab is recognised by shape when Tab cycles
  them. All takes `search`: `command` would repeat the ⌘ of the key chip right after it. Until the owner picks, every
  tabbed screen shows the icons.
- CR177 and CR178 now draw exactly what CR168 and CR167 draw; they stay as the tab look's reference screens, as the
  brief asked.
- CR179's stack name on line 1 is cut by hand too, where it would run into the controls (the canvas has no ellipsis).
- `Review / Stack place · compact, hovered` (`$bg-3` fill) is drawn as a component, used on no screen.

Nodes:

- [ ] Components · Code review (`crvke`), Chrome parts › Bars (`RM6JQ`):
  - `Review / Stack place` (`W8CeDn`), new: gap 10, `Squares` (`XK15P`) and `Kbd ⌘J` (`t93AW`) moved here from
    `Review / Header`. Round 4 made it a bordered segmented group and deleted `Squares`.
  - `Review / Stack place · compact` (`kAjoD`), new: a button, 24 px high, radius 6, 1 px `$border`, padding 0 4 0 8,
    gap 6: `layers` 13 `$fg-2`, "1 of 6" (`$font` 12 medium `$fg`), `Kbd / icon + key` ⌘J. Opens the menu on Stack.
    Deleted in round 6 (a window over the stack replaced it).
  - `Review / Stack place · compact, hovered` (`pXysH`), new instance: fill `$bg-3`. Deleted in round 6.
  - `Review / Header` (`r704w`): `Stack place` (`H6yItd`) renamed `Stack place slot`; its children are now instances of
    `Review / Stack place` (`MEQM7`) and `Review / Stack place · compact` (`HuzWs`, hidden; deleted in round 6). Round
    2's hidden `Place` text (`J394sN`) deleted.
  - `Review / Header · compact place` (`dSA09`), new instance of `r704w`: `MEQM7` hidden, `HuzWs` shown. Deleted in
    round 6.
  - `Review / Header · place as text` (`irZgp`): deleted (only CR171 used it).
- [ ] Components · Command menu (`B7AwZ`):
  - `Command / Item result` (`F0DiHJ`): new hidden slots, nothing that uses it changes: `Before` (`tn3lK`, `$font` 13.5
    `$fg`, the title's text before a match in the middle) first in Title, `Current` (`RvO1l`, `check` 13 `$fg-2`) and
    `Draft` (`mVDl5`, 7 px `$amber` dot) after Title on line 1, `Place` (`ny9m7`, `$font` 11.5 `$fg-2`) first on line 2.
  - Parts · Stack results (`Eodco`): `Command / Item result · stack` (`T236ad`), new instance of `F0DiHJ`: width fill,
    `Place` shown, the avatar hidden; `Command / Item result · stack, selected` (`XVmpN`), new instance: `$sel` fill,
    `#7B87F74D` stroke (E11's selected row). `Command / Result · pull request` (`zmKGq`) and `· selected` (`MKEMu`)
    deleted.
  - Parts · Tabs, outlined (`dBsJe`) with `yB8PM`, `Z3D3g`, `ad4rf`; Parts · Tabs, segmented (`X0Yoar`) with `NGobc`;
    round 1's Parts · Tabs (`l4wmG`) with `h5xRa`, `dYwo0`, `e5n06`: deleted, nothing uses them.
  - Parts · Tabs, underlined (`a545A3`) renamed `Parts · Tabs`.
  - `Command / Tab · underlined` (`ztLOA`): bottom stroke inner; new hidden `Icon` (`LGeHv`, lucide 14 `$fg-2`) before
    the label. `· selected` (`LN4IB`): the icon `$fg`.
  - `Command / Tabs · underlined` (`F7Iu6`): bottom stroke inner; its tabs' icons set (All `search`, Files `file`,
    Stack `layers`), still hidden.
  - `Command / Tabs · underlined, with icons` (`RSmeE`), new instance of `F7Iu6`: the three icons shown.
- [ ] App · Code review (`CEDLB`):
  - Variants · The stack's place in the header (`AmMOk`) deleted with CR171 (`HAV9I`). New row
    `Row of screens · The stack's place` (`Leq0U`) after `vCIHU` holds:
    - CR170 (`DmyWZ`, screen `AtID9`): "CR170 · Variant A · The stack's squares after the title (recommended)" →
      "CR170 · The stack's squares after the title", caption rewritten.
    - CR172 (`b8H1c`, screen `j5WGC0`): "CR172 · Variant A · A long title in a 1280 px window" → "CR172 · A long title
      in a 1280 px window · the place collapses"; the whole title "Flat log payloads, log lint rules and call-site
      rewrites across the API and the workers"; caption rewritten. (Its header became round 6's window form.)
    - CR179 (`jUOsF`, screen `PJFHi`), new, a copy of CR172 at 1024 px: "CR179 · A long title in a 1024 px window ·
      the title is cut"; the title cut "Flat log payloads, log lint rules and call-site rewr…", the stack name "[DEV-516]
      Remove patient-linkable identifiers from produc…". (Its header became round 6's window form.)
  - CR168 (`B0Lpg`), CR169 (`XM5up`), CR177 (`lPtl8`): the stack rows are `Command / Item result · stack` instances,
    #728 the selected one; CR169's matches "Tele"/"tele" in `$accent`, #730's through `Before`. CR168's caption
    rewritten.
  - CR166, CR167, CR168, CR169, CR177, CR178: `Command / Tabs` → `Command / Tabs · underlined, with icons`, the
    selected tab replaced by `Command / Tab · underlined, selected`.
  - Variants · Tabs in the command menu (`H37Jj1`) deleted with CR173–CR176 and their rows. New row
    `Row of screens · Underlined tabs` (`R68cHJ`) holds CR177 (`EGWvV`) and CR178 (`u4zCM`): "· Variant C ·" dropped
    from their names, captions rewritten.
  - Variants · Icons in the menu's tabs (`g8ns00`, amber), new, after `R68cHJ`, copies of CR177:
    - CR180 (`pIGXd`) Variant A, recommended: `Command / Tabs · underlined, with icons`.
    - CR181 (`cnOJp`) Variant B: `Command / Tabs · underlined`, no icons.
  - Group note (`A79HjE`) rewritten: the settled place and tabs, the collapse, the open icon question.
- [ ] App · Stacked pull requests (`LIEPU`), SP94 (`g2H9n`): the rows are `Command / Item result · stack` (#36 selected,
  #41 the check), the tabs `Command / Tabs · underlined, with icons` with Files hidden; caption rewritten.
- [ ] Layout: `CEDLB` shrank 1100 px; the 25 top-level frames from the menus row down moved up 1100 px.

## Round 4 · agent brief

Asked (`.context/review-header-tabs-brief-4.md`): the full stack place (the six squares and ⌘J) looked unlike the
compact "1 of 6 ⌘J" button. Redraw it as one bordered control like the compact one, drawn as a segmented tab group
after the repository view's `Tabs / group`, so going from full to compact reads as the same control shrinking. Changed:
`Review / Stack place` rebuilt, three new segment components, CR170 renamed, captions rewritten.

Where it departs from the brief, and why:

- The current segment is not the repository's `Tab / segment · current` but its own component: the same `$bg-3` fill
  and `$fg` label, plus a 10 × 2 px `$accent` bar at its bottom, the menu's selected tab. The
  fill alone is 1.1:1 against the background; the label is what carries it (`$fg` semibold, 14:1 against the other
  numbers' `$fg-2`, 6:1), the bar ties it to the Stack tab that ⌘J opens. An outline was tried first and dropped: the
  outlined, filled "1" read as a second key chip next to `⌘J`.
- The segments carry no state tint (the squares had #699 green, #728 amber, the rest grey): a tab group is plain, and
  the Stack tab's rows say each pull request's checks and standing.
- Each segment is a fixed 22 px wide so the targets stay even and "10" fits (13 px). The place measures 208 px for six
  pull requests and 304 px for ten; on CR170 (1384 px header) the ten-segment place would end at 773 px, 243 px before
  the stepper. No screen drawn for ten.

Nodes:

- [ ] Components · Code review (`crvke`), Chrome parts › Bars (`RM6JQ`):
  - `Review / Stack place` (`W8CeDn`): was `Squares` (`XK15P`, six `Stack bar / Place · soft…` instances, deleted)
    and `Kbd ⌘J` (`t93AW`) with gap 10 → one bordered control as `Review / Stack place · compact`: height 24, radius 6,
    1 px `$border`, padding 0 4 0 8, gap 6; `Icon` (`p2KP7`, lucide `layers` 13 `$fg-2`), `Segments` (`bt11Y`, gap 2:
    `Segment 1` current, `Segment 4` draft, the rest plain), `Kbd ⌘J`.
  - New row `Stack segments` (`OrnD1`) with three new components:
    - `Review / Stack segment` (`EcPxn`): 22 × 20, radius 4, centred `Number` (`eb6Uu`, `$font` 12 `$fg-2`), hidden
      absolute `Draft` (`s9uDaz`, 6 px `$amber` dot at 15, 2) and `Marker` (`T0Y00X`, 10 × 2 `$accent`, radius 1, at
      6, 17); `Marker` deleted in round 7.
    - `Review / Stack segment · current` (`pGU1s`), instance: fill `$bg-3`, `Number` `$fg` 600, `Marker` shown (round 7: no marker, a 1.5 px `$fg-2` border; round 8: no fill, a 1 px `$fg-2` border).
    - `Review / Stack segment · draft` (`eiUF7`), instance: `Draft` shown.
- [ ] App · Code review (`CEDLB`):
  - CR170 renamed "CR170 · The stack's squares after the title" → "CR170 · The stack's place after the title" (slot
    `DmyWZ`, screen `AtID9`, caption `w1j8s`); caption `C4pSio` rewritten for the segmented place.
  - Captions `eIn9l` (CR160), `iDaLF` (CR172), `l46ZY` (CR168) and the group note `A79HjE`: "squares" → the stack's
    place and its segments.

## Round 5 · agent brief

Asked (`.context/review-header-tabs-brief-5.md`): round 4's segmented place lost the squares' state colours, so a
failing or draft pull request of the stack no longer shows in the header. A new amber question: a state icon in each
segment, or the number in its state's colour, each on a full header and on the collapsed place at 1280 and 1024 px,
where the compact place gains a quiet summary when something fails. Changed: seven new segment components, two new
place components, a hidden `Attention` slot in the compact place with two new instances of it, six new screens
(CR182–CR187) in a new amber frame, one broken override repaired, the frames from the menus row down moved.

Where it departs from the brief, and why:

- The stack's mix is not the brief's: a merged pull request sits at the bottom of a stack (the bottom merges first), so
  #699 is the merged one and the review is on #728. The mix: #699 merged, #728 current and ready (checks passed,
  approved: the code's `ready`, green), #729 checks running, #730 a draft with your pending review's amber dot, #731
  checks failing, #732 waiting for its base. Every state the code's `getPullRequestLook` draws, except closed.
- Variant A is the icons (the brief's B), recommended: the shape carries the state as well as the colour, so failing
  differs from passing without telling red from green, and a draft from a waiting pull request. Variant B is the
  coloured numbers (the brief's A): there the draft and waiting read the same, because the code's draft tone is
  `$fg-2` like waiting's, and the dimmer `$fg-3` fails text contrast (3.6:1).
- No Variant C: a 2 px state bar under each segment would be a 10 px sliver of colour, colour alone again, and it
  would compete with the current segment's accent bar.
- Contrast on `$bg`: green 7.5:1, amber 7.5:1, purple 6.3:1, red 5.7:1, `$fg-2` 6.5:1; on the current segment's
  `$bg-3`, green 6.4:1, red 4.8:1. The `$fg-3` hourglass is 3.6:1, above the 3:1 for icons.
- Widths: Variant A's place measures 279 px for six pull requests and 423 px for ten; Variant B's stays at round 4's
  208 and 304.
- The compact place flags failing checks only ("1 failing", "2 failing"): running checks, drafts and waiting are not
  breakage. Variant A shows a red `circle-x` and "1 failing"; Variant B "· 1 failing" in red text, no icon. Nothing is
  added when none fails. 166 px (A) and 158 px (B) instead of 97.
- Variant B's narrower place still fits beside CR186's 1280 px title (64 px before the stepper), so CR186 shows the full
  place where Variant A's CR183 collapses: the titles are the same, "Telemetry id engine, its docs and the rotation of
  ids across the API" (443 px). The 1024 px screens cut it by hand to "Telemetry id engine, its docs and the…".
- The screens are CR170's, CR172's and CR179's, cropped to their top 240 px: only the header differs.
- The Stack tab's rows are unchanged: line 2 already says the checks and the standing (round 3), and a merged or draft
  pull request's kind-and-state icon is the found item's own.
- Found while checking: `Review / Header · compact place` (`dSA09`) resolved its compact place hidden despite its
  override, so CR172 and CR179 showed no stack place at all. Re-set, it renders.

Nodes:

- [ ] Components · Code review (`crvke`), Chrome parts › Bars (`RM6JQ`):
  - New row `Stack segments · with state` (`havKo`):
    - Deleted in round 7 with CR189 (Variant B not chosen), with all six instances below and the row `havKo`.
    - `Review / Stack segment · with icon` (`Sb0mC`): vertical, 20 px high, padding 2 5 0 5, gap 1, radius 4;
      `Content` (`A856u`, gap 3: `State` `rjsDX` lucide 12 `hourglass` `$fg-3`, `Number` `jCf2z` `$font` 12 `$fg-2`,
      hidden `Draft` `LaMyD` 5 px `$amber` dot), `Marker` (`mFHnR`, 10 × 2, radius 1, transparent `#7B87F700`).
    - Instances: `· current` (`Pu1hh`: `$bg-3` fill, `Number` `$fg` 600, `Marker` `$accent`, `circle-check` `$green`),
      `· passed` (`CdHnK`, `circle-check` `$green`), `· running` (`H8Guu`, `loader` `$amber`), `· failing` (`k3sLg`,
      `circle-x` `$red`), `· draft` (`AhM9B`, `git-pull-request-draft` `$fg-2`), `· merged` (`AjHNA`, `git-merge`
      `$purple`).
  - `Review / Stack place · state icons` (`IAYlg`), new instance of `W8CeDn` with `Segments` replaced (`iL9iG`): 1
    merged, 2 current, 3 running, 4 draft with the dot, 5 failing, 6 the base (waiting). Deleted in round 7 with CR189.
  - `Review / Stack place · state numbers` (`v0cpwq`, renamed `· state colours` in round 6, `· six, on the second` in round 7), new instance of `W8CeDn` with `Segments` replaced (`cwHmM`):
    round 4's segments, numbers `$purple`, `$green` (current), `$amber`, `$fg-2` (draft, dot), `$red`, `$fg-2`.
- [ ] App · Code review (`CEDLB`): new `Variants · State in the stack segments` (`J1o3aG`, amber) with CR182–CR187 —
  deleted in round 6 with its screens, superseded by `Variants · Bordered stack segments`. Group note (`A79HjE`)
  rewritten in round 6.
- [ ] Layout: `CEDLB` grew 837 px; the 25 top-level frames from the menus row down moved down 1126 px, which also
  restores the 1200 px between the rows (it had shrunk to 911).

## Round 6 · agent brief

Asked (`.context/review-header-tabs-brief-6.md`): each number in a light border of its own again, as round 2's squares,
inside the place's outer border, with a new amber question (the number in its state's colour with a tinted border, or a
state icon in a neutral square), replacing round 5's question; and the compact "2 of 6 · 1 failing" replaced by a
window of the stack around the current pull request, with edge markers for what lies past each edge and a red dot on an
edge that hides failing checks. Changed: the base segment became a bordered square, five new segment components, two
edge components, six new place components, seven new screens (CR188–CR194) in a new amber frame and two new rows,
CR172 and CR179 redrawn in the window form, the compact place and its header retired, round 5's frame deleted, the
frames from the menus row down moved.

Where it departs from the brief, and why:

- The bordered square is the base `Review / Stack segment`, not a variant: both variants have it, so the plain place
  every other screen uses (CR160, CR170, …) has the borders too, neutral until the owner picks how state shows.
- Current square (Variant A): its state border stays, plus the `$bg-3` fill, a semibold number and the 2 px `$accent`
  bar laid over its bottom edge. A stronger border was not chosen: next to coloured borders it reads as one more state.
- Tints: merged `#AB7DF84D` (30 %), passed `#3FB95040` (25 %, the quietest), current passed `#3FB95059` (35 %),
  running `#D299224D` (30 %), failing `#F8514999` (60 %); draft and waiting keep the neutral `$border`.
- The amber dot is drawn: an edge that hides your draft with a pending review carries it, and red wins when the same
  edge also hides failing checks (CR172 amber, CR190 red over #730's amber, CR193 amber left and red right).
- The window never hides a single pull request behind an edge: "‹ +1" (33 px) is wider than the square it would hide
  (24 px). So the six-pull-request stack on #728 (second) steps from three straight to "1 2 +4 ›" (CR191) and never
  shows the current one alone; the brief's "‹ +1 2 +4 ›" is not drawn. The ten-pull-request stack does reach the
  current one alone (CR194).
- The rule for fitting: the place keeps at least 24 px before the stepper, or it steps down; every window screen's
  title is chosen so the next larger window would break that.
- CR172's long title at 1280 px leaves room for #699 alone ("1 +5 ›"; a window of two would leave 1 px), so CR172
  shows a window of one and CR179 at 1024 px cuts the title further ("…call-site…").
- The ten-pull-request stack is its own, "[DEV-540] Rotate telemetry ids across the API, the workers and the docs", the
  review on #815, fifth: 1 merged, 2 a draft with your pending review, 3, 4 ready, 5 current, 6 ready, 7 running, 8
  waiting, 9 failing, 10 waiting.
- Widths, Variant A: 206 px for six, 302 for ten; windows 177 (three of six), 153 (two of six), 220 (three of ten),
  172 (one of ten), 129 (one of six, plain). Variant B: 289 for six.
- One variant screen each (the whole place at 1440 px); the window screens use Variant A, the recommended one.

Nodes:

- [ ] Components · Code review (`crvke`), Chrome parts › Bars (`RM6JQ`):
  - `Review / Stack segment` (`EcPxn`): 22 × 20 borderless → 20 × 20 with a 1 px `$border` stroke (round 8: `#9198A154`, number `#9198A1E6`); `Draft` (`s9uDaz`)
    6 px at 15, 2 → 5 px at 13, 3; `Marker` (`T0Y00X`) at 6, 17 → 5, 18 (over the bottom edge); `Marker` deleted in round 7.
  - `Review / Stack place` (`W8CeDn`): `Segments` (`bt11Y`) gap 2 → 4.
  - `Review / Stack segment · with icon` (`Sb0mC`): new 1 px `$border` stroke (Variant B's neutral squares). Deleted in round 7.
  - `Review / Stack place · state icons` (`IAYlg`): `Segments` (`iL9iG`) gap 2 → 4. Deleted in round 7.
  - New row `Stack segments · state colours` (`I0SqA`) after `havKo`, instances of `EcPxn` with the number in the
    state's colour and a tinted stroke: `· merged` (`Ec3YC`, `$purple`), `· passed` (`aExq3`, `$green`), `· running`
    (`NH4OC`, `$amber`), `· failing` (`BE8le`, `$red`); `· current, passed` (`JiBGe`), instance of `pGU1s`, `$green` (round 7: its stroke `$fg-2`, the current ring; round 8: `$green` again, the tints 33 %).
  - New row `Stack edges` (`oqFT6`): `Review / Stack edge · before` (`Z0zZut`): 20 px high, radius 4, padding 0 3 0 1,
    gap 1; `Before` (`zNYUx`, lucide `chevron-left` 12 `$fg-3`), `Count` (`SEUvW`, gap 1: `Hidden` `nXQvE` "+2" `$font`
    12 `$fg-2`, hidden `Dot` `RQ3cW` 5 px `$red`, top-aligned), hidden `After` (`PQ9th`, `chevron-right`).
    `Review / Stack edge · after` (`FpIRU`), instance: padding 0 1 0 3, `Before` hidden, `After` shown, "+3". Round 7: both are a
    chevron alone, `Count`, `Dot` and `After` deleted.
  - `Review / Stack place · state numbers` (`v0cpwq`) renamed `Review / Stack place · state colours`; its `Segments`
    replaced (`CrOdO`, gap 4): merged, current passed, running, draft with the dot, failing, waiting.
  - New instances of `W8CeDn` with `Segments` replaced: `· state colours, ten` (`efbP9`), `· window of 3` (`p8lV2y`:
    1 2 3 "+3 ›" red), `· window of 2` (`LuNQw`: 1 2 "+4 ›" red), `· ten, window of 3` (`EOkbz`: "‹ +3" amber, 4 5 6,
    "+4 ›" red), `· ten, window of 1` (`v0VhA`: "‹ +4" amber, 5, "+5 ›" red), `· window of 1, plain` (`b1ZVF`: plain
    current 1, "+5 ›" amber). Round 7 rebuilt them all with chevrons and renamed `efbP9` `· ten`, `LuNQw` `· six, on
    the second, window of 5`, `b1ZVF` `· window of 1`; `p8lV2y` now shows the stack on its first.
  - Deleted: `Review / Stack place · compact` (`kAjoD`), `· compact, hovered` (`pXysH`), `· compact, failing`
    (`hTyxV`), `· compact, failing as text` (`U7AhVQ`), `Review / Header · compact place` (`dSA09`), and the hidden
    `Stack place · compact` (`HuzWs`) in `Review / Header`'s `Stack place slot`.
- [ ] App · Code review (`CEDLB`):
  - `Variants · State in the stack segments` (`J1o3aG`) deleted with CR182–CR187.
  - Settled in round 7 (Variant A): `ngoTe`, its rows and CR189 deleted, CR188 moved to `C6LQMQ` and renamed.
  - New `Variants · Bordered stack segments` (`ngoTe`, amber) after `Leq0U`, rows `Variant A` (`JolvV`) and
    `Variant B` (`eyUhj`), copies of CR182 cropped to 240 px, header on #728:
    - CR188 (`rtd9V`, screen `K90so`) · Variant A · Coloured numbers, tinted borders (recommended): `v0cpwq`.
    - CR189 (`qJPNc`, screen `s9MbcH`) · Variant B · State icons, neutral borders: `IAYlg`.
  - New `Row of screens · A window over a stack of six` (`C6LQMQ`):
    - CR190 (`HH5VQ`, screen `WNqlr`, 1280) · Six pull requests in a 1280 px window · a window of three: `p8lV2y` (round 7:
      "… · one hidden", `LuNQw`).
    - CR191 (`c1yoPX`, screen `PtiVc`, 1024) · Six pull requests in a 1024 px window · the narrowest window: `LuNQw` (round 7:
      `k09ZD`).
  - New `Row of screens · A window over a stack of ten` (`nFuPg`), header on #815:
    - CR192 (`M5jT85`, screen `UMfrf`, 1440) · Ten pull requests in a wide window · the whole stack: `efbP9`.
    - CR193 (`I4ZHn`, screen `z4L1jN`, 1280) · Ten pull requests in a 1280 px window · a window of three: `EOkbz`.
    - CR194 (`UfkJX`, screen `BjtB5`, 1024) · Ten pull requests in a 1024 px window · the current one alone, then the
      title is cut: `v0VhA`.
  - CR172 (`b8H1c`, screen `j5WGC0`): renamed "… · the place collapses" → "… · a window of one" (round 7: "… · a
    window of three"); header `tvUmv` →
    `T1iCt` (`Review / Header`, place `b1ZVF`); caption `iDaLF` rewritten.
  - CR179 (`jUOsF`, screen `PJFHi`): header `u5SG2` → `FXvGw` (`Review / Header`, place `b1ZVF`), title cut "Flat log
    payloads, log lint rules and call-site…"; caption `NdvYw` rewritten.
  - CR170 caption (`C4pSio`) and the group note (`A79HjE`): bordered squares, the window, the open question on
    CR188–CR189.
- [ ] Layout: `CEDLB` grew 786 px; the 25 top-level frames from the menus row down moved down 786 px (1200 px between
  the rows again).

## Round 7 · agent brief

Asked (`.context/review-header-tabs-brief-7.md`): Variant A (colour only) chosen; every stack place shows coloured
squares; the current square marked by a clearly stronger border instead of the violet bar; the edge markers become a
bare chevron, red when it hides failing checks, so a window may hide a single pull request; the window steps redone for
the six- and ten-pull-request stacks with each step's width. Changed: `Variants · Bordered stack segments` settled and
deleted with CR189 and Variant B's components; the base place coloured; the current square restyled; two new current
components; the edges reduced to a chevron; the window places rebuilt, one new; four screens get new titles or steps.

Where it departs from the brief, and why:

- The current square: a 1.5 px `$fg-2` border, `$bg-3` fill and a semibold number in its state's colour (`$fg` for a
  draft or waiting one), whatever its state. Tried on a passing, a failing and a draft current square: the state's own
  colour at full strength reads as "this one" next to the passing squares' 25 % green but hardly next to a failing
  neighbour's 60 % red, and a draft's full-strength border is neutral anyway; one neutral ring reads the same on all
  three. A 1 px `$fg-3` ring sat too close to the faint borders.
- No amber chevron: amber already means running checks in the squares, so an amber chevron would read "checks running
  back there". A hidden draft with your pending review gives a `$fg-3` chevron; the full place's dot and the Stack tab
  show it. Chevrons are `$red` or `$fg-3` only.
- The base `Review / Stack place` itself is coloured, so every header that doesn't pick a window (CR160, CR165, CR170,
  the menu screens' backdrops) shows the stack on its first, #699: 1 current and ready, 2 ready, 3 running, 4 a draft
  with your review's dot, 5 failing, 6 waiting. CR188 shows the same stack on #728 (1 merged), as before.
- Found while checking: none of the screens' place overrides from round 6 resolved (each header showed the base place
  of six, so CR172's place ran into the stepper). Re-set as `Stack place slot` overrides, they render.
- The window rule: an odd window is centred on the current one; an even one leans to the nearer end of the stack; a
  window reaching an end drops that chevron. A place keeps at least 24 px before the stepper, or steps down; only after
  the last step is the title cut.
- Widths (66 px of icon, ⌘J and padding, 24 px a square, 16 px a chevron): six on the first 206, 198, 174, 150, 126,
  102; six on the second 206, 198 (1–5), 174 (1–4), 150 (1–3), 126 (1–2), 118 (‹ 2 ›); ten on the fifth 302, 294
  (1–9), 270 (1–8), 262 (2–8), 238 (2–7), 214 (3–7), 190 (3–6), 166 (4–6), 142 (4–5), 118 (‹ 5 ›).
- The screens' titles were re-chosen so each lands on its step: CR172 (title unchanged) on three, 25 px before the
  stepper; CR190 on five, hiding only #732, 26 px; CR191 on one, 25 px; CR193 on three, 43 px; CR179 and CR194 on the
  last step with the title cut.

Nodes:

- [ ] Components · Code review (`crvke`), Chrome parts › Bars (`RM6JQ`):
  - `Review / Stack segment` (`EcPxn`): `Marker` (`T0Y00X`) deleted.
  - `Review / Stack segment · current` (`pGU1s`): stroke `$border` 1 px → `$fg-2` 1.5 px (round 8: 1 px, no `$bg-3` fill); the `Marker` override gone.
  - `Review / Stack segment · current, passed` (`JiBGe`): stroke `#3FB95059` → `$fg-2` (round 8: → `$green`).
  - New in row `I0SqA`: `Review / Stack segment · current, failing` (`LyzP0`, instance of `pGU1s`, number `$red`; round 8: stroke `$red`) and
    `· current, draft` (`QAtl4`, instance of `pGU1s`, `Draft` dot shown).
  - `Review / Stack edge · before` (`Z0zZut`): padding 0 3 0 1 and gap 1 → none; `Count` (`SEUvW`, with `Hidden`
    `nXQvE` and `Dot` `RQ3cW`) and `After` (`PQ9th`) deleted; `Before` (`zNYUx`) renamed `Chevron`. 12 × 20.
  - `Review / Stack edge · after` (`FpIRU`): padding 0 1 0 3 → 0; `Chevron` shown as `chevron-right`.
  - `Review / Stack place` (`W8CeDn`): `Segments` (`bt11Y`): `Segment 1` → `UoQ8t` (`JiBGe`), `Segment 2` → `l79fzJ`
    (`aExq3`), `Segment 3` → `tw0Is` (`NH4OC`), `Segment 5` → `VZ6Pj` (`BE8le`); 4 (draft) and 6 (waiting) kept.
  - Renamed `v0cpwq` `· state colours` → `Review / Stack place · six, on the second`; `efbP9` `· state colours, ten` →
    `· ten`.
  - `Segments` rebuilt, chevrons `$red` (`zNYUx` fill override) where failing checks hide, `$fg-3` otherwise:
    - `p8lV2y` `· window of 3` (`mzVuF`): 1 current, 2, 3, red ›.
    - `b1ZVF` `· window of 1, plain` → `· window of 1` (`G9Pbp`): 1 current, red ›.
    - `LuNQw` `· window of 2` → `· six, on the second, window of 5` (`peEIW`): 1 merged, 2 current, 3, 4 draft, 5
      failing, grey ›.
    - `EOkbz` `· ten, window of 3` (`f6nRR`): grey ‹, 4, 5 current, 6, red ›.
    - `v0VhA` `· ten, window of 1` (`HpR8v`): grey ‹, 5 current, red ›.
  - New `Review / Stack place · six, on the second, window of 1` (`k09ZD`, after `LuNQw`): grey ‹, 2 current, red ›.
  - Deleted: row `Stack segments · with state` (`havKo`) with `Sb0mC`, `Pu1hh`, `CdHnK`, `H8Guu`, `k3sLg`, `AhM9B`,
    `AjHNA`; `Review / Stack place · state icons` (`IAYlg`).
- [ ] App · Code review (`CEDLB`):
  - `Variants · Bordered stack segments` (`ngoTe`) deleted with rows `JolvV`, `eyUhj` and CR189 (`qJPNc`).
  - CR188 (`rtd9V`) moved first into `Row of screens · A window over a stack of six` (`C6LQMQ`), renamed "CR188 · Variant
    A · Coloured numbers, tinted borders (recommended)" → "CR188 · Coloured numbers, tinted borders" (slot, screen
    `K90so`, caption `vLOx9`); caption `lniCs` rewritten; header `mrot7` place → `v0cpwq`.
  - CR172 (`b8H1c`, screen `j5WGC0`, caption `KwE6H`): "… · a window of one" → "… · a window of three"; header `T1iCt`
    place → `p8lV2y`; caption `iDaLF` rewritten with the steps.
  - CR179 (`jUOsF`): header `FXvGw` place → `b1ZVF`, title "…call-site…" → "Flat log payloads, log lint rules and
    call-site rewrit…"; caption `NdvYw` rewritten.
  - CR190 (`HH5VQ`, screen `WNqlr`, caption `KHf4l`): "… · a window of three" → "… · one hidden"; header `ZdHxL` place
    → `LuNQw`, title "…the API gateway" → "…the API gateways"; caption `a0GqIE` rewritten.
  - CR191 (`c1yoPX`): header `S2ADx` place → `k09ZD`, title "…its docs and its tests" → "Telemetry id engine, its
    docs, its tests and fixtures"; caption `E2QFOG` rewritten.
  - CR192 (`M5jT85`): header `A5wsV` place → `efbP9`; caption `Z9TCB`: "5 current" → "5 current and ready".
  - CR193 (`I4ZHn`): header `g6Fnyw` place → `EOkbz`, title "…across the API" → "…across the API gateway"; caption
    `Q1zF2L` rewritten with the steps.
  - CR194 (`UfkJX`): header `Zeb0A` place → `v0VhA`, title "…its docs and the…" → "…its docs and the rotation of…";
    caption `XXe1j` rewritten.
  - CR170 caption (`C4pSio`) and the group note (`A79HjE`): colour squares, the current ring, chevrons; the squares'
    question closed.
- [ ] Layout: `CEDLB` shrank 833 px; the 25 top-level frames from the menus row down moved up 833 px (1200 px between
  the rows).

## Round 8 · agent brief

Asked (`.context/review-header-tabs-brief-8.md`): the current square stands out by colour only, every border 1 px, no
neutral ring; every square that is not current equally quiet, the same border alpha and number strength in every state;
the current one's border and number at the state's full strength. Changed: the segment components restyled, one new
current variant, a reference frame CR195, the CR170 and CR188 captions.

Where it departs from the brief, and why:

- Not current: border at 33 % of the state's colour, number at 90 %, in every state. Neutral (a draft, waiting for its
  base) is `$fg-2` treated the same way, so its border (`#9198A154`) is a shade lighter than `$border` and reads as
  quietly as the others. 90 % is the floor: on `$bg` red is 4.7:1 there (85 % would be 4.3), violet 5.3, neutral 5.5,
  green and amber 6.2.
- Current: border and number at the state's full strength, the number semibold, no `$bg-3` fill: it read as "this one"
  without it, a failing neighbour's 33 % red included (CR195). A draft or waiting current one is the neutral state at
  full strength, a `$fg-2` border with a `$fg` number, since its state has no colour of its own; it is the same 1 px as
  every other current border.
- The per-state current set is `· current` (waiting), `· current, passed`, `· current, running` (new), `· current,
  failing` and `· current, draft`; none was replaced, so none deleted. No segment variant was left without a use.
- CR195 sits first in `Row of screens · A window over a stack of six` (`C6LQMQ`), 233 px high inside the row's 350, so
  nothing moved.

Nodes:

- [ ] Components · Code review (`crvke`), Chrome parts › Bars (`RM6JQ`), row `Stack segments · state colours`
  (`I0SqA`):
  - `Review / Stack segment` (`EcPxn`): stroke `$border` → `#9198A154`; `Number` (`eb6Uu`) `$fg-2` → `#9198A1E6`.
  - `· merged` (`Ec3YC`): stroke `#AB7DF84D` → `#AB7DF854`, number `$purple` → `#AB7DF8E6`.
  - `· passed` (`aExq3`): stroke `#3FB95040` → `#3FB95054`, number `$green` → `#3FB950E6`.
  - `· running` (`NH4OC`): stroke `#D299224D` → `#D2992254`, number `$amber` → `#D29922E6`.
  - `· failing` (`BE8le`): stroke `#F8514999` → `#F8514954`, number `$red` → `#F85149E6`.
  - `· current` (`pGU1s`): fill `$bg-3` → none, stroke width 1.5 → 1 (stroke `$fg-2`, number `$fg` 600 kept).
  - `· current, passed` (`JiBGe`): stroke `$fg-2` → `$green`.
  - `· current, failing` (`LyzP0`): stroke `$fg-2` (inherited) → `$red`.
  - New `Review / Stack segment · current, running` (`Yt9Wi`), instance of `pGU1s`: stroke `$amber`, number `$amber`.
- [ ] App · Code review (`CEDLB`):
  - New CR195 (`OCoQR`, screen `b79VF`, caption `ma5PM`) · The current square in each state, first in `C6LQMQ`: four
    places of five, current passing, failing (next to a failing #4), draft, running.
  - CR188 caption (`lniCs`) and CR170 caption (`C4pSio`): the 1 px colour-only current square, CR195 named.

## Round 9 · owner's picks

Asked: the owner accepted the design and the tabs with icons (CR180). Changed: the icon question settled, its amber
frame gone. No amber frame from this feature remains (`Variants ·` and `Question ·` searched).

- `Command / Tabs · underlined` (`F7Iu6`) stays: no screen uses it directly any more, but it is the base that
  `Command / Tabs · underlined, with icons` (`RSmeE`) is an instance of, so deleting it would break every tabbed
  menu. Every tabbed menu screen (CR166–CR169, CR177, CR178, CR180, SP94) uses `RSmeE`.
- CR177 and CR178 repeat CR168 and CR167; both kept.

Nodes:

- [ ] App · Code review (`CEDLB`):
  - CR181 (`cnOJp`, screen `VGgtk`) deleted: the tabs without icons.
  - CR180 (`pIGXd`) moved out of the amber frame into `Row of screens · Underlined tabs` (`R68cHJ`), after CR178.
    Slot, screen (`i68r2a`) and caption title (`uEB2p`): `CR180 · Variant A · Tabs with icons (recommended)` →
    `CR180 · Tabs with icons`; caption note (`d3qvGO`) loses its leading "Recommended.".
  - `Variants · Icons in the menu's tabs` (`g8ns00`) deleted.
  - CR177's caption note (`POxD1`): "its key chip and, until the owner picks (…), its icon" → "its icon and its key
    chip (CR180)".
  - Group note (`A79HjE`): "Still open: icons in the tabs." → each tab has an icon before its label (All `search`,
    Files `file`, Stack `layers`, CR180).

## Round 10 · agent brief

Asked (`.context/review-header-tabs-brief-10.md`): the command menu's tabs on a phone, for an opened pull request in a
stack (SP94's case, All · Stack): one screen with All selected, one with Stack, the tab bar between the list and the
field, the same underline and icons, no key chips, no Tab hint, at least 44 px tall. Changed: three hidden parts in the
phone item row, five new components (two tabs, a tab bar, a stack row, two sheets as one base and one variant), two
screens MB278 and MB279 after MB272.

Where it departs from the brief, and why:

- The desktop tabs (12.5 px label, 14 px icon, about 36 px tall with the key chip) are too small for a finger, so the
  phone has its own variants as instances of them: 44 px tall, a 14 px label and a 16 px icon, no key chip, 24 px
  between tabs and 16 px sides as the phone's rows.
- The bar's line is on its top edge, not the bottom: the field under it already has a 1 px top line, which the selected
  tab's underline meets, as on the desktop the underline meets the bar's own bottom line. Two lines would stack there.
- Files is hidden in the phone bar: a phone has no review, so the bar is only ever All · Stack.
- The opened pull request is healed#728, 2 of 6 (the brief's "2 of 6"), on the phone's stacked pull request
  (`Phone / Item / Pull request · stacked, a strip`) with its head and strip overridden; the strip's four pips are
  hidden, since no six-pip component exists and the sheet's scrim covers them anyway.
- No row is highlighted in MB279: with the keyboard down nothing is selected (MB38); MB272's highlight is the best match
  for typed text.
- The phone item row had no place, current check or draft dot, so they were added to it hidden; long titles are cut by
  hand ("…"), as in MB272, so the check and the dot after the title are not clipped.
- All's results: Go to (the repository, My work), then This pull request · #728 with Go to a pull request of the stack
  (it switches to the Stack tab, shows "2 of 6", no chevron), Request review, Labels, Copy branch name, Open on GitHub,
  nearest the thumb. The field's placeholder on Stack is "Find in the stack…": SP94's "Find a pull request in the
  stack…" doesn't fit beside the chip and the close button at 16 px.
- `bun pen check` passed, but on the file on disk before the app saved this round; duplicate ids, `/` in ids, refs to
  missing or non-reusable nodes and undefined fill and stroke variables were checked in the live document: none. The
  "fill_container outside a layout" warnings on MB278 and MB279 come from `Phone / Item / Pull request · stacked, a
  strip` (`GSjJM`) itself, whose parents do have a vertical layout; nothing changed there.

Nodes:

- [ ] Components · Mobile (`F3mZHt`), Menus (`GnvbT`), `Command / Item result · phone` (`OyV9N`): `Line 1` (`dsDVo`)
  gap 0 → 8; new hidden `Current` check (`Xa9Sl`, 14 px, `$fg-2`) and `Draft dot` (`QLaf6`, 7 px, `$amber`) after the
  title; new hidden `Place` (`rZLx2`, "1 of 6", 11.5 px, `$fg-2`) first in `Line 2` (`IYgsw`). No visible change to
  existing instances.
- [ ] Components · Mobile, Menus 2 (`DZZQA`), new, after `Phone / Command sheet / Project · views nearest`:
  - `Command / Item result · phone, stack` (`p4aV16`), instance of `OyV9N`: no match highlight, the place shown,
    checks hidden, standing "Waiting for review" (hourglass, `$fg-dim`), no project field, no avatar.
  - `Command / Tab · underlined · phone` (`Y73wzf`), instance of `Command / Tab · underlined` (`ztLOA`): height 44,
    padding 0 2, icon shown at 16 px, label 14 px, key chip hidden.
  - `Command / Tab · underlined, selected · phone` (`d44q10`), instance of `Y73wzf`: stroke `$accent`, icon and label
    `$fg`, label 500 (as `LN4IB`).
  - `Command / Tabs · underlined, with icons · phone` (`AJjUA`), instance of `RSmeE`: width 390, gap 24, padding 0 16,
    line on the top edge instead of the bottom; Tab All → `d44q10` (`search`), Tab Files hidden, Tab Stack → `Y73wzf`
    (`layers`).
  - `Phone / Command sheet / Pull request in a stack · All` (`c8I4PP`): the phone sheet's look (as `vTKkt`), fit to
    content; Results (`HmuNZ`), then Tabs (`U5IiB`, instance of `AJjUA`), Input (`z2R1IA`, chip "#728") and the home
    indicator.
  - `Phone / Command sheet / Pull request in a stack · Stack` (`H5x7gq`), instance of `c8I4PP`: Results replaced by
    six `p4aV16` rows, #699–#732 with "1 of 6"–"6 of 6", #699 `✓ 12/12` waiting for review, #728 checks running
    `6/12` with the check, #729–#732 waiting for the one below, #730 with the draft dot; the tabs swapped (Stack
    selected); the placeholder "Find in the stack…".
- [ ] App · Mobile (`jy6bO`), Row of screens (`VLuIQ`), after MB272:
  - New `Slot · MB278 · Command menu tabs · All` (`Hkezd`; caption `KB4Nt`, `F1lJKk`; screen `vP8Te`): MB38's
    layout over `GSjJM` (head healedcare/healed#728 "Telemetry id engine and its docs", strip "Stack · 2 of 6", pips
    hidden), back to My work, sheet `c8I4PP`.
  - New `Slot · MB279 · Command menu tabs · Stack` (`SflrH`; caption `Y8VLn`, `E7Ov0o`; screen `qAgfV`): the same, sheet
    `H5x7gq`.

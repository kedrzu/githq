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
  - Parts · Tabs (`l4wmG`): `Command / Tab` (`h5xRa`: radius 14, padding 4 6 4 10, gap 8, label `$font` 12.5
    `$fg-2`, a `Kbd / icon + key`), `Command / Tab · selected` (`dYwo0`, instance: `$bg-3`, label `$fg` medium) and
    `Command / Tabs` (`e5n06`: 680 px, padding 8 10, gap 4, 1 px `$border` under it; All selected, Files ⌘P, Stack
    ⌘J).
  - Parts · Stack results (`Eodco`): `Command / Result · pull request` (`zmKGq`), an instance of `Command / Result`
    with the state icon, `Number and title` (`$mono` 12.5 `$fg-dim` number, 13.5 title) replacing Label, a hidden
    amber `Draft` dot after it, Sub as the place ("3 of 6"); the current one shows `Chosen`.
    `Command / Result · pull request, selected` (`MKEMu`): `$sel` and the selected row's stroke.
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
    `Stack place` (`H6yItd`: gap 10, 6 px left padding) after the title: `Squares` (`XK15P`, gap 6, six stack-bar
    places: `Stack bar / Place · soft, current` for #699, `· soft` amber for #728, grey for the rest, `· soft, draft`
    grey for #730), a hidden `Place` text "1 of 6" (`J394sN`, `$font` 12 `$fg-dim`) and `Kbd ⌘J` (`t93AW`). The
    stepper's `Position` (`ItzlF`) hidden.
  - `Review / Header · outside a stack` (`rh7Uj`): `Stack place` hidden, `Position` shown ("3 / 12").
  - `Review / Header · place as text` (`irZgp`), new instance of `r704w`: `Squares` hidden, `Place` shown.
  - `Review / Header · one line` (`ywNs8`): deleted.
- [ ] Components · Code review (`crvke`), Chrome parts › Left column parts (`c9jmMT`): `Review / Stack · without its
  name` (`DPNlB`), `Review / Stack strip · without its name` (`BZB0M`), `Review / Stack row` (`e5Bf7w`) and
  `Review / Stack row · current` (`W7jspv`) deleted.
- [ ] Components · Command menu (`B7AwZ`), three new parts frames after Parts · Tabs:
  - Parts · Tabs, outlined (`dBsJe`): `Command / Tab · outlined` (`yB8PM`: radius 6, 1 px `$border`, padding 4 5 4 10,
    gap 8, label `$font` 12.5 `$fg-2`, a `Kbd / icon + key`), `Command / Tab · outlined, selected` (`Z3D3g`,
    instance: stroke `$fg-3`, fill `$bg-3`, label `$fg` medium), `Command / Tabs · outlined` (`ad4rf`: 680 px, padding
    8 12, gap 6, 1 px `$border` under it).
  - Parts · Tabs, segmented (`X0Yoar`): `Command / Tabs · segmented` (`NGobc`: 680 px, padding 8 10, 1 px `$border`
    under it) holding a `Tabs / group` whose slot has `Tab / segment · current` All and `Tab / segment` Files and
    Stack, each with a `Kbd / icon + key` in place of the count; the group's fourth tab hidden.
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
  - Variants · The stack's place in the header (`AmMOk`, amber), new, after `vCIHU`, screens copied from CR160:
    - CR170 (`DmyWZ`, screen `AtID9`) Variant A, recommended: `Review / Header`, squares and ⌘J after the title.
    - CR171 (`HAV9I`, screen `fCggk`) Variant B: `Review / Header · place as text`, "1 of 6" and ⌘J.
    - CR172 (`b8H1c`, screen `j5WGC0`) Variant A at 1280 px: the title overridden to a long one cut with "…".
  - Variants · Tabs in the command menu (`H37Jj1`, amber), new, at the end; one row per variant, each with copies of
    CR168 (Stack) and CR167 (Files) whose `Command / Tabs` is replaced:
    - Row `T8Nx0v`: CR173 (`D9miLd`, screen `bvdAC`) and CR174 (`ovQ9w`, screen `Vi2wB`), Variant A, recommended:
      `Command / Tabs · outlined`.
    - Row `r3JRH`: CR175 (`QI7cp`, screen `WJ4YX`) and CR176 (`pJ7TO`, screen `pgWfA`), Variant B:
      `Command / Tabs · segmented`.
    - Row `V5Ac24`: CR177 (`EGWvV`, screen `lPtl8`) and CR178 (`u4zCM`, screen `j6NoS`), Variant C:
      `Command / Tabs · underlined`.
- [ ] Layout: `CEDLB` grew 3123 px more; the 25 top-level frames from the menus row down moved down 3123 px.

Not done: SP94 shows an opened pull request, not a review, so it has no review header and stays as it was. The
round-1 screens CR166–CR169 keep round 1's `Command / Tabs` until the tab question is settled. A tooltip on a square is
not drawn (the browser's own, as SP83).

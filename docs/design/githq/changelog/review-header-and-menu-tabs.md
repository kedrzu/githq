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
    `Stack button` (`jlGsA`: layers, the stack's name, "1 of 6" in `$fg-dim`, `Kbd / icon + key` ⌘J; radius 5,
    padding 2 6). Line 2 (14, medium): State icon, Number in `$fg-dim`, Title in `$fg`. Then a spacer and copies of
    `Review / Toolbar`'s stepper, divider, View options, Panels and Open on GitHub (that toolbar has no component for
    them).
  - `Review / Header · stack hovered` (`XcS6b`), instance: the stack button in `$bg-3`, its name in `$fg`. Not used
    on a screen yet.
  - `Review / Header · outside a stack` (`rh7Uj`), instance: chevron and stack button hidden, #702 "Show the clinic's
    opening hours on the booking page", stepper `3 / 12`.
  - `Review / Header · one line` (`ywNs8`), new (Variant B): 48 px, everything `$font` 13; state, repository `$fg-3`,
    `Stack chip` (`A5VSrr`: 1 px `$border`, radius 6, layers, name, "1/6", ⌘J), number `$fg-dim`, title `$fg`.
- [ ] Components · Code review (`crvke`), Chrome parts › Left column parts (`c9jmMT`):
  - `Review / Stack row` (`e5Bf7w`), new: the rows of `Review / Stack` as a component (24 px, radius 5, state 12 px,
    `$mono` 11 number, title `$fg-2` 12 in a clipped one-line box, hidden amber `Draft` dot).
  - `Review / Stack row · current` (`W7jspv`), instance: `$sel`, title `$fg`.
  - `Review / Stack · without its name` (`DPNlB`), new (Variant A): head `layers`, "Stack" (`$fg-2` 12 medium), "1 of
    6" (`$mono` 11.5 `$fg-dim`), ⌘J, following each other; six row instances.
  - `Review / Stack strip · without its name` (`BZB0M`), new: layers, six `Stack bar / Place` squares (1 current
    green, 2 amber, 3–6 grey), "1 of 6", ⌘J.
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
  - Variants · The review's header (`DvQM3`, amber):
    - CR160 (`AfiCV`, screen `pJE1o`) Variant A, recommended: `Review / Header`, the stack as `DPNlB`.
    - CR161 (`cfw3E`, screen `mm2rr`) Variant B: `Review / Header · one line`.
    - CR162 (`iqWfE`, screen `wz0oF`) Variant A outside a stack: `Review / Header · outside a stack`, no stack
      section.
  - Variants · The stack in the left column (`UTeri`, amber), each on Variant A's header:
    - CR163 (`UhsFc`, screen `OFfLZ`) Variant A, recommended: `Review / Stack · without its name`.
    - CR164 (`ovcsK`, screen `ocVsc`) Variant A scrolled: `Review / Stack strip · without its name` over CR48's
      scrolled file list.
    - CR165 (`zd7Ww`, screen `aGYb2`) Variant B: no stack section, the column starts with Files.
  - Row `hIoTg`, the menu over CR160 (scrim `#05060899`, 680 px card at 380, 96), chip `healed#699`, tabs under the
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

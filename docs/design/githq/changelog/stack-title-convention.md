# Stack title convention in Settings

githq names a stack after the part its pull requests' titles share before a separator, and each pull request shows
its own part (stacked-prs D4). The rule was hidden and fixed to `—` / `–`. Settings gets a Pull requests section that
explains it with a worked example and a "Try a title" field, switches it off and edits the separators; a tracked
repository can follow it or set its own. Base: `d2c0fc50`.

## Round 1 · agent brief

Asked (`.context/stack-title-convention-brief.md`): the Pull requests section and its states (on, custom separators,
a title that does not split, off, a rejected separator), the repository's block (following, own), the phone section and
the row in the phone list of sections.

Changed: a new section in the sections column, which renumbers the keys after it; new components; eight desktop and two
phone screens. Off dims the block's parts (opacity 0.4) rather than collapsing them, so the page does not jump and the
kept separators stay visible. "Restore — and –" shows only while the list differs from the defaults.

- [x] Components · Settings (`q9BSr`): new group `Stack titles` (`arHnH`); width 7607 → 8255.
- [x] Stack titles / Separator (`DaGnY`), `· focus` (`g8hJJ`), `· last` (`A62MC`, remove dimmed): new, a separator
  chip with its name and ×; spaces shown as `·`.
- [x] Stack titles / Add field (`EuCwA`), `· error` (`RkywR`): new, the field that adds a separator, ↵ Add, Esc Cancel.
- [ ] Stack titles / Example (`QxzUM`): new, the title with the stack part in the accent and the separator marked,
  then "In githq" as a small stack entry with two rows.
- [ ] Stack titles / Try a title (`E7u53c`), `· no split` (`qtJGc`): new, the field and its live result.
- [x] Stack titles / Separators (`SgBJH`): new, the chips, Add separator, Restore — and –.
- [x] Stack titles / Settings (`AQZaW`), `· off` (`DnXgA`): new, the switch card, example, separators, try field.
- [x] Settings / Sections column (`Hx88c`): new item `Section Pull requests` (`ySXLB`) after Code review, icon
  git-pull-request, key 5; keys after it 5→6 Privacy (`nTco9`), 6→7 Sync (`L2bl9`), 7→8 Account (`as5l2`), 8→9
  Updates (`NJNWb`). Reaches every instance of the column.
- [x] Phone / Settings / Sections (`m35OG`): new row `Pull requests` (`UAujF`), value "— –" or "Off", in How githq
  behaves; reaches MB146.
- [x] App · Settings (`i3VkT`): new `Group header` (`sM8Mh`) and `Row of screens` (`bRSTr`) at the end, with T32 ·
  Settings · Pull requests (`oAora`), T33 · Custom separators (`xeU80`), T34 · A title that does not split (`N9I15M`),
  T35 · Off (`G1Psa2`), T36 · Adding a separator, rejected (`j40PH`, tooltip `vnO1n`), T37 · Stacked pull requests ·
  same as in Settings (`pM0mf`, block `OBQ6u`), T38 · Stacked pull requests · this repository's own (`CBLYZ`, block
  `e4KiA`); T37 and T38 are T24 with the block after Commit email.
- [x] App · Mobile (`jy6bO`): MB278 · Settings · Pull requests (`op7t8`) after MB159 in row `H87JO`; MB279 · A
  repository's settings · Stacked pull requests (`I8NY5`) after MB152 in row `RFmyG` (two choice rows; following drawn).

## Round 2 · owner feedback, agent brief

Asked (`.context/stack-title-convention-brief-2.md`), after the owner found round 1 cryptic: plain copy; the example
looked like nothing could be typed into it and formatted each fragment differently; it was not clear it was a demo.
Follow Display › Typography (T28): controls, a divider, then a sample exactly as the app renders it.

Changed: one Preview card replaces the Example and "Try a title" — two plain title fields, a divider, then the stack as
a list shows it (`Stack row / collapsed` and two `List row / PR · checks, size`, as in SP2). The intro explains a stack
with two titles; the switch reads "Use title prefixes as stack names", its description the same in both states. Off
keeps the preview live (full titles, the stack named by the first pull request) and dims only the separators. On the
phone the preview's stack is built from `Phone / Row` and `Phone / Row / Nested PR` (no phone stack component yet) and
sits right under the switch.

- [x] Stack titles / Title field (`b5LAZE`): new, label and a plain input value, hidden caret.
- [x] Stack titles / Preview (`mQQBn`), `· custom separators` (`o3IuFg`), `· no split` (`AzJzw`), `· off` (`B0bDxD`),
  `· phone` (`ByFjq`): new, each in its `State · …` frame.
- [x] Stack titles / Example (`QxzUM`), Stack titles / Try a title (`E7u53c`), `· no split` (`qtJGc`): deleted, with
  their state frames.
- [x] Stack titles / Settings (`AQZaW`): gap 20 → 24; Example and Try a title → a Preview instance (`T2x42o`);
  `Separators block` (`X0augm`) holds the separators alone; switch card (`ak2r4`) new label and description.
- [x] Stack titles / Settings · off (`DnXgA`): the off preview; description as in on.
- [x] Stack titles / Separators (`SgBJH`): note (`mFy2h`) says what a separator is and how spaces count; "the longest
  wins" dropped.
- [x] Stack titles / Separator (`DaGnY`): the character 13 → 16 px; its name 12 px, `$fg-dim` → `$fg-3`; gap 8 → 10.
- [x] Stack titles / Add field (`EuCwA`): note (`eBA7h`).
- [x] Components · Settings (`q9BSr`): width 8255 → 8417.
- [x] T32–T36: intros rewritten; T33 (`xgOqQ`) custom-separators preview (Billing: …); T34 (`Q2GtP9`) no-split
  preview; captions updated.
- [x] T37, T38: the block's text (`nWg89`); T38 (`g6OnSl`) custom-separators preview; captions updated.
- [x] MB278 (`op7t8`): intro, switch, Preview header (`E5Fpo`) and instance (`KwRVC`) under the switch, separators
  note (`XFfy6`) below; MB279 (`I8NY5`): "Same as in Settings" description; captions updated.

## Round 3 · owner feedback, agent brief

Asked (`.context/stack-title-convention-brief-3.md`): describe the switch by what it does when on and what it gains,
not by what happens when off. The owner accepted the preview as drawn in round 2.

- [x] Stack titles / Settings (`AQZaW`) switch card description (`ak2r4/SScER`), the same in `· off` (`DnXgA`), and
  MB278's switch row (`rkY47/Kb3zO`): "When this is off, …" → "The stack takes its name from the start its pull
  requests' titles share. Each pull request then shows only the rest of its title, so rows are shorter and easier to
  tell apart." (round 4: the owner picked this over a first rewrite, "A stack is named once, …", still cryptic).

The owner accepted the design with this text (2026-12-07). Open choices taken as recommended: Pull requests takes
section key 5 and the keys after it move up by one; the phone preview's stack is built from the phone's rows.

## Round 5 · implementation

Built on `feat/stack-title-separator-setting`: every entry above is ticked except round 1's Example and Try a title,
which round 2 replaced with the Preview before anything was built. D4 in `docs/design/stacked-prs/DECISIONS.md` records
the setting and its splitting rule. Where the build differs from the drawing, for the design to catch up:

- [x] Preview on a computer (T32–T35, T38): the stack has no rail beside its rows (a list draws the rail only under an
  issue), and its sentence reads "#1287 waiting for review", as `StackRow` words it.
- [x] Preview on a phone (MB278): its rows are the phone list's (`↳ #1286 Store edits locally`, no review status), built
  from `StackRow` and `ItemRow`, which take the phone layout themselves.
- [x] MB278: "Add a separator" opens its field inline in the separators group, not above the keyboard.
- [x] T37, T38: the select follows its label's width rather than aligning with Commit email's selects. Its side note
  while following reads "names stacks from title prefixes before — or –, as in Settings", or "doesn't split titles, as
  in Settings" when Settings has the convention off: that state is not drawn.
- [x] MB279: the "This repository's own" state (the separators and preview open below the choices) is not drawn.
- [x] Stack titles / Add field · error (`RkywR`): only the spaces-only and duplicate errors are drawn; the build also
  says "Too long. A separator has at most 10 characters.", "A line break. Titles have none, so it would never split
  one." and "The list is full. Remove a separator to add another; it holds up to 8."

## Round 6 · agent brief, the drawing follows the build

Asked (`.context/stack-title-convention-brief-5.md`): bring the drawing in line with round 5. Done, so round 5's entries
are ticked.

- [x] Stack titles / Preview (`mQQBn`): rail `hITK2` deleted, rows `hWQLy`, `f6jCZ1` in `Stack rows` (`C9tEHw`); the
  sentence (`DuTO4/k6THbK/uYfBa`) "#1287 waiting for review"; title overrides of `o3IuFg`, `AzJzw`, `B0bDxD` restored.
- [x] Stack titles / Preview · phone (`ByFjq`): the rows' status (`H8CEt`) hidden.
- [x] Settings / Commit email row · label fits (`t3Y3D4`): new, `q6Tox` with the label as wide as its text; T37's row
  `iLuFD` → `P0r3u`, T38's `nEvpn` → `BYDpn`.
- [x] MB280 · A repository's settings · Stacked pull requests · its own (`ZyOv4`): new, after MB279.
- [x] Captions: MB278 (`hN4Bi`), MB279 (`RMnAR`), T36 (`ybnNW`, every error), T37 (`Ytscx`).

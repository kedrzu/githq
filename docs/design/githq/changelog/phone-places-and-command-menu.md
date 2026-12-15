# Phone places panel and command menu

Fixes from the owner's use of the iPhone app: the places panel's foot clears the home indicator, an expanded place's
rows lose their guide line, the command line sits lower and narrower on a phone with a home indicator, and the command
menu opens with the keyboard up, reads top-down, drops the part chip, and has a round filled ×. Decision:
`docs/design/mobile/DECISIONS.md#d54`. Base: `ba5be5be`.

## Round 1 · agent brief

Asked (`.context/phone-places-and-command-menu-brief.md`, not committed): the six changes the owner described, in the
`App · Mobile` components so every screen follows, and one new screen of the menu over the keyboard. Changed: the
components below and one new screen, MB282. Two departures from the brief: the drawn command line was already 54 px tall
(the code's is 48, a difference from before this round, left as it was), and the existing `Phone / Keyboard` grew to
291 px instead of a new block being drawn, which changes MB41 too.

The entries are ticked because the same PR builds them.

- [x] `Phone / Places account` (`T9SeJV`): bottom padding 0 → 34, the account row ending 34 px above the screen's
  bottom; its `Home indicator` (`XhlVm`) in-flow → absolute at y 82, 390 wide. Reaches the panels (`zikRv`, `crSUU`,
  `UBTsr`, `bPX1Y`, `LGMJ4`) and MB270, MB271.
- [x] `Phone / Place row · sub-row` (`i27xk`): its `Guide` line (`qAyJ9`) hidden. Reaches `oHde3`, MB270, MB271.
- [x] `Phone / Command line dock` (`RGShR`) and `Phone / Command line dock · item` (`D7Os7W`): padding [20,12,0,12] →
  [20,24,20,24], the home indicator (`J1tNF6`, `RUfMS`) in-flow → absolute: the line 20 px above the screen's bottom
  and 24 px from its sides. Reaches MB78, MB80, MB81, MB82 and `Xm35X`.
- [x] New `Phone / Command line dock · in a browser` (`qUSrw`), an instance of `RGShR` with padding [20,12,0,12] and no
  home indicator; MB83 (`Vx0VY`): its `Command line` (`LSK2h`) → an instance of it (`PuIzF`), keeping 12 px.
- [x] `Phone / Command input` (`llbOW`) and `· typing` (`wBBj9`): × `Phone / Corner button` (`APSUW`, `qdp7J`) → the new
  `Phone / Close button · filled` (`pJR4S`): a 44 px target holding a 32 px circle (`$bg-3`, 1 px `$border-2`) with an
  18 px × in `$fg`. The line was already 56 px.
- [x] `Phone / Command sheet / List · parts nearest` (`V06xmv`): the part chip in its input (`R9SxoV/l7jqhq`) hidden.
  Reaches MB39 and `Vpa24`; the item's crumbs stay.
- [x] New `Phone / Command result · highlighted` (`FsntW`), an instance of `i6jhQ` with the `$sel` fill.
- [x] The results of `Phone / Command sheet / Item · from below` (`X22xHU` in `vTKkt`), `List · parts nearest`
  (`hzHgW` in `V06xmv`) and `Typing · from below` (`qGMFK` in `DQLPC`): groups and rows in the computer's order,
  `justifyContent` end → start, padding [0,0,4,0] → [4,0,0,0], the first row highlighted (`IDOyF` → `lYkTj`, `gFy1t`
  → `zjCBM`, `z1b6Hb` → `WWJGD`); `Vpa24`'s overrides moved from `gFy1t` to `zjCBM`.
- [x] `Phone / Keyboard` (`qEkWs`): new `Row globe and dictation` (`HGzpP`), height 250 → 291.
- [x] New `Phone / Command sheet / List · over the keyboard` (`wCPnZ`), an instance of `V06xmv` filling the height, no
  home indicator; new slot `Slot · MB282 · The command menu over the keyboard` (`pTWOR`) beside MB39: 95 px under the
  top (status bar and top bar), the sheet, the keyboard with no ∧ ∨ ✓ bar.
- [x] MB38 (`OfTE8`, `sr7OE`), MB39 (`XKlUc`, `JzE3o`), MB40 (`HHXjn`, `wFBJ5`), MB41 (`Lajzp`, `rZvRY`): titles
  "Rises from below, no keyboard · …" → "Rises from below · …"; captions of MB38 (`zvXh6`), MB39 (`C5ey3`), MB41
  (`bb8rC`) rewritten for the top-down order and the keyboard.

## Round 2 · agent brief

Asked (`.context/phone-command-menu-keyboard-brief.md`, not committed; decision
`docs/design/mobile/DECISIONS.md#d55`): the command line names no part, a chip only counting a selection; with the
keyboard up the command menu's sheet runs on under the keyboard to the screen's bottom, the field on the keyboard's
top. Changed: one component's chip, the selecting instances keeping it, the over-the-keyboard sheet and MB282.

The entries are ticked because the same PR builds them.

- [x] `Phone / Command line` (`MNfd1`): its part chip `Where` (`I8SGfR`) hidden. Reaches every list's command line
  (MB78, MB80–MB83 and the rest).
- [x] The selecting command lines (`y2oZp`, `xpeEL`, `t5zS4I`, `h9BDOc`): `s3BoH2/I8SGfR` shown again, keeping
  "3 selected" / "1 selected".
- [x] `Phone / Command sheet / List · over the keyboard` (`wCPnZ`): bottom padding 0 → 291 (the keyboard's height), so
  the `$bg-2` sheet runs to the screen's bottom with the field ending on the keyboard's top.
- [x] MB282 (`kzNTj`): the sheet (`JfhQr`) fills down to the screen's bottom; `Keyboard` (`ND95q`) in-flow → absolute
  at y 553, drawn over the sheet. Caption (`e5277g`) mentions the sheet running on under the keyboard.

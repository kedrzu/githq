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

- [ ] Components · Settings (`q9BSr`): new group `Stack titles` (`arHnH`); width 7607 → 8255.
- [ ] Stack titles / Separator (`DaGnY`), `· focus` (`g8hJJ`), `· last` (`A62MC`, remove dimmed): new, a separator
  chip with its name and ×; spaces shown as `·`.
- [ ] Stack titles / Add field (`EuCwA`), `· error` (`RkywR`): new, the field that adds a separator, ↵ Add, Esc Cancel.
- [ ] Stack titles / Example (`QxzUM`): new, the title with the stack part in the accent and the separator marked,
  then "In githq" as a small stack entry with two rows.
- [ ] Stack titles / Try a title (`E7u53c`), `· no split` (`qtJGc`): new, the field and its live result.
- [ ] Stack titles / Separators (`SgBJH`): new, the chips, Add separator, Restore — and –.
- [ ] Stack titles / Settings (`AQZaW`), `· off` (`DnXgA`): new, the switch card, example, separators, try field.
- [ ] Settings / Sections column (`Hx88c`): new item `Section Pull requests` (`ySXLB`) after Code review, icon
  git-pull-request, key 5; keys after it 5→6 Privacy (`nTco9`), 6→7 Sync (`L2bl9`), 7→8 Account (`as5l2`), 8→9
  Updates (`NJNWb`). Reaches every instance of the column.
- [ ] Phone / Settings / Sections (`m35OG`): new row `Pull requests` (`UAujF`), value "— –" or "Off", in How githq
  behaves; reaches MB146.
- [ ] App · Settings (`i3VkT`): new `Group header` (`sM8Mh`) and `Row of screens` (`bRSTr`) at the end, with T32 ·
  Settings · Pull requests (`oAora`), T33 · Custom separators (`xeU80`), T34 · A title that does not split (`N9I15M`),
  T35 · Off (`G1Psa2`), T36 · Adding a separator, rejected (`j40PH`, tooltip `vnO1n`), T37 · Stacked pull requests ·
  same as in Settings (`pM0mf`, block `OBQ6u`), T38 · Stacked pull requests · this repository's own (`CBLYZ`, block
  `e4KiA`); T37 and T38 are T24 with the block after Commit email.
- [ ] App · Mobile (`jy6bO`): MB278 · Settings · Pull requests (`op7t8`) after MB159 in row `H87JO`; MB279 · A
  repository's settings · Stacked pull requests (`I8NY5`) after MB152 in row `RFmyG` (two choice rows; following drawn).

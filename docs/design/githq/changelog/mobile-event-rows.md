# Mobile event rows

On a phone, an event in an item's activity (a label added, a title changed, a push) reads as one sentence: avatar,
login, what was done and the time flow like prose, and wrapped lines go back to the line's left edge instead of
wrapping inside a narrow column right of the login. Base: `4329af25`.

## Round 1 · agent brief

Asked: two variants of how an event reads on a phone (one flowing sentence, recommended; who on top and what below),
the narrow event and push components changed to a flowing line, the old title struck through in a title change.

Changed: a new row component carries one line of the sentence; the narrow event and push are built from those rows,
and a stacked event serves Variant B. Pen has no styled runs inside one text node, and its renderer ignores
`strikethrough`, so the sentence is drawn as rows of runs, each row breaking at a word, and the strike is a 1 px
line over the old title's run. The code renders the event as one inline paragraph with styled spans and
`text-decoration: line-through`; the rows are only how the drawing gets there.

- [ ] Activity / Event line (`WvvzD`): new component in `The thread` › Parts: one line of an event sentence as runs
  side by side, 4 px apart: Avatar, Who (`$fg` 500), What (`$fg-2`), Old (`$fg-dim`, struck through), Mid
  (`$fg-2`), New (`$fg`), Label, Ref (`$accent` 500), More (`$fg-2`), When (`$fg-dim` 12). Instances show or hide
  runs and set their text.
- [ ] Activity / Event · no gutter (`W3NY8`): its Line (avatar, Who, What, Label, Ref, More, When side by side, What
  wrapping in its own column) → `Sentence` (`uWr7k`), six `Activity / Event line` rows; row 1 starts with the
  avatar and login, rows 2–6 start at the line's left edge and are hidden by default. Badge at 2 px from the
  cards' edge, unchanged.
- [ ] Activity / Push · no gutter (`dsBwi`): its head line → `Sentence` (`B1oOa`), two `Activity / Event line` rows,
  same as the event.
- [ ] Activity / Event · stacked (`cFiBa`): new component, Variant B only: the badge, then a head row (avatar, login,
  time) and the sentence of what was done in up to six rows below it, the full width of the line column.
- [ ] The phone threads in `The thread` › Threads (`vqPmI`), `Phone / Thread · pull request` (`S2bNY`) among them: their
  narrow events and pushes re-pointed at the new rows, same content (`M9NRv`, `gC1B0`, `iWOgf`, `RGHCX`,
  `RHsSB`, `mbYbz`, `cSkuh`, `Dmz69`, `Dkwrr`, `tFzVk`).
- [ ] In line with the desktop on a phone (`GpTuZ`): new amber `Variants · How an event reads on a phone`
  (`RS1gt`) after the summary row, with `MB281 · Variant A · One flowing sentence` (`t4CFL1`, recommended) and
  `MB282 · Variant B · Who on top, what below` (`CXhvP`). Each is a phone pull request scrolled to its thread: a
  comment, a long title change (old title struck through in `$fg-dim`, new in `$fg`), a push of one commit with a
  long subject, a burst event (ready for review and a review request), a one-line `added bug`, a comment.

Left open:

- The commit row (`Activity / Commit`, `pbG2Y`) doesn't wrap: a long commit subject runs past the phone's edge in
  both variants. Out of this round's scope; the captions say so.
- The wide `Activity / Event` (`umLcQ`) has the same structure (separate Who, What, More, When side by side) and
  would wrap a long What the same way; not changed in this round.

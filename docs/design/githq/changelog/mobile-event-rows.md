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

- [x] Activity / Event line (`WvvzD`): new component in `The thread` › Parts: one line of an event sentence as runs
  side by side, 4 px apart: Avatar, Who (`$fg` 500), What (`$fg-2`), Old (`$fg-dim`, struck through), Mid
  (`$fg-2`), New (`$fg`), Label, Ref (`$accent` 500), More (`$fg-2`), When (`$fg-dim` 12). Instances show or hide
  runs and set their text.
- [x] Activity / Event · no gutter (`W3NY8`): its Line (avatar, Who, What, Label, Ref, More, When side by side, What
  wrapping in its own column) → `Sentence` (`uWr7k`), six `Activity / Event line` rows; row 1 starts with the
  avatar and login, rows 2–6 start at the line's left edge and are hidden by default. Badge at 2 px from the
  cards' edge, unchanged.
- [x] Activity / Push · no gutter (`dsBwi`): its head line → `Sentence` (`B1oOa`), two `Activity / Event line` rows,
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

## Round 2 · agent brief

Asked: settle the question on the owner's pick of Variant A (one flowing sentence), and make the commit row wrap a
long subject as the app does.

Changed: Variant B and its component are gone and MB281 stands as a settled screen. The commit row's subject now
fills the width left after the icon, CI mark and hash and wraps; the icon, CI mark and hash stay on its first line.
On the desktop the commit row keeps hugging its subject (corrected in round 3).

- [ ] `Slot · MB282 · Variant B · Who on top, what below` (`l0ZvTi`) with `MB282` (`CXhvP`): deleted.
- [ ] Activity / Event · stacked (`cFiBa`): deleted (only MB282 used it).
- [ ] In line with the desktop on a phone (`GpTuZ`): `Slot · MB281 …` (`yIDhM`) moved out of the Variants frame
  into its place, after the summary row; `Variants · How an event reads on a phone` (`RS1gt`) deleted. No amber left.
- [ ] Slot (`yIDhM`), screen (`t4CFL1`), caption title (`B5hb6L`): `MB281 · Variant A · One flowing sentence` →
  `MB281 · One flowing sentence`; caption note (`aFknZ`): "Recommended." and the note on the unwrapped commit
  dropped, a sentence on the wrapping commit subject added.
- [x] Activity / Commit (`pbG2Y`): Icon (`G1dNHh`) and CI (`GhMha`) height 14 / 13 → 18, so they centre on the first
  line; Hash (`X0yIB0`) line height default → 1.57 (18 px, the first line's height). Message (`M39SI`) still hugs its
  text (round 3). Reaches every push, desktop and phone.

## Round 3 · agent brief

Asked: round 2's wrapping subject pinned the CI mark and hash to the desktop row's far right edge; bring them back
after the subject there and keep the phone's long subject wrapping.

Changed: Pen has no max width for a text that hugs, so one component can't hug a short subject and wrap a long one; a
narrow variant wraps instead, used only by the phone push.

- [x] Activity / Commit · narrow (`lgjph`): new component in `The thread` › Shared, an instance of `Activity / Commit`
  (`pbG2Y`) whose Message (`M39SI`) is `fixed-width`, `fill_container` (wraps in the width left).
- [x] Activity / Push · no gutter (`dsBwi`): its three commits (`b1Q2dt`, `UPp5m`, `ddvDC`, inherited from
  `Activity / Push`) → `Activity / Commit · narrow` (`N2vR4e`, `Qv0Zw`, `JyCNM`), same content.
- [ ] The phone pushes (`Dmz69`, `Dkwrr`, `tFzVk`, and `zH7vO` in MB281's thread `tl2OV`): commit overrides re-pointed
  at the new ids, same content.

## Round 4 · implementation

Built MB281 in the app (`ItemThreadEvent`, `ItemThreadPush`, the `item-thread-badge-row` mixin): an event's and a
push's head line are one paragraph of inline runs, and a thread narrower than 480 px puts the badge 2 px from the
cards' edge. The commit row already wrapped as round 3 draws it. Ticked above: `WvvzD`, `W3NY8`, `dsBwi`, `pbG2Y`,
`lgjph` and the push's commits. Left unticked: the deletions, renames and the phone screens' content, which have
nothing to build.

Forced by: nothing; the copy of a title change dropped its curly quotes, since the old title is struck through and the
new one bright, as drawn.

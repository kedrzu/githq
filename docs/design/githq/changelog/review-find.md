# Code review: find in the diff

The diff is a virtual list, so the browser's own find misses lines off screen. ⌘F opens a find bar like VS Code's,
floating at the top right of the diff over the code: every match in the diff's shown lines is marked in the code, the
current one stronger, and ↵ ⇧↵, ⌘G ⇧⌘G or F3 ⇧F3 walk them, the line cursor (D44) landing on each match's row. Spec:
PR #292. Approved by the owner on 2026-11-14: D47 in `docs/design/code-review/DECISIONS.md`.
Base: `7333c8bd`.

## Round 1 · agent in the app, from the brief

Asked (`.context/review-find-brief.md`): the bar with matches marked and one current, the three toggles on, still
searching, no results, invalid pattern, too slow, unified; CR29's keys. Changed: three variables, two new component
families, seven screens in a new group "Find in the diff" in App · Code review (`CEDLB`), CR29.

- [x] Variables: new `find-match` `#E3B3413D`, `find-match-current` `#E3B34175`, `find-match-outline` `#F2CC60`.
  Marks keep the syntax colour of what they cover on context, added and deleted lines.
- [x] Components · Code review › Diff parts (`TiIVN`): new frame "Find marks" (`H3xnU`) with `Diff / Find mark`
  (`jtxWW`: 16 px high, radius 3, `$find-match`, no padding, the text `eWWS6` in `$mono` 12 taking the syntax colour)
  and `Diff / Find mark · current` (`y6jJX`: `$find-match-current`, 1 px inner `$find-match-outline`), plus a sample
  "Over syntax colours" (`kExbt`): marks over a comment, a function name, a string and properties on context, changed,
  deleted and added split rows.
- [x] Components · Code review › Chrome parts (`q7guFW`): new frame "Find bar" (`bpIbv`) with `Review / Find bar`
  (`iWL1w`): a card in `$bg-3`, 1 px `$border-2`, radius 8, shadow 0 6 20 `#00000080`, padding 5, gap 4; the field
  (`JtOla`) in the file filter's look (300 × 26, `$bg-2`, `$control-border`, radius 6) holding the search icon, the
  query in `$mono` 12 with the caret, and three `Review / Toggle`s at 20 × 20 as the filter's `.*` (`case-sensitive`
  `n1zkb`, `whole-word` `ypucI`, `regex` `X9kNBh`); the counter (`xiEGC`): position "3 of 128" in `$mono` 12 (`bYtZo`),
  a dim "+" hidden (`h5so0`), a message in `$font` 12 hidden (`b1agyA`); `Button / icon`s `arrow-up` (`l1hPgf`),
  `arrow-down` (`p3Z4G`), `x` (`WASZ7`).
- [x] Find bar states, instances of the base: `· searching` (`b4R8L`, the "+" shown), `· no results` (`xV6g3`, "No
  results" in `$fg-2`, field border `$red-quiet`, ↑ ↓ at 0.4), `· invalid pattern` (`jjhPD`, `.*` on, query and field
  border `$red`, "Invalid regular expression" in `$red`, ↑ ↓ at 0.4), `· too slow` (`IxL6A`, `.*` on, field border
  `$red-quiet`, "Pattern too slow" in `$red`, ↑ ↓ at 0.4, no count). A toggle on uses `Review / Toggle · on`'s look.
- [x] App · Code review (`CEDLB`): new group "Find in the diff" (`woSqk`), rows `j3lUuj` and `HagYL`, each screen a
  copy of the line cursor screens with the bar 24 px from the diff's right edge, 8 px from its top, and the code in
  syntax-coloured spans:
  - CR137 (`X56AE`) matches marked, one current: `review`, "3 of 128", marks in a comment on both halves of a context
    line (one match), in `needsReview` on a deleted half, `this.review` on the current added half (the cursor's row,
    line 46) and in a string; a context line counts once.
  - CR138 (`iBbgd`) Match Case, Whole Word and Regex on: `fo+\b`, "1 of 12"; `foo` marked, `Foo`, `food`, `for` not.
  - CR139 (`D1RJK`) still searching: "3 of 128+", the "+" dim; engine.test.ts still loading rows. Chosen over a
    spinner: the grey bars already say what is loading. The same "+" marks a line that hit the cap of 1000 marks.
  - CR140 (`TGd0A`) no results: `zzz`, no marks, the cursor stays.
  - CR141 (`CsmqY`) invalid pattern: `(foo` with Regex on, as CR28's invalid filter.
  - CR142 (`P8qDC`) too slow: `(a+)+$`, stopped past a time budget, no count, no marks.
  - CR143 (`C5Zew`) unified, a copy of CR123: "5 of 128", the current match on the added line 46; CR123's threads
    left out of the copy.
- [x] CR29 keys sheet (`GOlGu`): new column "Finding" (`d8lKcb`): ⌘F "Find in the diff", ⌘G ⇧⌘G "Next and previous
  match", F3 ⇧F3 "The same, with function keys", ↵ ⇧↵ "The same, in the find field", Esc "Close the bar, in the
  field"; the sheet (`upmZG`) 840 → 1120 px wide, x 300 → 160; caption (`V0GWA`) gains a sentence on find, and notes
  that ⌘G stays Suggest a change inside a comment box.
- [x] Layout: `CEDLB` grew 2244 px; every top-level frame from the menus row down moved down as much.

## Round 2 · implementation

Forced by: `styles/tokens.test.ts` and axe on the `ReviewDiffRow` marked stories. `#E3B341` at 24% and 46% took the
comment colour over an added line to 3.3:1 and 2:1. The owner chose a darker amber (2026-11-14).

- [x] Variable `find-match`: `#E3B3413D` → `#BB800914` (8%).
- [x] Variable `find-match-current`: `#E3B34175` → `#BB800924` (14%); `find-match-outline` unchanged.

## Round 3 · implementation

Forced by: axe's target-size rule (WCAG 2.5.8) on the `ReviewFindBar` stories: toggles 1 px apart fail it.

- [x] `Review / Find bar` (`iWL1w`): the gap between the three toggles 1 → 4 px (built; frame `Toggles` `M4y1z` updated).

## Round 4 · implementation

Forced by: the app's shared popover shadow and a state the design didn't draw.

- [x] `Review / Find bar` (`iWL1w`): the built bar uses the app's `$shadow-popover` (0 8 24 at 40%) instead of the
  frame's 0 6 20 `#00000080`; the difference is too small to redraw.
- [x] No matches while files are still read: the counter says "No results yet" (not drawn; the "+" of CR139 needs a
  count to follow).

## Round 5 · owner, built at once

Asked: "a light amber ring is fine, with a little room, reaching slightly past the word": a match at 8% was hardly seen
on an added line. The ring is drawn outside the word, so no text moves (D7); at 60% it keeps 3:1 on every line's colour
(`tokens.test.ts`), 40% did not.

- [x] Variable `find-match-ring`: new, `#D2992299`.
- [x] `Diff / Find mark` (`jtxWW`): padding `[0, -2]`, no fill; new `Fill` (`PtqIh`), fill `$find-match` reaching 2 px
  past the word, radius 4, 1 px ring `$find-match-ring` outside.
- [x] `Diff / Find mark · current` (`y6jJX`): the same geometry, `Fill` in `$find-match-current` with its ring
  `$find-match-outline` (was a 1 px inner stroke on the mark).

## Round 6 · agent brief

Asked (`.context/review-find-files-brief.md`): the find mark read as a thick ring cut by the neighbouring rows; and the
file list says nothing about where the query hits. Changed: both mark components; a hidden match count on the file
row; two new file row states; four variants of the file list during a search.

- [x] `Diff / Find mark` (`jtxWW`): height 16 → 18, padding `[0, -2]` → `[0, -3]`; `Fill` (`PtqIh`) padding 2 →
  `[0, 3]`, height 18, radius 4 → 3, ring 1 px outer → inner. One 1 px ring 3 px from the word's sides, inside its
  20 px line on every side; the text keeps its place (D7). `Diff / Find mark · current` (`y6jJX`) follows (its
  `$find-match-outline` ring and `$find-match-current` fill unchanged). Checked on `kExbt`, CR137, CR138, CR143.
- [x] `Review / File row` (`M1pbc`): new hidden `Matches` (`bgvWV`) after `Threads`: lucide `search` 11 px
  (`IFGKp`) and the count in `$mono` 10.5 (`qCDf4`), both `$amber`, gap 3. Hidden, so no other screen changes.
- [x] File rows (`o5ZH29`): new `Review / File row · matches` (`XqqEx`, `Matches` shown) and `· no matches`
  (`urFnE`, opacity 0.5). Used by no screen until a variant is picked.
- [x] App · Code review (`CEDLB`): new amber `Variants · How the file list shows the files with matches` (`Qd8hX`)
  after row `HagYL`, four copies of CR137 with counts on engine.ts 9, engine.test.ts 4, sync.md 2, client.ts 1;
  bun.lock collapsed, no count. The folders e2e, e2e/fixtures, public/*, src/api/generated, src/components, src/db*,
  src/hooks, src/i18n, src/pages/settings, src/styles and src/utils hidden in the copies so src/sync fits:
  - CR196 (`mXBIs`) Variant A, recommended: rows and folders without matches at 50% opacity. Below AA while the bar
    is open (said in the caption); `$fg-dim` kept AA but hardly read as dimmed beside the grey viewed rows.
  - CR197 (`W46ZF`) Variant B: names of files with matches in `$amber` (5.5:1 on the current row).
  - CR198 (`clUXb`) Variant C: 2 px `$amber` left stroke and a `#D299221A` tint on rows with matches;
    engine.test.ts and index.ts selected, the selection bar "2 files selected".
  - CR199 (`ns5fb`) Variant D: the count only.
- [x] Layout: `CEDLB` grew 1086 px; every top-level frame from the menus row down moved 40 px down (the gap to it was
  1160).

## Round 7 · owner's pick

Asked (`.context/review-find-files-brief-2.md`): Variant A (CR196) chosen; a viewed file with matches shown in full
white like the rest; the match count before the thread count; the dimmed rows' contrast accepted.

- [x] App · Code review (`CEDLB`): deleted CR197 (`W46ZF`), CR198 (`clUXb`), CR199 (`ns5fb`) and the amber
  `Variants · How the file list shows the files with matches` (`Qd8hX`); their codes are not reused.
- [x] CR196 (`mXBIs`, screen `bYj0H`): moved into the find row `j3lUuj` after CR139; renamed `Slot · CR196 · Find: the
  files with matches` / `CR196 · Find: the files with matches`, caption title (`uNHdC`) to match. Caption (`PsLWp`)
  rewritten: no "recommended" or variant wording, the viewed-with-matches rule, and the dimmed rows (about 3:1) as an
  accepted exception to AA.
- [x] CR196 file list (`nWBoz`): architecture.md (`KJNcN`, viewed) no longer dimmed, name `$fg-2` → `$fg`, eye kept,
  1 match shown; e2e.yml (`xVVae`, viewed, no matches) stays dimmed.
- [x] `Review / File row` (`M1pbc`): `Matches` (`bgvWV`) moved before `Threads` (`oUA6s`): reads `⌕ 9  ▭ 2`
  (engine.ts) and `⌕ 1  ▭ 2` (client.ts). Hidden by default, so no other screen changes.
- [x] `Review / File row · matches` (`XqqEx`): name explicitly `$fg`. Kept, with `· no matches` (`urFnE`): they draw
  CR196's two states (CR196 itself overrides its list instance rather than instancing them; none of the deleted
  variants used them).
- [x] File rows (`o5ZH29`): new `Review / File row · viewed, matches` (`IGBcd`), an instance of `· viewed` with the
  name `$fg` and `Matches` shown: the matched look whatever the viewed state.
- [x] Layout: `CEDLB` shrank 1086 px; every top-level frame below its row moved 1086 px up (gap back to 1200).
- [x] CR196 file list (`nWBoz`): architecture.md (`KJNcN`) still sat at the dimmed rows' 50% opacity, so its name read
  grey; opacity 0.5 → 1, now full white like sync.md, eye kept. `Review / File row · viewed, matches` (`IGBcd`) has
  no opacity of its own and needed no change.

Exception, accepted by the owner: while the find bar is open, the rows without matches sit at 50% opacity, below AA;
they say "not what you search for".

## Round 8 · implementation

Forced by: the build (`DiffCode.vue`) keeps the fill under the word only, with about 2 px of empty room before the 1 px
ring, as amended D47 says and the owner asked in #435; the `ReviewDiffRow` ring tests hold the ring whole inside its
line. Round 6 drew the fill reaching the ring. Brief: `.context/review-find-mark-brief.md`.

- [x] `Diff / Find mark` (`jtxWW`): new `Ring` (`RwlBc`) between the mark and `Fill`: no fill, 1 px inner stroke
  `$find-match-ring`, radius 3, height 18, padding `[1, 3]`. `Fill` (`PtqIh`) moved into it: stroke removed, padding
  `[0, 3]` → none, height 18 → 16, radius 3 → 1; the fill spans the word only, 2 px of empty room before the ring.
  `jtxWW` keeps padding `[0, -3]`, so the text keeps its place (D7).
- [x] `Diff / Find mark · current` (`y6jJX`): ring `$find-match-outline` now on `RwlBc`, fill `$find-match-current` on
  `PtqIh`; the old stroke override on `PtqIh` neutralised with stroke width 0. Checked on `kExbt` and CR137 (`X56AE`):
  every ring whole inside its line.

# Run failure reasons and visible run actions

A job GitHub fails before it starts (no steps, no log) shows the reason GitHub gives in its check-run annotations, and
re-running or cancelling a run gets explicit buttons on every surface that shows a run, not only the command menu
(changes actions D15; still no single key, D10). Base: `bc001350`.

## Round 1 · agent brief

Asked (`.context/run-actions-brief.md`, not committed): annotations above a job's log and in the never-started state;
re-run and cancel buttons on the run page and panel, in a job's pane, on run rows and on a PR's failing check rows; two
placements of the run's actions.
Changed: four new rows of screens in App · Workflows below `WKSWz`, a new component group; no existing screen or shared
component touched.

- [x] Components · Workflows (`olSuI`): new group `Run annotations and actions` (`Q4M6e`): `Workflow / Annotation`
  (`J85tTh`) and `· warning` (`s35rd6`), `Workflow / Annotations` (`usALV`) and `· capped` (`J92oy`), `Workflow / Run
  actions` (`Q6eXIL`) with `· running` (`wwiOQ`) and `· passed` (`Zuk2P`), `Workflow / Run row · hovered, action`
  (`zFW6B`) and `· selected, action` (`Jx7Uj`).
- [ ] App · Workflows (`IEyTW`): new `Variants · Where a run's actions sit` (`wf6zd`): `W55 · Variant A · In the run
  summary` (`K0TpGE`), `W56 · Variant B · In the header toolbar` (`qknCi`). Superseded by round 2's layout variants.
- [ ] App · Workflows (`IEyTW`): new `W57 · A job GitHub never started, with its reason` (`S32Ns`), `W58 · A failed
  job's annotations above its log` (`f98P8`), `W59 · The re-run split button, open` (`KYbxW`), `W60 · A running run`
  (`MIow3`), `W61 · A passed run` (`tbQpn`), `W62 · Without write access` (`ZYp92`), `W65 · Many annotations, capped`
  (`DMByo`).
- [x] App · Workflows (`IEyTW`): new `W63 · A workflow's runs, with a row action` (`LJ3d5`).
- [x] App · Workflows (`IEyTW`): new `W64 · A pull request's failing check, re-run from its row` (`kx0Bv`).

## Round 2 · owner feedback, agent brief

Asked: the owner, on W55's run summary: the summary and actions belong in the underused left column; the run view's
structure and the summary line's hierarchy are weak (event, branch and pull request indistinguishable, no link to the
pull request). Brief `.context/run-view-structure-brief.md`: three layout variants, each on a page (the never-started
job) and in the panel (a pull request's run with a log); fix the tooltips of W63 and W64.
Changed: a new amber variants frame below W63–W65, a new component group, two tooltips moved. W55–W62 and W65 left as
they are, to be redrawn once a layout is picked.

- [ ] Components · Workflows (`olSuI`): new group `Run view layout` (`F9KT4J`): `Workflow / Run head` (`M5IHUv`: the
  commit's or pull request's title, the workflow and run number, a state pill with how long it took and when),
  `Workflow / Run facts` (`dx4Pl`: labelled rows from `Workflow / Property` for workflow with its file, event, branch,
  pull request, commit, who started it, attempt; pull request and attempt hidden) and `· pull request` (`ZUiGo`),
  `Workflow / Run facts · compact` (`YhYK0`: the same facts as icon lines, no labels) and `· compact, pull request`
  (`o2qRVR`), `Workflow / Job tab` (`TdXzf`) and `· current` (`GYruH`).
- [ ] App · Workflows (`IEyTW`): new `Variants · How a run's view is laid out` (`axPf1`), one row per variant:
  - A, recommended: `W66 · Variant A · The run in one column, full page` (`n8We6n`) and `W67 · … in the panel`
    (`tjwBT`). The left column holds the head, the labelled facts, the run's actions and the jobs with the selected
    job's steps; the right side is only the selected job.
  - B: `W68 · Variant B · Jobs only, steps in the log, full page` (`s7yk65`) and `W69 · … in the panel` (`h8dU2u`).
    The facts as icon lines, the jobs without steps; the steps become the log's folds.
  - C: `W70 · Variant C · A run sidebar, jobs as tabs, full page` (`nbcdi`) and `W71 · … in the panel` (`WTTeV`). The
    left column holds only the head, the facts and the actions; the jobs become tabs above the job, overflowing into
    "3 more ▾".
  - In all six the run summary line and the actions bar across the pane are gone, and the toolbar's breadcrumb reads
    repository / workflow, then the run number, with no state icon.
- [x] W63 (`LJ3d5`): tooltip `Re-run failed jobs` (`QeTxk`) moved from over run #4822 to beside the hovered row's
  (#4821) button.
- [x] W64 (`kx0Bv`): tooltip `Re-run job` (`bhYOI`) moved from beside the Vercel row to beside the hovered
  `ci / e2e (chromium)` row's button.

## Round 3 · owner feedback, agent brief

Asked: the owner picked Variant A (the run in one column) with one change: the facts must not be a two-column table,
each value sits right after its label. Brief `.context/run-view-round3-brief.md`: settle the variants, redraw round 1's
run screens in the chosen layout.
Changed: the facts became inline lines through a new component; Variants B and C, round 1's actions variants and their
components deleted; W66 and W67 in a normal row; W57–W62 and W65 redrawn (W63 and W64 untouched).

- [x] Run view layout (`F9KT4J`): new `Workflow / Run fact` (`X60HZV`): a muted label, 6 px, then its value (icon and
  text, then a muted detail that wraps under itself), one fact per line, no aligned value column.
- [x] `Workflow / Run facts` (`dx4Pl`): rows of `Workflow / Property` (label in a 128 px column, value to its right)
  → instances of `Workflow / Run fact`, same order and icons: Workflow (`jJiMT`, `ci.yml` muted after the name on the
  same line), Event (`UBSZN`), Branch (`AbnJb`), Pull request (`HIZ4i`, hidden; `#482` then the title in `$fg`,
  wrapping under itself), Commit (`ijZg6`), Started by (`OCbKU`), Attempt (`h6tTa9`, hidden); top padding 2 → 0.
- [x] `Workflow / Run facts · pull request` (`ZUiGo`): its overrides moved onto the new rows, same content.
- [ ] Deleted `Workflow / Run facts · compact` (`YhYK0`), `· compact, pull request` (`o2qRVR`), `Workflow / Job tab`
  (`TdXzf`) and `· current` (`GYruH`): only Variants B and C used them. `Workflow / Run actions` (`Q6eXIL`), `· running`
  (`wwiOQ`) and `· passed` (`Zuk2P`) stay as the left column's actions.
- [ ] App · Workflows (`IEyTW`): deleted `Variants · Where a run's actions sit` (`wf6zd`) with `W55 · Variant A · In
  the run summary` (`K0TpGE`), `W56 · Variant B · In the header toolbar` (`qknCi`) and their row (`r1M8Vr`).
- [ ] App · Workflows (`IEyTW`): deleted Variant B (`W68` `s7yk65`, `W69` `h8dU2u`) and Variant C (`W70` `nbcdi`, `W71`
  `WTTeV`); the Variant A row (`o6Ykzp`) renamed `Row of screens` and moved out of `Variants · How a run's view is laid
  out` (`axPf1`), which is deleted; the row sits last in the frame, after W63–W65.
- [ ] W66 (`n8We6n`, screen `tLryZ`, caption `W7eod`) and W67 (`tjwBT`, `Xyp8i`, `lZgeZ`): `… · Variant A · The run in
  one column, …` → `W66 · The run in one column, full page` and `W67 · The run in one column, in the panel`. Caption
  notes: W66 (`Q82KU`) loses "Recommended" and the why-A wording and describes the inline facts; W67 (`MM3Vg`) no longer
  points at W58's arrangement.
- [x] W57 (`S32Ns`): screen `zxMlp` → `A6AE7j`, the panel arrangement: collapsed sidebar, kedrzu/leukocyte's Workflows
  section (`Workflow / List pane · narrow` overridden: CI broken and selected, Release and Dependabot Updates passing,
  the other groups hidden), the run view with W66's run column and never-started job. Caption note (`hrWJM`) rewritten,
  caption (`Pgwyi`) 1440 → 1920 wide.
- [x] W58 (`f98P8`): screen `EUrWG` → `cApHZ`, the full page of fitloop/webapp's Deploy #4821 (sidebar with
  fitloop/webapp selected) with W67's run column and log. Caption note (`gwZDR`) rewritten, caption (`dCtpA`) 1920 →
  1440 wide.
- [ ] W59 (`KYbxW`): screen `ULupY` → `A8Sflq`, W66's page with the split button's chevron pressed and `Re-run menu`
  (`i7L2Xt`) open under it, over the top of the jobs. Caption note (`YfZif`) rewritten.
- [x] W60 (`MIow3`): screen `YwpXn` → `Mi47Q`: the head's state an amber `Running` pill with `loader`, then `for 1m
  04s`; facts Deploy, push, main, 4f1c9e2, sofiab, Attempt 2; `Workflow / Run actions · running` (Cancel run) in the
  column; the running jobs (`Dl83S`, from the old screen) and the still-running log. Caption note (`f9oa8`) rewritten.
- [x] W61 (`tbQpn`): screen `mIVi1` (1920) → `DbGOm` (1440): head `Succeeded`, took 3m 54s · 2m ago; facts for #4825 by
  dkim; `Workflow / Run actions · passed` alone; 7 passed jobs; on the right the overview (`Ko5qU`, from the old screen)
  without About this run (the facts say it), its tracks 600 → 520 px and the times right after the tracks instead of at
  the edge. Caption note (`qfpnq`) rewritten, caption (`QefZI`) 1920 → 1440 wide.
- [x] W62 (`ZYp92`): screen `kbTIu` → `cVOeO`, W66 without the run's actions (the jobs follow the facts) and with the
  never-started state's Re-run job hidden. Caption note (`bTOnL`) rewritten.
- [x] W65 (`DMByo`): screen `FwPzv` → `EyOvg`, W67's panel with the capped annotations' log (`eSH0X`, from the old
  screen). Caption note (`b12wl`) rewritten.

## Round 4 · owner decision, agent brief

Asked (`.context/commit-checks-rerun-brief.md`, not committed): the owner wants W64's "Re-run job" on a commit's
checks too, in the commit details; a refusal is said in a toast.
Changed: a new group and row of screens at the end of App · Commits (`DtWFt`), built from W64's row parts, the existing
tooltip, toast and status bar; no shared component or other screen touched. Both screens copy CH65's full screen
(fitloop/webapp, commit `e81c4a2` selected in the graph) rather than CH57's lone panel, so the tooltip and the toast
sit in the window; the commit keeps the pull request the graph shows for it.

- [ ] App · Commits (`DtWFt`): new `Group header` (`bawPg`) `8 · Re-running a commit's failing check`, and `Row of
  screens · Re-running a check` (`j5mmm`) after it, last in the frame.
- [ ] New `CH85 · A failing check re-run from a commit` (`yUylC`, screen `o6raDY`): the commit details (`b36ILs`) say
  `3 failing` of 10, `7 passed` folded; their check list (`X3Kml`, replacing the Facts' `a3Wdhx`) is W64's rows: `ci /
  test (node 20)` failed after 2m 14s, `ci / e2e (chromium)` failed after 6m 02s, hovered (`$bg-2`) with the `Re-run job`
  icon button (`Icon button / sm`, refresh-cw) right after its duration, `Vercel` Deployment has failed with no button;
  `Log ↗` / `Details ↗` at the row's end as before. Tooltip `Re-run job` (`BKpIy`) under the button, its right edge on
  the button's, so it covers neither Log ↗ nor Details ↗ in the 440 px panel.
- [ ] New `CH86 · The re-run refused` (`reMjx`, screen `v1W1IO`): CH85 at rest (no hover, no button) with W4l's toast
  (`ZLQ5J` in `Toasts` `tcimk`, bottom right as in W4l): "ci / e2e (chromium) wasn't re-run: no permission", "GitHub
  refused it: your role in fitloop/webapp can't run workflows. Nothing was started, and the check is still failed.",
  Open on GitHub (O), Dismiss; the status bar's segment red, "Re-run refused by GitHub".

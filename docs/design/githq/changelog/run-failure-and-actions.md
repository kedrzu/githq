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

- [ ] Components · Workflows (`olSuI`): new group `Run annotations and actions` (`Q4M6e`): `Workflow / Annotation`
  (`J85tTh`) and `· warning` (`s35rd6`), `Workflow / Annotations` (`usALV`) and `· capped` (`J92oy`), `Workflow / Run
  actions` (`Q6eXIL`) with `· running` (`wwiOQ`) and `· passed` (`Zuk2P`), `Workflow / Run row · hovered, action`
  (`zFW6B`) and `· selected, action` (`Jx7Uj`).
- [ ] App · Workflows (`IEyTW`): new `Variants · Where a run's actions sit` (`wf6zd`): `W55 · Variant A · In the run
  summary` (`K0TpGE`), `W56 · Variant B · In the header toolbar` (`qknCi`). Superseded by round 2's layout variants.
- [ ] App · Workflows (`IEyTW`): new `W57 · A job GitHub never started, with its reason` (`S32Ns`), `W58 · A failed
  job's annotations above its log` (`f98P8`), `W59 · The re-run split button, open` (`KYbxW`), `W60 · A running run`
  (`MIow3`), `W61 · A passed run` (`tbQpn`), `W62 · Without write access` (`ZYp92`), `W63 · A workflow's runs, with a row
  action` (`LJ3d5`), `W64 · A pull request's failing check, re-run from its row` (`kx0Bv`), `W65 · Many annotations,
  capped` (`DMByo`).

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
- [ ] W63 (`LJ3d5`): tooltip `Re-run failed jobs` (`QeTxk`) moved from over run #4822 to beside the hovered row's
  (#4821) button.
- [ ] W64 (`kx0Bv`): tooltip `Re-run job` (`bhYOI`) moved from beside the Vercel row to beside the hovered
  `ci / e2e (chromium)` row's button.

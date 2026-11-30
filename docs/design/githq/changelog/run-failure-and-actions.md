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

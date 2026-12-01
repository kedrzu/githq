# Decisions

The decisions in force: grepped and re-entered, never read front to back. A heading is the
decision's ID alone, so `DECISIONS.md#d3` keeps resolving after the wording is sharpened. Retired
decisions, the journal and notes from reviews live in [history/](history/).

**Before proposing a change in an area, read the Rejected lines of its decisions and the history
they link to.** Reopening a rejected option is right when its premise changed; repeating it without
knowing it was rejected is not.

## D1

**A workflow is broken for a ref pattern when its latest run on a ref matching that pattern, with a verdict,
failed. Runs that were cancelled or skipped give no verdict.** (2026-11-01, design agent, accepted by the owner when closing the design)

From the 2026-11-01 failure sweep, accepted when closing the design: `failure`, `timed_out` and `startup_failure` count as
failed; `success` as passed; every other conclusion, unknown ones too, gives no verdict. "Latest" is by creation
time. Reading goes back through runs until one has a verdict, so a row of cancelled runs cannot turn a broken
workflow green, and a rebuilt cache gives the same answer. Only workflows in GitHub's current list with state
`active` count, so a deleted one stops counting without ever passing. "Started by a pull request" is decided by the
run's event, not its ref, and `issue_comment` counts as one: GitHub runs it on the default branch whatever the comment
is on, so a bot such as CLA would otherwise light the counters. (2026-11-03, owner) The cost: a real workflow on comments never lights anything.

**In a repository's Workflows section, a workflow whose latest verdict on any ref failed stands under No alerts, whatever
passed later on another ref.** (2026-11-03, owner) A workflow left failing on an abandoned branch stays there until
those runs fall out of what is kept.

**A break is new while it is under 24 hours old and its start is known: a pass is stored before it, or the ref group's
whole history is, fewer runs than one read returns.** (2026-11-03, owner) Otherwise a break two weeks old on a busy
branch would look fresh, while the first failure ever on a tag pattern must not look old.

**Why.** A run is one observation of a workflow, and a workflow can run on many refs: a green run on a feature
branch says nothing about `main`. Grouping by pattern and not by exact ref is what lets a one-shot tag recover.

> **Checked 2026-11-01 (live, `kedrzu/githq`, last 100 runs):** CLA 74 runs (events `issue_comment`,
> `pull_request_target`), 1 failed; Deploy 23 (`push`), 4 failed; Release 3 (`push`), 1 failed. A busy bot
> workflow takes most of a run list, and one page of runs can lose a rarely run workflow.

> **Checked 2026-11-01 (live, same repo):** Release ran on `v0.1.0-rc.1` failure, `v0.1.0-rc.2` cancelled,
> `v0.1.0-rc.3` success. Per exact ref, rc.1 would stay red forever because a tag never runs again; per pattern
> `v*` it recovers at rc.3. Deploy ran on both `main` and `chore/deploy-workflow`.

**Known cost.** Under `release/*`, a pass on `release/1.3` hides a failure on `release/1.2`. Accepted because the
owner's repositories do not keep parallel lines.

> **Checked 2026-11-01 (live, the owner's 24 repositories pushed since May 2026):** none has more than one branch
> starting with `release`.

**Known cost, an accepted exception to "a rebuilt cache gives the same answer".** What a run concluded before a re-run
is known only where the run was already stored. On another computer, or once the copy is rebuilt, a workflow reads green
while a re-run of its failure goes, and a cancelled re-run's remembered failure doesn't return. Accepted because reading
the earlier attempt from GitHub costs a request per re-running workflow, for a narrow window.

**Rejected.**

- A workflow is broken when its latest finished run on any ref failed: a feature branch flips the state of
  `main` ([history](history/DECISIONS.md#d1)).
- One state per exact ref: a tag that failed never recovers.
- A feed of recent failed runs: a failure scrolls away while still broken, and a failure already fixed by a
  later run stays listed.
- The check rollup of the default branch's latest commit: a new green commit hides a broken nightly or deploy.

## D2

**Workflow state is read per repository over REST only: a conditional request on the repository's runs detects a
change, then conditional requests per workflow on `actions/workflows/{id}/runs` read the runs of the refs that
count. Workflows and runs are stored; "broken" is computed from them on read. No new OAuth scope. Polled every 3 minutes while a tab is shown, and at once when the Workflows section or the
cross-repository screen opens.** (2026-11-01, owner for the 3 minutes, design agent for the rest, accepted when closing the design)

**A poll reads four repositories at once, and three of a repository's workflows at once; a repository on screen is
read next, ahead of every one not started yet.** (2026-11-15, owner) At most 12 of the loop's requests are in flight.
Departs from GitHub's advice to "make requests serially instead of concurrently", as
[githq D27](../githq/DECISIONS.md#d27) does for the first download: a 304 is free against the allowance but not in
time, and one request after another a dozen repositories took over a minute.

> **Checked 2026-11-15 (live, the owner's 14 tracked repositories, dev build, a fresh browser):** serial, the first
> read was 125 requests over 75 s (`healedcare/healed` alone 32 s, paging back 3 pages of 30 runs per workflow), about
> 0.5 s each, a 304 too; a poll with nothing changed took about 25 s, and the repository on screen waited for those
> ahead of it in tracking order. With this decision: the first read 127 requests in 13 s, at most 11 in flight; a poll
> after it, 52 requests in 6.3 s; a repository opened while last in tracking order was the first one read. No
> refusal from GitHub.

**Why.** There is no cross-repository listing, and a 304 costs nothing against the primary allowance. REST is the
only API that can see which ref a run was on, and [D1](#d1) needs that. It departs from the project's "GraphQL
for fetching" principle because GraphQL cannot answer the question here.

> **Checked 2026-11-01:** run listing is per repository only —
> [workflow runs](https://docs.github.com/en/rest/actions/workflow-runs). The repo events API has no workflow
> or check event types — [event types](https://docs.github.com/en/rest/using-the-rest-api/github-event-types).

> **Checked 2026-11-01 (live):** `GET /repos/kedrzu/githq/actions/runs?per_page=30` with `If-None-Match` →
> `304`, `core` remaining 4916 before and after two requests. A full answer is 362,166 bytes for 30 runs,
> about 12 KB per run, so the change-detecting request should ask for a small page.

> **Checked 2026-11-01 (live):** `actions/workflows/402954726/runs?branch=main&per_page=3` returned 3 runs in
> 43,788 bytes including headers, and its 304 left `core` unchanged. `branch=v0.1.0-rc.3` also matches the tag, with
> the tag name in `head_branch`. `branch=` is an exact match, so a wildcard pattern means filtering in the client
> and paging.

**Cost of a busy repository, computed 2026-11-01.** Per 3-minute cycle with a change: 1 repository request, the
workflow list and each unchanged workflow at 304 (free), about 2 changed workflows, so about 3 points, or 60 an
hour. Thirty such repositories cost about 1,800 of `core`'s 5,000 an hour. The 2 changed workflows and thirty busy
repositories are guesses; the rate-limit pause in `packages/app/sync/SyncEngine.ts` handles the rest.

> **Checked 2026-11-01:** listing runs, reading job logs and re-running failed jobs need only `repo`, which
> githq already requests — [workflow runs](https://docs.github.com/en/rest/actions/workflow-runs),
> [workflow jobs](https://docs.github.com/en/rest/actions/workflow-jobs),
> scopes in `packages/github/src/oauth.ts:40`.

**Rejected.**

- Polling every 60s like the other loops: the problem is failures missed for hours, and an active repository's
  answer changes with every run status.
- GraphQL `node(id:) { ... on Workflow { runs(first: n) } }` for reading runs: `runs` takes only paging and
  `orderBy`, and `WorkflowRun` has no head ref (`packages/github` schema; `checkSuite.branch` is `null` on a tag),
  so it cannot match a pattern. In a live read of CLA's latest 30 runs only 2 were on `main`, so the default
  branch's verdict falls out of the window ([history](history/DECISIONS.md#d2)).
- Storing a verdict per workflow and pattern: changing a pattern would have to invalidate it, and it can be computed.
- GitHub notifications as the source: the `ci_activity` reason covers only "A GitHub Actions workflow run that
  you triggered", which is the gap this design exists to close, and the endpoints are documented for classic
  personal tokens only ([notifications](https://docs.github.com/en/rest/activity/notifications), checked
  2026-11-01; not tried with an OAuth App token).

## D3

**The failure screen reads logs directly from the browser, and finds the failing place from the log itself.**
(2026-11-01, design agent, accepted by the owner when closing the design)

**Why.** It needs no server, in line with the rest of githq.

> **Checked 2026-11-01 (live, Chromium via Playwright, page on a foreign origin):** `fetch` of
> `GET /repos/kedrzu/githq/actions/jobs/124707179936/logs` with an `Authorization` header → 200, redirected to
> `productionresultssa16.blob.core.windows.net`, 176,562 characters readable. The redirect link "expires after
> 1 minute" ([workflow jobs](https://docs.github.com/en/rest/actions/workflow-jobs)), so it is fetched per read.

> **Checked 2026-11-01 (live, same job):** the log has 2,086 lines and one `##[error]` line, at 2070, which
> carries the step's final message. The failed check run's annotation repeats that message and says `start_line`
> 839. The jobs endpoint names the failed step (`Run tauri-apps/tauri-action@v0`).

> **Checked 2026-11-03 (live, 60-odd jobs of public repositories):** an annotation's `start_line` counts within its
> step, `##[endgroup]` lines included, not in the log: 52 of 54 landed exactly on the error's line counted that way, so
> the 839 above was probably such a count, though that job was not re-read. Annotations do locate a failure, given the
> step's start. The log's own marker needs no second request, so the decision stands.

> **Checked 2026-11-01:** no log streaming endpoint is documented for a running job; the logs endpoint returns
> a plain-text file — [workflow jobs](https://docs.github.com/en/rest/actions/workflow-jobs).

**The desktop app reads a log through its Rust side.** (2026-11-03, owner, on the agent's recommendation) Its content
security policy allows only `api.github.com`, and a log redirects to Azure Blob Storage. A native command that asks
only for job logs adds no way out of the webview, which holds the token. It follows the redirect to the blob, and for
a renamed or moved repository one hop before it, which GitHub answers with a 301 to
`https://api.github.com/repositories/{id}/actions/jobs/{job}/logs`; the token goes on that hop and never to the blob,
and anything else is refused.

**Rejected.**

- Adding `https://*.blob.core.windows.net` to the policy: one line, but the webview could then reach any Azure Storage
  account.

The screen says what happened when there is nothing normal to show (2026-11-01 failure sweep, accepted when closing the design): no
jobs because the workflow file is invalid, a log past GitHub's retention, a re-run GitHub refuses. With no error
marker in the log, it starts at the log's end.

**Rejected.**

- Check-run annotations as the pointer into the log: one more request per failed job for what the log already marks.
  This line first said they cannot locate the failure, which was wrong; see the checks above.

## D4

**Only tracked repositories are covered.** (2026-11-01, owner)

**Why.** The owner's call. It reuses the set githq already polls (`packages/app/tracking/TrackingTypes.ts`).

**Rejected.**

- A separate list of repositories watched for Actions only: the owner does not need it.

## D5

**Each repository has ref patterns with wildcards, which decide what lights the counters and nothing else.
Everything stays visible in the repository's workflow list.** (2026-11-01, owner for per-repository wildcards
and for turning off counters; "counters only" as the design agent's reading, accepted when closing the design)

**Why.** The owner's example: no counters for feature branches, or counters only on `main` and release. If a
wrong pattern only silences a counter, it cannot hide a failure from someone looking for it. Asked again on
2026-11-02 whether failures on pull request branches should also disappear from the Workflows section, the owner
kept "counters only".

**Default: the repository's default branch only, without runs started by a pull request. Anything else is added
in the repository's settings.** (2026-11-01, owner)

**The default branch is whatever GitHub reports for the repository, never a stored name, so renaming `master` to
`main` changes nothing in githq. It can be switched off; with it off and no patterns, the repository lights
nothing, and its workflows are still listed in the tab.** (2026-11-02, owner)

> **Checked 2026-11-02:** githq does not read a repository's default branch yet; `defaultBranchRef` appears only in
> `packages/github/src/schema.graphql`, in no operation.

Consequence: a failed release on a tag lights nothing until the repository's settings add `v*`, as in this
repository's own Release workflow ([D1](#d1)). It is still visible in the Workflows section.

**Patterns live in the user's settings, synchronised through GitHub when saving is on and local otherwise, the same
way for every repository.** (2026-11-01, owner; "no per-repository choice" is the design agent's reading, 2026-11-02, not contradicted) Their place in
the settings file is [D14](#d14).

**Rejected.**

- Default branch, `release`, `release/*` and all tags as the default: the owner says few people work that way.

> **Checked 2026-11-01:** the local database is no place for them: it is deleted and rebuilt on any schema version
> change (`packages/app/store/IndexedDbPersistence.ts:24-29`, `:323`).

## D6

**Failing workflows are reached three ways: a Workflows section in the repository view at `/owner/name/actions`, a
red marker on the repository's sidebar row, and one cross-repository entry in the sidebar with a total.**
(2026-11-01, owner)

**The cross-repository entry is contextual: it is in the sidebar only while at least one workflow is known broken, and
while its screen is open. The screen itself stays reachable from the command menu.** (2026-11-02, owner) The sidebar is
meant to hold such contextual links and shortcuts, shown when they have something to say.

**Why.** Per-repository views answer "what is in this repository"; the owner's problem is not knowing which
repository. With many tracked repositories a red row can sit below the fold, and the collapsed rail shows no
repositories at all (`packages/app/shell/Sidebar.vue:276-322`), so a total is needed. Tabs for issues and pull
requests already exist on the same page (`packages/app/tracking/trackingRoutes.ts:14`).

**Rejected.**

- Broken workflows also in the repository's All tab, in a block above the items: the owner dropped it for now,
  workflows stay in their own tab ([history](history/DECISIONS.md#d8)).
- A nested sidebar menu per repository: several rows per repository to carry one fact, on a sidebar that already
  grows with every tracked repository.
- Issues, pull requests and workflows in columns on the repository page: a workflow has no fields, assignees or
  board groups, so it shares none of the list's keyboard and view behaviour, and three lists fight for width.

## D7

**The Workflows section lists all of the repository's workflows, passing ones too, one row per workflow with its
recent runs, instead of GitHub's single chronological feed.** (2026-11-01, owner)

**Why.** The owner: failing workflows are buried, runs are mixed together, and failures on pull requests and
checks are not tied to a commit you would look at, so finding them means going through the Actions tab.

## D9

**Nothing silences a broken workflow: it stays red until a run passes.** (2026-11-01, owner)

**Why.** The owner's call for now. With workflows only in their own tab, a long-broken one costs a red marker and
a higher total, not space on the list of issues.

**A workflow disabled on GitHub does not count.** (2026-11-01, owner) It no longer runs and could never go green.

**Workflows GitHub generates itself (Dependabot, CodeQL, Pages) count like any other**, though they have no file in
the repository to fix and can stay red for long. (2026-11-01, design agent's recommendation, accepted by the owner
when closing the design)

**Rejected.**

- Counting only workflows with a file in `.github/workflows`: a special rule with no evidence the noise hurts, and a
  failed Pages deploy would light nothing.
- A mute setting in githq, kept locally: not wanted now.

## D10

**Re-running failed jobs is a command in the command menu, not a single key.** (2026-11-01, owner)

**Why.** It starts something in the repository, so it should not be one stray keystroke away. It needs only the
`repo` scope ([D2](#d2)).

**Rejected.**

- A single-key shortcut on the failure screen.

## D12

**Jobs and logs are read on demand, when a workflow's failure is opened; nothing is read ahead or kept on disk.**
(2026-11-01, owner)

**Why.** The owner: logs are too big, and the key information sits in different places, so no excerpt can stand in
for the log. The stored run (workflow, ref, when) shows at once; the failed job and log load in place, which is the
only wait on this screen.

> **Checked 2026-11-01:** the tested log has 176,562 characters over 2,086 lines; see [D3](#d3).

**Rejected.**

- Reading failed jobs' logs in the background when a workflow turns red, at low priority: logs are too big
  ([history](history/DECISIONS.md#d11)).
- Keeping about 200 lines before the error marker: the key information is not always there.
- A shared queue with priorities for all sync work: with no background log reading, nothing competes for it here.
  Reopen when two kinds of work compete for one bucket.

## D13

**A ref pattern uses GitHub Actions' own filter syntax and is matched against the ref's name, branch or tag alike,
in one list: `*` matches anything except `/`, `**` matches anything.** (2026-11-02, owner, on the design agent's
proposal)

**Why.** People already write these patterns in their workflow files, and githq stays faithful to GitHub. So
`release/*` matches `release/1.2` but not `release/1.2/hotfix`. One list is enough: `v*` matching both the tag
`v1.0` and a branch `v2-experiment` is shown by the preview of what a pattern matches, from runs githq already
knows.

> **Checked 2026-11-02:** GitHub's filter pattern cheat sheet: `*` "Matches zero or more characters, but does not
> match the `/` character."; `**` "Matches zero or more of any character." —
> [workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax).
> GitHub itself keeps branch and tag filters apart (`branches`, `tags`).

**Rejected.**

- Separate lists for branches and tags, as GitHub's workflow files have them: an extra choice on every pattern
  for a collision the preview already makes visible.

## D14

**A repository's ref patterns are stored in its entry of the settings file as an optional `workflows` object:
`defaultBranch`, whether the default branch counts, and `refs`, the patterns in the user's order. An entry without
it means the default, `{ "defaultBranch": true, "refs": [] }`, and nothing is written until the user changes it. The
object is one value when two devices change it: whichever side wins takes all of it.** (2026-11-02, owner for the
optional field and its default, design agent for the shape, which the owner left as proposed)

```json
{ "nameWithOwner": "kedrzu/githq", "id": "R_kgDO…", "tracking": true,
  "workflows": { "defaultBranch": true, "refs": ["v*", "release/*"] } }
```

**Why.** The default branch as a flag, not a special entry in `refs`, because a branch can be named anything, so no
string is safe to reserve. An absent object, not a written copy of the default, so repositories nobody configured
follow a default changed later. With saving to GitHub off, the same shape is kept locally: the settings store
decides where, not this design ([D5](#d5)). How the file takes a new field, and what an older build does with it:
[settings-sync D13](../settings-sync/DECISIONS.md#d13).

**Rejected.**

- A reserved entry such as `"@default"` in `refs`: a branch may carry that name.
- Writing the default into every entry: entries nobody configured would keep an old default forever.
- Merging two devices' pattern lists: no case for it, and a pattern deleted on one side would come back.
- Raising the file's `version` for this field: the owner wants new settings to be optional fields instead.

## D15

**A workflow is an item, like an issue or a pull request. Enter on a workflow in the Workflows tab opens the workflow
in the item panel (or full screen): what it is and a flat list of its runs with filters. Enter on a run opens the run.
Starting runs (dispatch with inputs, re-runs, cancel) is in the command menu, as re-running already is
([D10](#d10)); re-runs and cancel also have buttons on every surface that shows a run ([D17](#d17)).** (2026-11-14, owner for the direction and against a cross-repository feed, agent for extending D10 to
dispatch and cancel, which the owner left as proposed)

**Why.** The tab was built only around broken workflows: Enter jumped to the latest failure, a passing workflow had
nowhere to go, and other runs unfolded as a list inside the list. An item reuses Direction D's panel and full-screen
switch, keeps the health overview of the list, and gives a workflow a place for its triggers and for starting it.

**How it looks** (2026-11-14, owner after round 1 of the variants): the item has two columns, runs on the left and the
workflow's details on the right (triggers, the refs that count, last success, typical duration, dispatch inputs).
Narrower than Direction D's two-column width, the same content splits into the tabs Runs and Details; full screen is
always two columns and fills the page's width, unlike the centred box of an issue or a pull request ([githq
D9](../githq/DECISIONS.md#d9)): it is a list and a details column, not text to read. Grouping the runs is an option of their toolbar (None, Status, Ref, Event, Day, Actor), not a
layout. "Run workflow" works from the command menu in context: on the selected or open workflow directly, inside a
repository among its workflows, elsewhere after picking the repository first, since names like Deploy repeat across
repositories. The form for the inputs opens inside the command menu. The Run workflow button has no key. Moving in and out follows
[the app's navigation](../githq/navigation.md): `↵` on the open workflow goes full screen, `Esc` from a run returns to
the workflow, `Esc` again to the list.

**A run opened from its workflow in the panel opens in the panel, in the workflow's place, and so does `F` from the
Workflows section while the panel fits.** (2026-11-15, owner) It moves full screen and back as an item does (`⇧↵`,
"Open full screen", "Back to the panel"); `Esc` goes back to the workflow in the panel on that run, or for a run opened
by its address up to it; its address is the list's with `?pane=run&run=owner|name|<run>[|<job>]`. Until then a run was
always a full page ([navigation](../githq/navigation.md), level 4), and opening one threw the user out of the list and
the panel. A workflow full screen, Broken workflows, checks and ⌘K still open the run's page.

**Rejected.**

- Runs grouped by ref as the only layout: grouping is an option instead.
- Dispatch in a dialog: the command menu already holds the steps before the form.
- Picking a workflow across all repositories by name: the same name repeats in many repositories.
- GitHub's layout, workflows in a column beside one feed of runs: a second sidebar inside the tab, and it loses the
  health overview of all workflows at once.
- Runs as the list, grouped by workflow: a workflow then has no place of its own for its triggers and dispatch.
- A feed of runs across repositories: the owner expects it to be noisy; the Broken workflows page (D6) stays the
  cross-repository view.

## D16

**How a workflow's item remembers what the user chose.** (2026-11-14, owner on the agent's recommendations)

- **The tab, Runs or Details, carries over to the next workflow opened in the narrow item, until the app reloads.** Then
  it starts on Runs again, as the arrangement is not remembered either ([githq D9](../githq/DECISIONS.md#d9)).
- **Grouping the runs is one setting for every workflow, kept in the settings file, so it follows the user between
  computers when saving settings to GitHub is on** ([settings-sync D13](../settings-sync/DECISIONS.md#d13)): an
  optional root field, `"workflowRuns": { "groupBy": "day" }`, absent meaning None.
- **The runs' filters (Ref, Event, Status, Actor) are cleared when another workflow opens.** A filter is a question about
  one workflow; carried over unseen, it reads as "no runs".
- **`F` opens the latest failed run of the workflow under the cursor** (list, panel, full screen; also "Open latest
  failure" in the command menu), whatever ref it failed on; without a failure it does nothing and its hint is dimmed.
  On the Broken workflows page `↵` still opens the latest failure directly, since that page asks what is broken, and
  `Esc` from the run returns there.
- **A passing run's summary shows no artifacts and no environment in the first version:** each needs reads githq does
  not make today, and downloading an artifact from the browser is untested.

**Rejected.**

- Grouping per workflow, as lists keep their options per list: every workflow would start at None.
- Keeping the grouping only in this browser (`ListViewOptionsStore`): the owner wants it synced.
- `⇧F` to keep `F` for a filter: the app's filters are in toolbars, not on letters.

## D17

**Re-running and cancelling a run have buttons on every surface that shows a specific run or job, beside the command
menu; still no single key starts one.** (2026-11-30, owner) Supersedes [D15](#d15)'s "in the command menu only" for
re-runs and cancel, and refines [D10](#d10): dispatch keeps its place in the command menu and the workflow's "Run
workflow" button.

- The run's view: "Re-run failed jobs" with "Re-run all jobs" in its menu once it finished with failures, "Re-run all
  jobs" once it passed, "Cancel run" while it goes, in the run's left column under its facts (actions W59–W62, W66).
- The selected job: "Re-run job" in its log's toolbar, and in the state of a job GitHub never started (W57, W58).
- A workflow's runs: an icon button on the hovered and the selected run (W63).
- A pull request's and a commit's checks: "Re-run job" on a failing GitHub Actions check (W64, commits CH85).
- Each is the same command as in the command menu, offered to the same users (write access, not archived), and goes
  with no question asked, as D10 had it.

**Why.** The owner, on a run GitHub failed itself (no runner acquired): the only way to re-run it was the command menu,
and "I can't do it from any interface, on any of the screens about a specific run". A button is an explicit act, which
is what D10 asked of starting something; a single key is still one stray keystroke away.

**Rejected.**

- The command menu only (D15): the action is invisible where the user looks at the failure.
- A single-key shortcut: unchanged from D10.

## D18

**A run's view puts everything about the run in one column beside the selected job: its head (title, workflow and
number, state), its facts one per line with each value right after its label (workflow, event, branch, pull request,
commit, who started it, attempt), its actions, then its jobs and the selected job's steps. The header across it is
navigation only.** (2026-12-01, owner, variant A of round 2 in `docs/design/githq/changelog/run-failure-and-actions.md`)

**Why.** The owner: the jobs' column was underused, the one-line summary above the columns didn't tell the event from
the branch or the pull request and had no link to the pull request, and the facts read as a table made the eye travel
between a label and its value.

**Rejected.**

- Jobs only in the column, steps as the log's folds (variant B): a fact told by its icon alone is the same ambiguity.
- A run sidebar with the jobs as tabs over the log (variant C): tabs don't fit seven jobs, and three leave the sidebar
  empty.
- Facts as a two-column table: the owner, the distance between the label and the value.

## D19

**A job GitHub failed itself, before it started, says why: the failures and warnings GitHub annotated its check run with
are read with the run's jobs and shown at the top of the job's pane. In a run that failed, a job cancelled with no steps
counts as failed, so "Re-run failed jobs" takes it.** (2026-11-30, owner, on a job "not acquired by Runner of type
hosted")

**Why.** Such a job has no steps and no log; the annotation is GitHub's only word on it. GitHub's own re-run of the
failed jobs re-runs cancelled ones too.

> **Checked 2026-11-30:** `CheckRun.annotations` over GraphQL, by the job's REST `node_id`, returns FAILURE "The job was
> not acquired by Runner of type hosted even after multiple attempts" for job 141880213216 of kedrzu/leukocyte.

- Read on demand with the jobs, in one request for up to 100 jobs, nothing kept on disk ([D12](#d12)); notices are left
  out; a read that fails shows none and blocks nothing.

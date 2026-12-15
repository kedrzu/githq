# Decisions

The decisions in force: grepped and re-entered, never read front to back. A heading is the decision's ID alone, so
`DECISIONS.md#d3` keeps resolving after the wording is sharpened. Retired decisions, the journal and notes from
reviews live in [history/](history/). Navigation ideas not yet chosen are in [variants.md](variants.md), waiting to be
drawn.

**Before proposing a change in an area, read the Rejected lines of its decisions and the history they link to.**
Reopening a rejected option is right when its premise changed; repeating it without knowing it was rejected is not.

## D1

**The navigation is classic mobile navigation and makes good use of the top-left and top-right corners; its exact
shape is picked from drawn variants, not argued.** (2026-11-06, owner)

**Why.** The owner cannot judge the bottom bar or the menus without seeing them, so every idea goes to the design
agent to be drawn side by side ([variants.md](variants.md)), and the design agent is free to propose shapes nobody
listed.

## D2

**No menu opens by swiping from a screen edge — every menu opens from a button.** (2026-11-06, owner)

**Why.** A swipe from the edge is risky, the iPhone above all, where the browser takes edge swipes for its own
gestures; the owner rules it out for now.

**Rejected.**

- Swiping from the left edge to open the left menu — clashes with the browser's own edge gestures.

## D3

**On a phone, an address githq does not show there is handed off to github.com, the same way as every address
githq does not show at all.** (2026-11-06, owner)

**Why.** It is the rule the app already lives by, so nothing new is invented for mobile: the set of addresses githq
shows is simply smaller on a phone. Commits and a pull request's review (`/pull/:n/files`) are the first such
addresses.

> **Checked 2026-11-06:** the hand-off replaces the githq entry in history with the same path, query and fragment on
> github.com, so going back does not land on it again; the desktop app opens github.com in the system browser and
> goes back instead — `packages/app/shell/GitHubHandOffPage.vue:1`.

**Rejected.**

- A "not on mobile yet" screen with a link to GitHub — a dead end, and a second way of saying what the hand-off
  already says.
- Redirecting to the nearest screen githq has (a pull request's files → the pull request) — the link would not show
  what it promised.

## D4

**The first mobile version is the daily loop: My work, a repository's issues and pull requests, a project as a
list, an item read and edited (comment, assignees, labels, project fields, open or closed), a new issue, the
command menu from a button, the first sign-in ([D7](#d7)) and Settings, tracking included ([D30](#d30)). Commits, code
review, Actions and merging come later.** (2026-11-06, proposal of the design agent; the owner confirmed merging as
later and raised no objection to the rest; 2026-11-08, the owner moved tracking settings in)

**Why.** The owner asked for the basic functionality first, naming commits and code review as later, and put
merging later too. The rest of the list is inferred from the desktop's first version, not from the owner.

**Rejected.**

- Merging a green pull request from the phone in the first version — the owner put it later; on the desktop it is a
  whole panel of conditions, checks and stacks.
- Tracking settings later — the owner: the technical settings must be the same on a phone, and a phone's settings are
  not necessarily synced from the computer ([D30](#d30)).

## D5

**"On a phone" means a narrow window: below one width the app takes its mobile layout and the hand-offs of
[D3](#d3), whatever the device. Resizing never navigates — whether an address is handed off is decided when it is
navigated to, and a screen already open stays and is squeezed. The width is 640 px.** (2026-11-06, owner, on the design
agent's proposal; the width 2026-11-14, owner, on the delivery's proposal)

**Why.** A narrow window needs the mobile layout anyway: the desktop's side-by-side panes do not fit below about
650 px. If the feature set followed the device instead, a narrow window on a computer would need mobile versions of
commits and code review, which are not designed. At 640 px phones in portrait (375–430 px) take the phone layout, while
tablets in portrait and phones in landscape (from about 768 px) keep the desktop with its commits and code review.

> **Checked 2026-11-06:** the shell's screen has a minimum width of 400 px and the sidebar of 180 px —
> `packages/app/shell/AppShell.vue:85`, `:88`. The landing page already switches to its mobile layout below 720 px
> of its container — `packages/app/styles/tokens.scss:241`.

**Rejected.**

- 768 px — a tablet in portrait would take the phone layout and lose commits and code review.
- Deciding by device (a touch screen and a narrow screen) — a narrow window on a computer would be a third state,
  mobile layout with desktop features, that nobody designs. It would win if someone regularly works in a narrow
  window on a computer and needs commits there; no such case is known.
- Handing off on resize — narrowing a window during a code review would throw the user out to github.com.

## D6

**The desktop app never takes the mobile layout: its window has a minimum width above the mobile width.**
(2026-11-06, proposal of the design agent; confirmed by the owner 2026-11-08)

**Why.** Nobody runs the desktop app on a phone, and a narrow desktop window handing commits off to the browser
would take away what the desktop app is for.

> **Checked 2026-11-14:** the desktop window's minimum is already 900 × 600 — `min_inner_size` in
> `packages/desktop/src-tauri/src/lib.rs` — and the desktop build never turns the phone layout on
> (`packages/app/shell/PhoneLayout.ts`).

## D7

**The first sign-in works on a phone: signing in, and choosing what to track.** (2026-11-06, owner, on the design
agent's proposal)

**Why.** GitHub has no such screens, so the hand-off of [D3](#d3) cannot cover them, and someone signing in for the
first time from a phone would otherwise be stuck.

> **Checked 2026-11-08:** the first download's screen no longer exists; after choosing what to track the app lands on
> My work at once, and each screen says itself what is still arriving —
> [the first-run design](../../first-run-and-loading/README.md). The choice is a route of its own outside the shell
> (`firstSignIn: 'choose'`, `packages/app/app/router.options.ts:103`).

**Rejected.**

- Accepting the default choice (your own repositories) without asking on a phone — a member of an organization,
  whose repositories are not "theirs", would land in an empty My work with no way to fix it from the phone.

## D8

**The mobile layout is also what a future hybrid mobile app will show, the way the desktop app bundles the same
app; building that app is not part of this design.** (2026-11-06, owner said a hybrid phone app comes later; that it reuses this layout was the design agent's proposal,
confirmed by the owner 2026-11-08)

**Why.** The owner's aim is access to all of their GitHub work from the phone as comfortable as from the computer,
and a hybrid app is where that ends. Designing the phone layout once, for the browser, and reusing it there avoids a
second phone UI.

## D9

**No board on a phone at all: lists only, with no switch between list and board. A project view saved on GitHub as a
board shows on a phone as a list grouped by the board's column field, in the columns' order.** (2026-11-06, owner left
the board for later; 2026-11-09, owner: lists have grouping too, so boards go from the phone entirely)

**Why.** A board's columns are the values of the field it groups by, so a list grouped by that field holds the same
items in the same groups. The desktop reads a view's layout from GitHub, so a board view does reach the phone.

> **Checked 2026-11-09:** a board view's columns become its grouping — `packages/app/projects/projectViewOptions.ts:62-66`
> (`getColumnGrouping`).

**Rejected.**

- A board view's layout never reaching the phone, so nothing to turn into a list ([history](history/RETIRED.md#d41)) —
  rested on the belief that a view's layout is not read from GitHub; it is.
- A board on the phone — the owner dropped it: a grouped list holds the same.

## D11

**A link that leaves githq for github.com on a phone says so before it is tapped, with a ↗.** Only links the phone
does not show carry the mark. (2026-11-06, owner, picked from the drawings: `MB49`)

**Why.** The owner gave no reason beyond the pick. The drawing's case: a phone has no hover to tell you where a link
goes, and the hand-off of [D3](#d3) is otherwise a surprise.

**Rejected.**

- Plain links (MB50) — the first you know of the hand-off is github.com filling the screen.

## D12

**A phone shows that the copy is not fresh in three places: a strip under the top bar that appears only when
something is off, a toast above the dock for an edit that failed, and the freshness and API allowance always in the
places panel.** (2026-11-06, owner, picked from the drawings: `MB51`, `MB52`, `MB53`)

**Why.** The owner gave no reason beyond the pick. The drawing's case: a phone has no room for the desktop's status
bar, while "your edit did not go through" and "githq cannot reach GitHub" must still be seen.

**Rejected.**

- Only a dot on the menu button (MB54) — easy to miss, and stale data is what you should not miss before acting.
- A strip above the dock (MB55) — it makes the bottom heavier while you read.

## D13

**The command menu's button is ⌘.** (2026-11-06, owner, picked from the drawings: `MB57`; it sits in the command line,
[D17](#d17))

**Why.** The owner gave no reason beyond the pick. It names the same thing as ⌘K on the computer.

> **Not settled by this:** ⌘ is a key from Apple keyboards. Someone on Android, or who only knows githq from Windows,
> has no ⌘ to recognize; no one has tested how they read it.

**Rejected.**

- The violet slash of git/hq (MB56) — the design agent's recommendation; the owner chose otherwise.
- A magnifying glass (MB58) — it undersells the menu: nobody looks under search for closing an issue.
- A labelled pill (MB59) — it does not fit beside My work's five tabs.

## D14

**The top-right corner holds two buttons for the screen you are on: the list's options (filter, sort, group) and New
issue on a list, previous and next on an item.** (2026-11-06, owner, picking both drawn options because two icons fit:
`MB32`, `MB33`, `MB34`)

**Why.** The owner: both options, since two icons fit. Filter, sort and group stay in the command menu too, as on the
computer; the rule against holding things twice is about a separate menu of an item's actions, and this is not one.

**Rejected.**

- Choosing between New issue and the options menu — two icons fit in the corner beside any title.

## D15

**In a browser tab the command line floats above Safari's own bar and takes the height that costs.**
(2026-11-06, owner: there is no way around it, githq has no control over the browser's interface; `MB83`)

**Why.** About 670 px are left for a list on a 390 × 844 phone, against about 750 in an installed app, by the drawing's
own measures. The hybrid app of [D8](#d8) gets the difference back.

**Rejected.**

- Moving a place's parts to the top in a browser tab (MB20) — a second layout for one case, and the owner accepts the
  cost.

## D16

> Superseded in part by [D54](#d54) (2026-12-15): the menu opens with the keyboard up and reads top-down.

**The open command menu rises from below, with its input at the bottom and no keyboard until the input is tapped; the
first results are the nearest to the thumb.** (2026-11-06, owner, picked from the drawings: `MB38`–`MB40`; `MB41`,
typing, belongs to the same variant)

**Why.** The owner gave no reason beyond the pick. The drawing's case: most uses on a phone are tapping an action, not
typing, and the keyboard would take half the screen.

**Rejected.**

- A half sheet with the input on top (MB42–MB43) — the first action is furthest from the thumb, and the input jumps to
  the far side of the results when the keyboard comes.
- Full screen with the keyboard up (MB44–MB45) — about four actions fit above the keyboard.

## D17

> Superseded in part by [D54](#d54) (2026-12-15): the open menu's field no longer carries the line's chip; the line
> sits lower on a phone with a home indicator.

**There is no bottom tab bar. A command line floats over the bottom of every screen: on a list one wide button with ⌘
and a chip saying which part this is and how many; on an item the comment box and ⌘, two floating buttons side by
side. Tapping it opens the command menu in place, with the place's parts nearest the thumb.**
(2026-11-06, the owner's idea, picked from the drawings: `MB78`, `MB80`–`MB83`, `MB39`)

**Why.** The owner wanted everything from the bottom bar under the command line. It fits [D16](#d16), whose input is
already at the bottom, and the list scrolls out from under the line, which matters most above Safari's bar. A project's
saved views have room in a menu, where tabs had to scroll sideways.

> **The known cost:** moving between a place's parts is two taps instead of one, and the other parts' counts are out of
> sight. Accepted knowingly, not yet tried on a phone.

**Rejected.**

- The bottom bar holding a place's parts, with the button at its end (MB1–MB3, MB14–MB16, MB88) — one tap between parts
  with every count in view, for a bar's height on every list.
- Fixed global tabs (MB17–MB19), parts as tabs at the top (MB20), the title switching the part (MB21–MB22).
- The same line on every screen, the comment box behind it (MB84–MB86) — removes the open box that invites a reply.
- The line shrinking to a bubble while scrolling (MB87) — a moving target for the thumb.
- The button elsewhere: the title as the button (MB4–MB5), the top-right corner (MB6–MB7), a bar that stays on the item
  (MB8–MB9), floating alone (MB10–MB11), one box at the bottom (MB12–MB13).

## D18

**The ⌘ button belongs to a screen at rest. Inside a task — writing a reply, picking a value, creating an issue — it
leaves and the task gets its room; it comes back as soon as the screen is at rest again, with a draft kept in the
comment box.** (2026-11-07, the owner's idea, picked from the drawings: `MB70`–`MB74`)

**Why.** The owner: the button should disappear once the comment input is expanded, and in other drill-downs alike.
The drawing's case: inside a task you have already answered "what can I do here?", the box gains the button's width,
and Send no longer sits beside a button that opens something else.

> **The known cost:** assigning someone in the middle of a reply takes one tap more, putting the keyboard away first.

**Rejected.**

- The button staying while you write and in the new issue form (MB76–MB77) — one tap away mid-reply, but the box is
  narrower and a wrong tap beside Send opens the menu.

## D19

**The top-left corner on a list opens the places as a panel from the left, by a tap: flat, as the desktop sidebar is,
with where you are marked, and the freshness and the account at its foot.** (2026-11-07, owner, picked from the
drawings: `MB26`, `MB27`)

**Why.** The owner gave no reason beyond the pick. The drawing's case: a place's parts are already under the command
line ([D17](#d17)), so nothing needs to drill, and a panel needs no address of its own, so it takes no step in history.

**Rejected.**

- One menu that drills from the places into a repository's parts (MB28–MB29) — the parts would be in two menus.
- The places as a screen of their own, the top-left always back (MB30–MB31) — the screen needs an address GitHub does
  not have, and it is one more step in history between every two places.

## D20

**On an item's screen the top-left corner is a back arrow with the name of the list it returns to. Opened from a link,
with no list behind it, the arrow goes up to the repository and says so.** (2026-11-08, owner, picked from the
drawings: `MB35`, with `MB62`; 2026-11-09, owner: the computer follows the same rule)

**Why.** The owner gave no reason beyond the pick. The drawing's case: it says what you return to, and the places are
two taps away when wanted, back and the panel, or the command menu's Go to.

**Rejected.**

- Back with the menu beside it (MB36) — two controls fight for the corner, and the wrong tap throws you out of the
  item.
- The menu only, back left to the browser (MB37) — an installed hybrid app has no browser back.
- Going to My work when there is no list behind, as the computer did (`packages/app/item/OpenedItem.vue:259`) — the
  owner chose the repository for both; the computer changes.

## D21

**A repository's Commits and Actions, which a phone does not show, are offered marked ↗ as leaving for github.com: in
the command menu, and under the repository in the places panel ([D53](#d53)).** (2026-11-08, owner, picked from the
drawings: `MB46`; "and nowhere else" retired 2026-11-16 by D53, [history](history/RETIRED.md#d21))

**Why.** The owner gave no reason beyond the pick. The drawing's case: they stay findable, so nobody concludes githq
does not know about them, and the mark says before the tap that they leave ([D11](#d11)).

**Rejected.**

- Hidden everywhere (MB48) — you could no longer tell they are a tap away, on github.com.

## D23

**My work's filters — the computer's three, All, Needs me and Waiting on others, in that order, All by default, each
with its count — sit in a strip under the top bar. A row at
a phone's width keeps the type, the title on up to two lines, the repository without its owner when it is tracked
(with it when not), the project's row field with +N, labels as colour dots, one avatar, and for a pull request its
checks and review state, or Draft.** (2026-11-08, owner, picked from the drawings: `MB89`; the order and default
set to the computer's 2026-11-09)

**Why.** The owner gave no reason beyond the pick. The drawing's case: the filter is the first choice on every visit,
and behind the corner menu nobody would see which one is on; the desktop row's labels, milestone and assignee names
do not fit in about 350 px, and they are one tap away in the item.

> **Checked 2026-11-09:** the computer has the same three filters on keys 1–3, All first and by default —
> `packages/app/myWork/MyWorkView.vue:133`.

## D24

**A pull request of mine nested under the issue it closes shows as one line indented to the issue's title: an arrow,
its number, as much of its title as fits, and its checks. It is not counted.** (2026-11-08, owner, picked from the
drawings: `MB100`)

**Why.** The owner gave no reason beyond the pick. The drawing's case: it reads as part of the issue and costs about
28 px.

**Rejected.**

- A chip on the issue's row (MB101) — a small target, and the pull request's title is gone.
- The full row, indented (MB102) — two near-identical rows read as two items.

## D27

**Swiping a list row to the left reveals Status, Assign and Close; each opens that property's menu at the bottom, the
same as tapping it on the item ([D45](#d45)). A pull request's row reveals the same three, Close closing the pull
request; Status only while it is in a project. Everything stays reachable by opening the item.** (2026-11-08, owner,
picked from the drawings: `MB114`; the menu it opens changed 2026-11-09; a pull request's row 2026-11-15, owner)

**Why.** The owner: a great idea. Swiping a row is not an edge swipe ([D2](#d2)), and it makes triage from the list
fast. The three are a subset of the desktop's right-click menu on a row (`packages/app/item/getItemMenuSections.ts`).

**Rejected.**

- A long press opening the command menu at the row (MB113) — the design agent's recommendation.
- Nothing, open the item first (MB115).
- A pull request's row revealing Reviewers instead of Status (or of Assign) — the owner kept one gesture for both kinds
  of row.
- Each action opening the command menu's step — the command menu stands for the desktop's ⌘K, not its dropdowns
  ([D45](#d45)).

## D28

**Several items can be selected on a phone in the first version. Select, in the list's options in the top-right
corner, turns the rows into checkboxes; the top bar says how many are selected and × leaves. The command line's chip
becomes the selection, so ⌘ acts on all of them and offers only what applies to every one, with mixed values said as
such, as on the computer. When some of them fail, the toast names which and why, and the selection stays.**
(2026-11-08, owner, picked from the drawings: `MB117`–`MB119`)

**Why.** The owner gave no reason beyond the pick. The drawing's case: triage of My work often touches several items
at once, and the selection reuses the command menu instead of a toolbar of its own.

**Rejected.**

- Not in the first version (MB116) — the design agent's recommendation.

## D29

**A stacked pull request shows its place in the stack in a strip under the top bar: the stack's icon, "Stack · 2 of
4", the pips coloured by state, and ← and → to the previous member (towards the base) and the next.**
(2026-11-08, owner: variant B, with the arrows pointing left and right instead of down and up; drawn in `MB122`)

**Why.** The owner gave no reason beyond the pick. The drawing's case: always in view and quick to step through, the
desktop's stack bar shrunk to a phone. Left and right read as moving along the stack, the way its pips run.

**Rejected.**

- A row in the properties that opens the stack in a sheet (MB120–MB121) — the design agent's recommendation.
- A section of its own after the properties (MB123).

## D30

**Settings on a phone has the same sections as on the computer, tracking included — which repositories and projects
are tracked, and each tracked one's own settings. Nothing is left out: the one setting about the computer's layout, the
repository layout, went on the computer too ([git-client D25](../git-client/DECISIONS.md#d25)). Code review's comment
setting stays, though code review itself is not on a phone.** (2026-11-08, owner: the same options, minus those about
layout; which exactly is the design agent's proposal; the layout's exception retired 2026-11-16,
[history](history/RETIRED.md#d30))

**Why.** The owner: the technical settings must be the same on a phone, and the user will not necessarily configure
the phone through settings synced from the computer. A phone that cannot change what it tracks is stuck with its
first sign-in's choice. Code
review's setting is kept because it is the user's choice about GitHub, synced with the rest, and hiding it would make
the phone's Settings a different list to learn.

> **Checked 2026-11-08:** the sections are repositories, projects, display (repository layout, animations), code
> review (comments sent at once or into a draft review), saving of settings (sync) and account; the desktop app adds
> updates and changelog — `packages/app/settings/settingsRoutes.ts:30`, `packages/app/settings/DisplayView.loc.yaml`,
> `packages/app/settings/CodeReviewView.loc.yaml`. A tracked repository and a tracked project each have a settings
> screen of their own. There are no notification settings: githq has no notifications.

**Rejected.**

- Settings without the tracking sections ([history](history/RETIRED.md#d22)) — a phone could not change what it
  tracks, and its settings are not necessarily synced from the computer.
- No Settings on a phone, `/settings` showing "open it on a computer" — an exception to the hand-off rule, to save
  fitting a simple page.

## D31

**While anything downloads, the places panel's foot says what the desktop status bar's left segment says — the turning
icon, items so far of all counted and the time left — in place of the API allowance. No screen gets a download strip of
its own; each says only what it itself waits for.** (2026-11-08, owner, on variant A, drawn in `MB141`)

**Why.** The owner: the status should be the same as on the computer, the one in the opened panel, and a screen of
details has no reason to show that four repositories are downloading. The panel's foot is already the phone's left end
of the status bar ([D12](#d12)), so the order of offline, paused, downloading and the allowance carries over.

**Rejected.**

- A strip under the top bar on every list while the download lasts (MB142) — progress of everything does not belong
  to one screen, and the strip is kept for when something is off.

## D32

**The account tile at the places panel's foot opens a menu, as the user menu on the computer: who you are signed in as,
Settings, and Sign out as a separate item. The tile no longer carries Sign out itself.** (2026-11-08, owner; drawn in
`MB171`)

**Why.** The owner: the bottom tile should open a dropdown like the desktop's, with Settings and Sign out as separate
options. One place to look on both, and a stray tap at the panel's foot only opens a menu.

**Rejected.**

- The whole account row opening Settings, Sign out moved into Account (MB143) — the design agent's recommendation.
- A Settings row above the account, Sign out kept on the tile (MB144).

## D33

**Settings on a phone opens on the list of its sections; each section is a screen of its own with back to Settings, at
its own address (`/settings?tab=…`, the first section included).** (2026-11-08, owner, picked from the drawings:
`MB146`)

**Why.** The owner gave no reason beyond the pick. The drawing's case: the way every phone's settings work, each section
says its state on the list, and a new section is one more row.

**Rejected.**

- The first section open with the others as segments along its top (MB147) — six do not fit, Account falls off the edge.
- One long screen with every section (MB148–MB149) — long, with Account at its very end.
- The sections as the command line's part (MB150) — hidden until tapped, and they are not parts of a place.

## D34

**Choosing what to track with the keyboard up: the search pinned at the top, Track these on a bar above the keyboard with
the running count. The search also asks GitHub, so a repository outside the user's lists is found and ticked in the
same list, under On GitHub — on the phone (`MB163`, `MB164`) and on the computer (`G18`, `G19`).** (2026-11-08, owner:
variant A, and the computer gets the same search)

**Why.** The owner picked A and asked whether the computer can find repositories beyond the user's own; it could only
through Search repositories… in the command menu (githq D34) and G10's input for a name, so the chooser takes the same
search: from two typed characters once typing pauses, results after the user's own matches, one calm line while GitHub
answers. Settings' chooser (T18, MB168) is the same component, so it searches GitHub too.

**Rejected.**

- The search at the bottom, Track in the top-right corner (MB165–MB166).
- Picked ones in a line, Track these only after the keyboard is down (MB167).

## D35

**Tracking on a phone keeps the computer's two parts: Settings › Repositories (and Projects) lists only what is tracked,
each row drilling into that repository's or project's own settings; adding is a separate step, the first sign-in's
choosing screen opened as a screen of its own.** (2026-11-08, owner: the same split as on the desktop, the sign-in
screen reused for adding; drawn in `MB151`–`MB155`, `MB168`, `MB172`)

**Why.** The owner: the two parts must be as on the computer — tracking apart from showing what is tracked with a drill
down — and adding may use the sign-in's screen. One choosing screen to learn, with room for picking many.

**Rejected.**

- A picker rising from below for adding (MB169–MB170) — a second way of choosing, without owners' groups or Select
  all.

## D36

**A list's options button opens one sheet rising from below with the list's grouping and sort, each a row of chips
changed in place while the list behind follows. A repository offers GitHub's own groupings (milestone first), a project
its fields, My work reason, repository, status and author. The sheet's filter row is drawn but not built in the first
version ([D46](#d46)).** (2026-11-08, owner, picked from the drawings: `MB173`–`MB176`; the filter set aside 2026-11-09)

**Why.** The owner gave no reason beyond the pick. The drawing's case: one tap per change, every setting in view, and
the sheet opens the same way as the command menu. The groupings are the desktop's
(`packages/app/repository/repositoryViewOptions.ts:13`, `packages/app/myWork/myWorkViewOptions.ts:23`,
`packages/app/projects/projectViewOptions.ts:132`).

**Rejected.**

- The command menu opened at a View step (MB177–MB178) — every change two taps, one setting in view at a time.
- A screen of its own (MB179) — the list it changes is out of sight.

## D39

**A repository's issue templates rise as a step once the repository is chosen: a markdown template fills the body, an
issue form fills in only where the user can push and otherwise opens GitHub's own form ↗, and turned-off blank issues
stay listed, dimmed.** (2026-11-08, owner, picked from the drawings: `MB200`, with `MB213`)

**Why.** The owner gave no reason beyond the pick. It is the computer's H7, and someone contributing to a project that
asks for a template does not miss it.

**Rejected.**

- A Template row in the form (MB201) — easy to miss before sending a bare issue.

## D42

**A new issue's details are set as on an item: under the title the item summary's rows — Assignees with Assign to me
at its end, Labels, Milestone, Type, Parent — and the project as a card with its fields, as the desktop's full form has
them (H3); tapping any of them opens its menu at the bottom, as on an item ([D45](#d45)).** (2026-11-08, owner, picked
from the drawings: `MB194`–`MB196`; rows and chips replaced by the desktop's rows and card 2026-11-14, following
[D52](#d52))

**Why.** The owner gave no reason beyond the pick. The drawing's case: the form reads like the item it becomes
([D52](#d52)), changed the same way ([D45](#d45)), and assigning yourself is one tap.

**Rejected.**

- One Add details row (MB197), only through ⌘ (MB198), icons above the keyboard (MB199, what MB67 showed until now).

## D43

**A new issue started in a repository, or on an item, starts in that repository, shown in the form and changed from it.
Started from outside any repository — My work, a project, the command menu anywhere else — it opens on choosing the
repository, with nothing chosen in advance: the repository used last sits at the top of the list with a "last used"
pill. The same on the computer, which today fills in the last used repository by itself.** (2026-11-09, owner)

**Why.** The owner: don't simply remember the last repository and pick it; at the top of the list, marked, but not
chosen automatically. An issue never lands in the wrong repository by a forgotten default.

> **Checked 2026-11-09:** the computer opens the chooser first only when it remembers no repository yet; otherwise it
> fills in the last used one — `packages/app/newIssue/NewIssueComposer.ts:193-215`,
> `packages/app/newIssue/NewIssueDialog.vue:141`. This changes the computer.
>
> **Not settled by this:** an unsent draft left in a repository — whether reopening the form outside a repository brings
> it back with its repository, as the computer does today. Assumed yes: a draft is the user's text, not a remembered
> default.

**Rejected.**

- The last used repository filled in by itself outside a repository — the computer's current behaviour; the owner does
  not want it.
- The repository always chosen first, even inside one ([history](history/RETIRED.md#d38)) — chosen as "as on the
  desktop", which it was not.

## D44

**Creating an issue closes the form and a toast follows, on the phone and on the computer alike: a title saying what was
created, a detail line, a countdown, and real buttons — Create another, which opens the form again with the same
repository, project and labels, and Open. On the computer its buttons carry no keyboard shortcuts, and ⌘Enter still
creates and keeps the form open for the next; on a phone they are larger, for a finger, though the drawn ones may be too
large.** (2026-11-09, owner; ⌘Enter kept 2026-11-15, owner)

**Why.** The owner wanted the toast on the phone, with an action that reads as a button; the desktop had none (it keeps
the form open on ⌘Enter instead, `packages/app/newIssue/NewIssueDialog.vue:1`), so rather than a second solution the
toast becomes the desktop's too. This changes the desktop design: it needs drawing in the desktop's new issue frames and
building there.

**Rejected.**

- The toast replacing the computer's ⌘Enter, every Create closing the form (2026-11-15, owner) — the computer keeps its
  quick series from the keyboard; the toast is the way for the mouse and the phone.
- The toast on the phone only ([history](history/RETIRED.md#d40)) — it claimed to be the computer's toast, which did
  not exist.
- A Create another switch in the form (MB202–MB203).
- A one-line toast with a bold word as its action — not visibly a button.

## D45

**What is a dropdown on the computer is a menu pinned to the bottom of the screen on a phone, with the same entries and
the same search: a property's picker (tapping it on an item, in the new issue form, or a row's swipe action), the item's
menu, a row's right-click menu. The command menu on a phone stands only where the computer has ⌘K.** (2026-11-09, owner)

**Why.** The owner: opening the command menu for what is a dropdown on the computer mixes two things and makes for odd
UX. The desktop item edits a property in a picker dropping from it, with type-to-filter
(`packages/app/item/ItemProperties.vue:91-151`, `packages/app/components/Picker.vue`); a menu at the bottom is that
picker within a thumb's reach. ⌘ on the item still reaches every property through the command menu, as ⌘K does.

**Rejected.**

- Tapping a property opening the command menu at its step ([history](history/RETIRED.md#d26)) — two different things
  in one sheet; its reason called the desktop's picker a menu without search, which it is not.
- A picker dropping from the property (MB111) — covers the item, out of the thumb's reach.

## D46

**The first phone version builds no filtering the computer does not have. What the desktop has comes along: a
repository's open / closed / both, My work's filters, a project view's filter from GitHub and clearing it on this
device. Filtering a list by field values (labels, assignee, a project's field) in the options sheet stays drawn, for
later, on both.** (2026-11-09, owner: no filters on a phone for now, keep the designs and write it down)

**Why.** The desktop has no editor for filters by field values; building it on the phone first would make the phone a
second solution.

The list options' Empty groups switch (MB173) goes with it: the desktop has none, and a list there decides on its own
whether to show an empty group (`packages/app/myWork/buildMyWork.ts:41`). (2026-11-14, owner)

> **Checked 2026-11-09:** the desktop's filters — `packages/app/repository/RepositoryView.vue:242` (state),
> `packages/app/myWork/MyWorkView.vue:133` (All, Needs me, Waiting on others), the project view's GitHub filter, cleared
> here (`packages/app/projects/ProjectView.loc.yaml`).

## D47

**My work on a phone shows what it shows on the computer at `/`: every group at once, grouped by reason, not one group
at a time.** (2026-11-09, owner: show everything as on the desktop)

**Why.** One group at a time was never decided; it came out of the command line's chip naming "the part you are in".
The desktop's default is all four groups (`packages/app/myWork/MyWorkView.vue`).

## D48

**The phone carries the desktop's capabilities that its screens had left out: choosing a project's row field, the
edits still being sent ("Sending 2 changes"), unfolding a stack to all its pull requests with what stops it, and
selecting only the failed items after a bulk edit partly failed.** (2026-11-09, owner)

**Why.** Each exists on the desktop (`packages/app/projects/ProjectView.loc.yaml` row field,
`packages/app/shell/SegmentEdits.ts:3`, `packages/app/item/StackMap.vue`, `packages/app/edits/EditToasts.vue`); leaving
them out made the phone poorer without a decision.

## D49

**A project view changed in githq — its grouping, sort or shown properties — is marked as changed, with a way back to the
view as saved on GitHub, on the phone as on the computer ("modified locally" and Reset). The change stays on the device
where it was made; view preferences are not synced.** (2026-11-09, owner: as proposed; not syncing them for now)

**Why.** A project's views are GitHub's own, saved in the project on github.com and the same for everyone who opens it;
githq reads each one's layout, grouping, sort and filter (`packages/app/projects/projectViewOptions.ts:62`). A change in
githq is a layer over that view, kept per device (`packages/app/lists/useListViewOptions.ts:48`), and the computer marks
it with Reset (`packages/app/projects/ProjectView.vue:1`). Without the mark a phone would show a view that silently
differs from the team's.

**Where it sits** (2026-11-14, owner, picked from the drawings: `MB222`–`MB224`): a dot on the view's chip in the
command line, the same dot beside the view in the views menu, and at the top of the list's options one line, "Changed
on this device", with Back to GitHub's view. Nothing else on the list changes.

**Rejected.**

- No mark and no way back ([history](history/RETIRED.md#d37)) — decided on the belief that nothing about a view comes
  from GitHub.
- Syncing view preferences between devices — the owner: not for now; it would reverse
  [settings-sync D7](../settings-sync/DECISIONS.md#d7), where they stay local as too volatile.
- The mark as a strip under the top bar for as long as the change lasts (MB225) — it reads as a passing state, while
  the change is there for good.

## D50

**An item's thread on a phone is the desktop's: one thread on a rail, the description as its first comment card,
events one line on the rail, comments and reviews as cards with a ⋯ menu, with their sending, not sent and
editing-in-place states, the fold past 20 items and "N new since you looked". The cards take the narrow layout the
desktop already has for a container under 480 px.** (2026-11-14, applying the rule of
[the review](history/2026-11-08-review-against-the-desktop.md): the phone does what the computer does)

**Why.** The desktop's thread (`docs/design/githq/changelog/item-activity.md`, `conversation-cards.md`) replaced the
activity list the phone was drawn on. Its narrow cards were made for code review's 340 px sidebar, which is a phone's
width, so the phone needs no thread of its own. A comment's ⋯ menu is a menu at the bottom ([D45](#d45)). It also
answers MB97's question: the desktop now has both the fold and the new-since line (I2).

**Rejected.**

- The phone's own activity list, kept from #214 — a second thread to design, build and keep in step.

## D51

**Writing on a phone is the desktop's editor. At rest the comment box stays in the command line
([D17](#d17)); once tapped it grows into the desktop's composer: Write and Preview, the formatting tools folded to ⋯
as on a narrow desktop card, the @ and # menus, and beside sending the item's own closing — Close issue with its
reason, Reopen, Close pull request — as on the desktop's composer. Its tools sit just above the keyboard; its menus
are menus at the bottom ([D45](#d45)).** (2026-11-14, owner: the full editor)

**Why.** The desktop's composer offers closing with a comment and Markdown with a preview; a phone without them
would have to go to github.com for both.

**Rejected.**

- The editor without closing, which would stay only in the state chip's menu (MB109).
- Text and send only, the tools later.

## D52

**An opened item's summary on a phone is the desktop's one-column summary: the title and its standing; on a pull
request the standing card (what stops it — checks, reviews, conflicts — the branch, size and files, and Merge…, Open on
GitHub, Review files), Reviews with Request, Checks failing first; what it closes; then Assignees, Labels, Milestone and
Sub-issues as rows, and every project as a card with its fields. No key hints. Merge… and Review files, which a phone
does not have yet ([D4](#d4)), are marked ↗ and open github.com ([D11](#d11)). Tapping a property opens its menu at the
bottom ([D45](#d45)).** (2026-11-14, owner, picked from the drawings: `MB260`–`MB263`)

**Why.** One summary to design and build for both, and nothing behind a chevron. The owner took the cost the drawing
named: on a pull request the description starts more than a screen down.

**Rejected.**

- The phone's rows and chips ([D25, retired](history/RETIRED.md#d25)).
- A hybrid: the desktop's standing card, Reviews and Checks, then the phone's rows and chips (MB264–MB267) — shorter,
  but two summaries to keep in step.

## D53

**In the places panel, tapping a tracked repository or project expands it in place, without going anywhere, the panel
staying open: a repository's Issues, Pull requests, Commits and Workflows, a project's saved views, one place at a time,
the place the user is in expanded to begin with. Tapping one of them opens it and closes the panel. Commits and Workflows
are marked ↗ and open github.com, as in the command menu ([D21](#d21)), whose menu keeps the place's sections and views.**
(2026-11-16, owner, first with the computer's sidebar ([git-client D25](../git-client/DECISIONS.md#d25)), then for the
phone alone: "make it only for the sidebar on mobile" ([git-client D27](../git-client/DECISIONS.md#d27)); `MB270`,
`MB271`)

**Why.** A phone has no header tabs, so its places panel is where a place's parts are one tap away rather than only in
the command line ([D17](#d17)); on a computer the header's tabs do that and the open place's row is just marked current.
Expanding in place is no drill: the places stay in view and the panel takes no step in history.

**Rejected.**

- A place's parts in the command line's menu only (D21's "nowhere else", [history](history/RETIRED.md#d21)) — the
  parts would be reachable only through the command line, with nothing in the panel saying they exist.

## D54

> Superseded in part by [D55](#d55) (2026-12-15): the line names no part either, and the sheet runs on under the
> keyboard.

**The command menu opens with its field focused and the keyboard up, from the command line or anywhere else, and reads
top-down as on the computer: the first group at the top, the first row highlighted, typed results with the best match
first; the field stays at the bottom, right on the keyboard, and the sheet fits between the top bar and the keyboard.
Its field carries no chip when opened from a list's command line (the line keeps it), and its × is a round filled
button. On a phone with a home indicator the command line sits lower and narrower, its rounded ends following the
screen's corners; the places panel's foot clears the indicator; an expanded place's rows have no guide line. In the iOS
app the keyboard's ∧ ∨ ✓ bar is hidden and the page itself never scrolls.** (2026-12-15, owner, from using the iPhone
app: "kliknięcie w ten kafelek Command menu powinno od razu focusować wyszukiwanie", "żeby to menu było widoczne od
góry"; drawn in `MB38`, `MB39`, `MB41`, `MB282`, `MB270`, `MB78`)

**Why.** On the device most openings went on to typing, and a tap to raise the keyboard after the menu opened was one
tap too many. With the keyboard always up the thumb no longer reaches for the row nearest the field, so the upward
order of [D16](#d16) only made a long list open scrolled to its end; and a sheet sized to the window ran under the
status bar while the keyboard took half of it.

**Rejected.**

- Keeping the upward order and only fitting the sheet above the keyboard — the list would still open at its end.
- Removing the chip from the command line too — it is the only place on a list's screen naming the part shown.

## D55

**The command line names no part: on a list it is ⌘ and "Do or find…", a chip only counting a selection. With the
keyboard up, the command menu's sheet and the composer's dock run on to the screen's bottom under the keyboard, their
content padded onto its top, and in the iOS app the page never moves to reveal a focused field.** (2026-12-15, owner,
from the iPhone app after [D54](#d54): "nie wywaliłeś tego chipa, który pokazuje się w przycisku Command Menu", "cały
input chowa mi się pod klawiaturę", "rogi są czarne"; drawn in `MB78`, `MB282`)

**Why.** The owner did not want the part named on the line either; the menu opened from it lists the parts and checks
the one shown. On the iPhone WebKit panned the whole page to the focused field, the top bar slid under the status bar
and the sheet, measured against the panned page, kept the home indicator's room under the field; past the page's end
the keyboard's rounded corners showed the window's black.

**Rejected.**

- Keeping the chip on the line ([D54](#d54)) — the owner's call.
- Making a field the page focuses raise the keyboard natively — the tap already does, through the field the shell
  holds for it; the simulator's missing keyboard was its own hardware keyboard setting.

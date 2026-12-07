# The iPhone app's own screens

The iPhone app (`docs/design/mobile-app/`) shows the phone layout already drawn in `App · Mobile` (`jy6bO`). This log
draws only what the app has and the phone's browser does not: signing in inside the app through iOS's own sign-in
sheet (D8), Apple's reviewers' token sign-in (D6), and Settings · Updates without a stream or an installer (D5, D7).
Base: `75ce5eeb`.

## Round 1 · agent brief

Asked (`.context/iphone-app-brief.md`): a new top-level frame next to `App · Mobile` with IP1–IP11 (the app's sign-in,
iOS's alert and sheet, signing in, cancelled and failed; the token screen and its refused state; Settings with an
Updates row, Updates from the App Store and from TestFlight). New components go into `Components · Mobile` in a new
`Phone app` group.

Changed: a new frame `Phone app · Sign in and Updates` with three sections and eleven screens, and a `Phone app` group
of fourteen components. No existing screen or component was changed.

Decisions taken in this round:

- Updates sits in a group of its own, `This app`, after `Your settings`. It describes the build of githq on the phone,
  which is not a setting of the user's, so it does not go under Account.

- The changelog's version cards (`Changelog / Version`, `· collapsed`) and tag are reused as they are. Only what goes
  inside them has phone variants: the desktop's `Changelog / Change` is a single line that does not wrap, so the phone
  version wraps the title and puts the pull request and author on a line below it. The block's key hints are gone,
  and its GitHub link moved into the group header's action.

- 0.3.0's release content is invented for the drawing: the iPhone app (#420), WCAG (#132), PR sizes (#115), the
  command menu fix (#414) and the Workflows wording fix (#135). The Development list repeats U4's four changes.

- The token field is a phone field: 48 px tall, 16 px text so iOS does not zoom. Focused, it shows the pasted token
  from its end with the caret (the box is end-aligned in that variant). Refused, it shows the token from its start.

- IP8 shows the keyboard down, so the error line and the button are visible together.

- GitHub's consent page uses GitHub's own dark colours, not githq's tokens, because it is GitHub's page. The OAuth
  App's logo is `docs/assets/app-icons/app-icon-128.png` as an image fill.

- iOS's alert and sheet bar use iOS's dark system colours and `Inter`, because SF Pro is not a Google font.

- Making `Components · Mobile` taller pushed everything below it in `App · Mobile` down. The frame is now 1051 px
  taller and ends 149 px above the web and brand row (y = 143498) instead of 1200 px. As the brief asked, nothing in
  that row was moved. The `Phone app` group lays its parts side by side to keep the added height small.

- [ ] Phone app · Sign in and Updates (`isC5Q`): new top-level frame at x = 26976, y = 100470, 400 px right of
  `App · Mobile`, with a header (tag `PHONE APP`, title, description).

- [ ] Signing in inside the app (`f3BQf`): new section, `IP1 · Sign in` (`ey152`), drawn whole,
  `IP2 · iOS asks first` (`JYpYl`), `IP3 · GitHub in iOS's sheet` (`p9mHS`), `IP4 · Signing in` (`j2Q3uw`),
  `IP5 · Sign-in cancelled on GitHub` (`s3BSG`), `IP6 · The sign-in failed` (`HppEg`).

- [ ] Apple's reviewers' way in (`fZ3L2`): new section, `IP7 · Sign in with a token` (`T4BeX`),
  `IP8 · The token was refused` (`R8v8M`).

- [ ] Settings · Updates on a phone (`GzJVa`): new section, `IP9 · Settings · The list of sections, in the app`
  (`KNYzE`), `IP10 · Settings · Updates · App Store` (`NkXI2`), `IP11 · Settings · Updates · TestFlight` (`S5utX2`).

- [ ] Components · Mobile (`F3mZHt`): new group `Phone app` (`o6RyE`) at the end, with parts `Sign in`, `Token` and
  `Updates` side by side.

- [ ] Phone app / Sign in column (`FhO77`): new. `Sign in / Column · phone` with the wordmark shown and "Where your data
  goes" reading "On this iPhone, and nowhere else…", followed by a quiet `Sign in with a token` link (44 px tall,
  key icon, `$fg-dim`).

- [ ] Phone app / Sign in column · signing in (`g23e8`): new. Sign in with GitHub with a `loader-circle` icon and
  "Signing in…"; the organization's app option and the token link at 40 % opacity.

- [ ] Phone app / iOS alert (`sHW5N`): new. iOS's dark alert, `“githq” Wants to Use “github.com” to Sign In`, with
  Cancel and Continue.

- [ ] Phone app / iOS sheet bar (`VUPdI`): new. Cancel, and a lock with `github.com`.

- [ ] Phone app / GitHub's consent page (`U7UVaR`): new. A simplified "Authorize githq" page: the app logo and
  avatar, a card for "githq by kedrzu" with Repositories, Projects, and Organizations and teams, Cancel and
  Authorize githq, and the redirect to `https://githq.dev`.

- [ ] Phone app / Token field (`TAfQW`), `· focused` (`g8V7dv`), `· refused` (`N5ceV`): new. The refused variant has a
  red border and "GitHub didn't accept this token."

- [ ] Phone app / Updates / Version (`l7Syv5`), `· TestFlight` (`WOfmG`): new. `githq 0.3.0` with "Updates come from
  the App Store."; `githq 0.3.0 (214)` with "A Development build from TestFlight. Updates come from TestFlight."

- [ ] Phone app / Changelog / Change (`gYyuS`): new. A wrapping change title with `#n · by @author` below it.

- [ ] Phone app / Changelog / Release · 0.3.0 (`FjcyV`), Phone app / Changelog / Development · list (`B3ENZ`): new.
  The contents of the open fold.

- [ ] Phone app / Changelog / Block (`KkQu3`), `· Development` (`lENDl`): new. A `Changelog` group header with "All
  releases on GitHub" (or "All commits on GitHub"), then the version cards: 0.3.0 open and Running, followed by
  0.2.0, 0.1.2 and 0.1.1; or Development since 0.2.0 open, followed by 0.2.0 and 0.1.2.

- [ ] Phone app / Settings / Sections (`O0Cgk`): new. `Phone / Settings / Sections`, then a `This app` group with an
  Updates row (`circle-arrow-down`, value `0.3.0`).

## Round 2 · agent brief

Asked: restore the 1200 px gap between the platforms row and the web and brand row, which round 1 shrank to 149 px by
making `App · Mobile` (`jy6bO`) 1051 px taller. Changed: the web and brand row moved down 1051 px (top y 143498 →
144549), so it starts 1200 px below `App · Mobile`'s bottom (143349); nothing else moved or changed.

- [ ] Landing — githq.dev (`JJOFX`), Landing — githq.dev (mobile) (`ucqck`), Landing — motion storyboard (`XCfAD`),
  Landing · Download page (`jv9Tp`), Landing · Hero picture as built (`ykYxo`), Docs · githq.dev/docs — template
  (`I5wWZ`), Logo — git/hq (`S5J7kt`), App icons — generated (review) (`nCTdq`), OpenGraph images (`PiKGF`): moved
  down 1051 px, y 143498 → 144549.

<div align="center">

<a href="https://githq.dev"><img src="docs/assets/readme/wordmark.svg" alt="githq" height="80"></a>

All your repos at the speed of thought.

[githq.dev](https://githq.dev) · [Design](docs/design/githq/README.md) · [Issues](https://github.com/kedrzu/githq/issues)

[![Deploy](https://img.shields.io/github/actions/workflow/status/kedrzu/githq/deploy.yml?branch=main&style=flat-square&label=deploy)](https://github.com/kedrzu/githq/actions/workflows/deploy.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square)](LICENSE)

</div>

<img src="docs/assets/readme/demo.webp" alt="githq in use: ⌘K finds an issue across every repository, S moves it to In Progress at once while GitHub is still saving, and ⌘K opens the project's board with the card already moved" width="100%">

<p align="center"><sub>⌘K to find an issue in any repository · <kbd>S</kbd> to set its status · no spinner anywhere. Recorded from the real app (<code>bun run demo:readme</code>).</sub></p>

## Why

Even solo, you are leading a team now. Agents open pull requests in ten repositories while you hand out the
next issue, and GitHub shows each repository on its own pages: issues here, pull requests there, a deploy that
failed overnight in a third repository's Actions tab. What needs you gets lost in the noise. The usual answer for
the planning half is a dedicated tracker, which means a second tool, a sync, and seats to pay for once you grow.

githq is the other answer: one place for all your repositories, on the tracker you already have. Issues,
Projects, pull requests and Actions from every repository on one fast, keyboard-first screen. It shows what
GitHub has and nothing else, and every change you make is an ordinary GitHub change, visible on github.com at
once.

## What it does

- **My work** — issues assigned to you, your pull requests with checks and reviews, reviews waiting on you and
  mentions, from every repository, including other people's.
- **Your tracker, on GitHub** — tracked repositories and GitHub Projects as lists or boards, with the fields,
  views and iterations each project defines.
- **Code review** — read the diff, comment on a line, suggest a change and approve, in githq. It's an ordinary GitHub
  review, on github.com at once.
- **Stacked pull requests** — a stack shows as one entry in your lists, and you walk through it in order and merge it.
- **Actions and workflows** — a red marker on any tracked repository with a broken workflow, one list of what is
  broken across all of them, and one key from a failure to its log.
- **Keyboard first** — a command menu (<kbd>⌘</kbd> <kbd>K</kbd>) and single-key actions on the selected
  items.
- **Instant** — screens open from a copy in your browser; edits show at once and are written to GitHub behind
  the scenes.
- **Same addresses** — replace `github.com` with `githq.dev` in a link to an issue, pull request or list.

There is more on [githq.dev](https://githq.dev).

## How it works

githq is a single-page app that talks to GitHub's GraphQL API straight from your browser. What you work on is
kept in IndexedDB as a cache that can always be rebuilt from GitHub; tracked repositories and projects are
refreshed with conditional REST requests, which cost nothing from your rate limit when nothing changed.

The app is static files on Cloudflare. The only code that runs on a server is one stateless Worker that serves GitHub's
OAuth token endpoints (sign-in on the web and the desktop, refresh, revoke), because they need the client secret, and
passes on the two Device Flow requests of a sign-in through an organization's own OAuth App, which GitHub answers with
no CORS. It has no database and never sees your issues. The design and every decision behind it, with the evidence, are
in [`docs/design/githq/`](docs/design/githq/README.md) and [`DECISIONS.md`](docs/design/githq/DECISIONS.md).

## Permissions and privacy

githq is a GitHub OAuth App. It asks for three scopes and needs all of them:

- `repo` — read and edit issues and pull requests and read the code they change, private ones included. GitHub
  has no narrower scope for that, so the consent screen reads as full repository access; githq touches only issues,
  pull requests and the code they change, and projects.
- `project` — read and edit GitHub Projects.
- `read:org` — list your organizations, to filter by owner and to tell which one hides its private data.

Your token stays in your browser's `localStorage`, and your data goes from the browser to `api.github.com`.
When you review a pull request, the contents of the files it changes stay in your browser until you sign out, so
that it reopens at once.
The Worker handles the code and the token in memory during sign-in, stores nothing and logs neither;
Cloudflare's own request logs still record that a request happened. githq counts sign-ins, token renewals, sign-outs,
installer downloads and visits to the landing page and the docs, as anonymous totals — never your login, your token or
anything about your repositories — and you can turn that off in Settings → Privacy
([what is counted](https://githq.dev/docs/how-it-works/privacy-and-permissions#usage-statistics)). You can revoke
access at any time under GitHub → Settings → Applications → Authorized OAuth Apps. An organization that
restricts OAuth Apps keeps its private repositories hidden until an owner approves githq, or it creates an OAuth App
of its own and everyone signs in through that, with its client ID: githq never gets that app's secret, so it can't
revoke its tokens on sign-out
([how](https://githq.dev/docs/getting-started/sign-in-and-install#your-organisations-own-app)).

## Status

githq is young and moving fast. It is planned in the open in
[GitHub Issues](https://github.com/kedrzu/githq/issues) and worked from githq itself. Expect rough edges, and
please report them.

## Development

A Nuxt 4 single-page app and one Cloudflare Worker, on bun workspaces and Nx.

```sh
bun run setup   # install, generate, build
bun run dev     # the app on http://localhost:8787
```

Without the OAuth App's client secret from the secret store, the sign-in screen
of a development build takes a personal token — `gh auth token` works. Working on the design (`githq.pen`) needs
`bunx pen login` once per machine. The rest of the commands, the checks and how we work are in
[`AGENTS.md`](AGENTS.md).

## Security

Please report vulnerabilities privately through
[GitHub's private vulnerability reporting](https://github.com/kedrzu/githq/security/advisories/new), not in
public issues.

Use it in the browser at [githq.dev](https://githq.dev), or install the desktop app.

## Desktop app

The desktop app is githq in its own window, with the app's files inside the installer. You sign in with a short
code that you enter on github.com, and GitHub hands the token straight to the app. The token stays in your
system's keychain. The app updates itself: a new version downloads in the background, and the status bar offers a
restart when it's ready.

**Download:** [the latest release](https://github.com/kedrzu/githq/releases/latest) on GitHub.

- **macOS** (Apple Silicon or Intel): the `.dmg` for your Mac. The app is signed and notarized by Apple.
- **Windows** (x64): the `-setup.exe` installer. Builds are not signed yet, so SmartScreen warns about an
  unrecognised app: choose **More info → Run anyway**. With Smart App Control turned on, Windows 11 blocks unsigned
  apps outright, and the only way past it is turning Smart App Control off. Signed builds are planned (see below).
- **Linux** (x64): the `.AppImage` or the `.deb`. Both update themselves when you click Restart; the `.deb` asks for your
  password then. The keychain is the Secret Service (GNOME Keyring, KWallet). Without one, githq asks you to
  sign in at every launch.

**Update streams:** Stable is released now and then. On macOS and Linux you can follow Development instead, in Settings →
Updates: a build of every push to `main`, minutes after it lands, and it may have bugs. It's the
[Development release](https://github.com/kedrzu/githq/releases/tag/development).

**Uninstalling:** on macOS, move githq from Applications to the Bin. On Windows, use Settings → Apps → Installed
apps → githq → Uninstall. On Linux, delete the AppImage, or remove the package (`sudo apt remove githq`). Signing out first removes the token from your keychain and the copy githq keeps on your disk, including
the contents of files from pull requests you reviewed. Otherwise, delete the `dev.githq.desktop` entry from the keychain
yourself, and the copy stays in the app's data folder until you delete it.

## Code signing policy

This policy covers the githq desktop app published on this repository's
[Releases](https://github.com/kedrzu/githq/releases).

**Signing status.** macOS builds are signed and notarized with the owner's Apple Developer ID. Windows builds are not signed
yet; the project plans to apply to the SignPath Foundation for free code signing for open-source projects. Every build is
made by GitHub Actions on GitHub-hosted runners. A Stable build comes from a version tag that
[the release workflow](.github/workflows/release.yml) creates in this repository, and is published after it is checked. A
Development build comes from a commit on `main` whose checks passed ([its workflow](.github/workflows/development.yml)), and is published
automatically; it is never offered to anyone on Stable.
Updates are signed with the project's updater key, and the app refuses an update whose signature doesn't verify.

**Team roles.**

- Authors and committers: [Michał Kędrzyński (kedrzu)](https://github.com/kedrzu), the repository owner and its
  only member with write access.
- Reviewers: [kedrzu](https://github.com/kedrzu). Every pull request from anyone else is reviewed before it is
  merged.
- Approvers: [kedrzu](https://github.com/kedrzu). Every release is approved before it is published or signed.

Members of these roles use multi-factor authentication on GitHub and on any signing service.

**Privacy.** The desktop app collects no personal data and sends none of your data anywhere but GitHub. It talks to
these hosts and no others:

- `api.github.com`, for your issues, pull requests, the code they change and projects, and for any change you make, on your behalf
  with your token;
- `github.com`, to sign in through your organization's own OAuth App with a device code, and to check for and
  download updates from this repository's GitHub Releases;
- GitHub's image hosts (`avatars.githubusercontent.com` and other `*.githubusercontent.com` hosts), for avatars
  and images in issues;
- `githq.dev`, githq's own sign-in service, only to trade the code GitHub gives at sign-in for your token, to renew
  the token, which GitHub makes expire after 8 hours, and to revoke it at GitHub when you sign out.

Signing in through githq's own app happens in your browser: GitHub sends it back to the app on `127.0.0.1`, and the
tab then shows a githq.dev page.

**Anonymous usage counts.** When githq.dev creates, renews or revokes a token, it adds one to a count of sign-ins,
renewals or sign-outs, so we know roughly how many people use githq. A count holds only the event and that it came
from the desktop app: no GitHub login, token, IP address, device, country, nor anything about your repositories, issues
or pull requests. It can't tell one person from another, and nothing is sent for it beyond the sign-in, renewal or
sign-out itself. Turn it off in Settings → Privacy → **Share usage statistics**; githq works the same either way
([what githq counts](https://githq.dev/docs/how-it-works/privacy-and-permissions#usage-statistics)).

Your token stays in your system's keychain. The copy of your GitHub data stays on your computer. Links you open
go to your own browser. What GitHub does with these requests is
covered by the [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

## License

Copyright 2026 Michał Kędrzyński.

githq is free software under the [GNU Affero General Public License v3.0](LICENSE): use it, change it and run it
for any purpose, commercial included. If you run a modified githq as a service for others, you must offer them
its source under the same license.

The license covers the code only, not the githq name, logo or the githq.dev domain: a fork ships under its own name.

## Contributing

Contributions are welcome. Before your first pull request is merged you sign the
[Contributor License Agreement](CLA.md) by leaving a comment on the pull request; a bot asks for it. You keep
the copyright to your contribution; the agreement also lets the maintainer offer the project under other terms
later. Today githq is offered under the AGPL only.

<br>

<div align="center"><sub>githq is not affiliated with GitHub, Inc.</sub></div>

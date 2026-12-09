# Sign in and install

You can use githq in your browser, as a desktop app or on your iPhone. Either way you sign in with your GitHub account,
and nothing else: there is no githq account to create.

## In your browser

1. Go to [githq.dev](https://githq.dev), choose **Sign in**, then **Sign in with GitHub**.
2. GitHub shows its consent screen for githq. It asks for access to your repositories, your projects and your
   organisations. [Privacy and permissions](../how-it-works/privacy-and-permissions.md) explains each one.
3. Approve, and GitHub sends you back to githq, signed in.

The first time, githq asks which repositories and projects to track. See
[Choose what to track](./choose-what-to-track.md).

The browser keeps you signed in until you sign out. Every githq tab in that browser shares the same session, so signing
out in one tab signs out the others. githq works in a phone's browser too.

::: info
If you cancel on GitHub's screen, nothing is shared with githq, and you are back on the Sign in page. If GitHub grants less than githq asks for, githq says it
didn't get the access it needs and stays signed out. Sign in again and approve every permission.
:::

## The desktop app

The desktop app is githq in its own window. Its files ship inside the installer, so it starts without a network and
runs exactly the version that was released.

Download it from [githq.dev/download](https://githq.dev/download), or from
[the latest release](https://github.com/kedrzu/githq/releases/latest) on GitHub.

|System|What to download|Notes|
|-|-|-|
|macOS, Apple Silicon|The `.dmg` for Apple Silicon|Macs with an M chip. Signed and notarized by Apple.|
|macOS, Intel|The `.dmg` for Intel|Older Macs. Signed and notarized by Apple.|
|Windows x64|The `-setup.exe` installer|Not signed yet: see below.|
|Linux x64|The `.AppImage` or the `.deb`|The AppImage works on most distributions. The `.deb` asks for your password when an update installs.|

::: warning Windows
Windows builds are not signed yet, so SmartScreen warns about an unrecognised app. To continue, choose **More info**,
then **Run anyway**. With Smart App Control turned on, Windows 11 blocks unsigned apps outright, and the only way past it
is turning Smart App Control off.
:::

### Signing in to the desktop app

The desktop app signs in in your browser:

1. Choose **Sign in with GitHub**. Your browser opens GitHub's consent screen.
2. Approve githq there. GitHub sends your browser back to the app on this computer, and the tab says you can close it.
3. The app's window comes to the front, signed in.

If the browser tab got lost, choose **Open GitHub again**; **Cancel** stops the sign-in. githq stops waiting after 10
minutes. The app keeps the token in your system's credential store: Keychain on macOS, Credential Manager on Windows,
the Secret Service (GNOME Keyring, KWallet) on Linux.

::: info
If githq can't reach your system's credential store, for example on a Linux desktop without a Secret Service, the
sign-in screen says so. You can still use githq, but you sign in again every time you open it.
:::

### Updates

The app updates itself from githq's GitHub Releases. A new version downloads in the background, and githq offers to
restart when it is ready. Until you restart, you stay on the version you have.

**Settings → Updates** shows the version you are on and has **Check for updates**. On macOS and Linux it also has the
**Update stream**, for this device only:

- **Stable**: official versions, released now and then.
- **Development**: a build of every push to `main`, minutes after it lands. You get what is new first, and a build may
  have bugs. The [Development release](https://github.com/kedrzu/githq/releases/tag/development) holds the newest one.

An app installed from a Stable version follows Stable until you change it; a Development build follows Development.
Windows follows Stable only.

### Uninstalling

Sign out first: that removes the token from your credential store and deletes the copy of your GitHub data on this
computer. Then:

- **macOS**: move githq from Applications to the Bin.
- **Windows**: Settings → Apps → Installed apps → githq → Uninstall.
- **Linux**: delete the AppImage, or remove the package (`sudo apt remove githq`).

If you uninstall without signing out, delete the `dev.githq.desktop` entry from your credential store yourself. The
copy stays in the app's data folder until you delete it.

## The iPhone app

The iPhone app is githq on your iPhone, with iOS 17.4 or later. It will be published on the App Store soon.

To sign in, choose **Sign in with GitHub**. iOS opens GitHub's consent screen in its own sign-in sheet; if you are
already signed in to GitHub in Safari, you only approve githq there. The sheet closes by itself, and the app is signed
in. **Sign in with your organization's app** works on the iPhone too, as described [below](#signing-in-with-it).

The app keeps the token in the iPhone's Keychain, on this device only. To leave, sign out first, so that githq
revokes the token, then delete the app. iOS keeps Keychain items after an app is deleted, so githq clears any token
left there the next time it is installed.

## Signing out

Sign out from the menu on your account at the bottom of the sidebar, from **Settings → Account → Sign out and clear**,
or by typing "sign out" in the command menu. Signing out:

- deletes the copy of your GitHub data kept on this device;
- asks GitHub to revoke githq's token, so it can't be used again;
- changes nothing on GitHub.

Signed in through [your organisation's own app](#your-organisations-own-app), githq can't revoke the token: see
[Signing out](#signing-out-of-an-organisations-app) there.

Signing in again downloads everything anew.

## When an organisation hides its repositories

Some organisations let only the apps they have approved see their private data. Until an owner approves githq, GitHub
hides that organisation's private repositories and projects from githq; its public ones still show. githq marks such an
organisation, and **Settings → Account** lists your organisations, with **Request approval** next to each one that
hides its data. See [Privacy and permissions](../how-it-works/privacy-and-permissions.md#organisations-that-restrict-apps).

Instead of asking for approval, your organisation can create an OAuth App of its own for githq. See below.

## Your organisation's own app {#your-organisations-own-app}

GitHub lets an OAuth App that an organisation owns see that organisation's private data, with no approval needed. So an
organisation that restricts apps can create its own OAuth App, and everyone in it signs in to githq through that app
instead of githq's. githq gets only the app's client ID, which is public, never its client secret, and the
organisation ends everyone's access at once by deleting the app.

The app must belong to the organisation. An app created under a member's personal account gets no such access.

### Creating the app

Someone with owner or app manager rights in the organisation does this once. githq walks through the same steps on
the page behind **Sign in with your organization's app**: given the organisation's login, it builds the link below,
which you can copy and send to an owner.

1. Open `https://github.com/organizations/<organisation>/settings/applications/new`, with the organisation's login in
   place of `<organisation>`.
2. Fill in the form, leave the rest as it is, and choose **Register application**:
   - **Application name**: `githq`, or any name. GitHub shows it to everyone who signs in.
   - **Homepage URL**: `https://githq.dev`.
   - **Authorization callback URL**: `http://localhost`. GitHub's form requires one; githq doesn't use it, since it
     signs in with a code, so any address works.
3. On the app's page, tick **Enable Device Flow**. githq signs in with a code you enter on GitHub, and that is off for
   a new app.
4. In **Optional features**, opt out of expiring user tokens. An expiring token can be renewed only with the app's
   client secret, which githq never gets.
5. Optionally, upload a logo on the app's page. githq's step offers its icon under **Download icon**; with it there,
   people recognise the app on GitHub's consent screen.
6. Share the **Client ID**, shown under the app's name, with your team. Don't share a client secret: githq never asks
   for one.

### Signing in with it

1. On githq's Sign in page (in the desktop app, its first screen), choose **Sign in with your organization's app**.
2. Paste the client ID and choose **Continue**. githq shows a code.
3. Choose **Copy code and open GitHub**, paste the code at `github.com/login/device`, and approve. GitHub's screen shows
   your organisation's app by its own name and logo, so you can tell it's the right one. githq carries on by itself.

githq refuses the sign-in, and says what to change, when the app has Device Flow off, when its tokens expire, or when
GitHub grants less than `repo`, `project` and `read:org`.

**Settings → Account** shows that you're signed in through your organisation's app, with a link to its page in your
GitHub settings, where you can review or revoke its access. Requests for an organisation's approval lead to that app's
page too. If the organisation deletes the app, or someone revokes its access, githq signs you out and opens the
organisation app's page with the client ID filled in.

### Remembered apps

After signing in through an organisation's app, this browser, or the desktop app, remembers it: its client ID, and the
organisation's login if you gave it. It stays remembered after you sign out, and the Sign in page shows it as a button
that goes straight to the code. **Use another app** signs in through a different one, and the × beside an app forgets
it, on this device only.

### Signing out of an organisation's app {#signing-out-of-an-organisations-app}

Signing out deletes githq's copy of your data and the token on this device, as always, but the token stays valid on
GitHub: revoking it takes the app's client secret. Revoke it yourself from the link in **Settings → Account**, or in
your GitHub settings under **Applications → Authorized OAuth Apps**. GitHub keeps up to 10 tokens per person and app,
and signing in an eleventh time revokes the oldest.

How the sign-in reaches GitHub, and what githq's sign-in service sees of it:
[Privacy and permissions](../how-it-works/privacy-and-permissions.md#your-organisations-own-app).

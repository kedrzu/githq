# githq as an iPhone and Android app

githq is a fast, keyboard-first client for GitHub Issues, pull requests and Projects across all your repositories
([the app's own design](../githq/README.md)). It already runs in a browser and as a desktop app, and it is getting a
layout for a phone ([the phone layout](../mobile/README.md)). This design is the app you install from the App Store,
and later from Google Play, that shows the same phone layout.

## Why

The owner wants to reach all of their GitHub work from a phone as comfortably as from the computer. The phone layout
makes githq usable in a phone's browser, but a browser tab still costs: Safari's own bar takes about 80 px of a list's
height on a 390 × 844 phone, githq is one tab among many rather than an icon on the home screen, and a link to
github.com opens in GitHub's world instead of githq's. An installed app removes that.

It is meant for anyone, not only the owner: published on the App Store, passing its review, and then on Google
Play. iOS comes first, so the owner can live with it on their own iPhone.

## What is different once it exists

You install githq from the App Store, sign in with GitHub once, and from then on tapping the icon shows My work at
once, even on the train with no signal, from the copy githq keeps on the phone. The screens are the phone layout you
know from the browser, with the whole height of the screen for the list.

## The app carries its own code

The app could have been a thin window onto githq.dev, picking up every change the moment the website deploys. It is
not: like the desktop app, it ships the built web app inside the bundle
([why the code ships inside](DECISIONS.md#d1)). A thin window cannot start with no network, the code that holds a
GitHub token with access to your repositories would be whatever the website serves that minute, and Apple turns down
apps that are a website repackaged.

The price is updates. The desktop app updates itself from GitHub Releases, but an iPhone app may not download new
code that changes what it does, so every change reaches the phone only with a new build through Apple's review. The
app on the phone will trail the website by days, and that is accepted.

The app is built with Tauri, the same as the desktop app, as one more target of the same project
([why Tauri](DECISIONS.md#d2)). The desktop app's native side already signs in, keeps the token in the system's
keychain and opens links, and the same code reaches a phone; only iOS's sign-in sheet needs a little Swift of our own.

The web app inside is built for the phone specifically, as it is for the desktop: what both apps share goes into
both, and what only one of them needs — the desktop's updater and window controls, the phone's reviewer sign-in below
— is left out of the other ([one build for phones](DECISIONS.md#d7)). On a phone there is no update button and no
choice of stream in Settings: iOS updates the app, and which stream you are on is whether you installed it from
TestFlight or the App Store.

## Signing in

Signing in is the first screen a new user meets, so it has to be one tap. You tap Sign in with GitHub, iOS's own
sign-in sheet slides up with GitHub's consent page — already signed in if you use GitHub in Safari — you tap
Authorize, and the sheet closes on its own: GitHub sends it back to a githq.dev address, which the sheet recognises
as githq's and hands to the app instead of opening. It is the website's sign-in, through githq's small token
service, not a code you copy to github.com ([how the phone signs in](DECISIONS.md#d8)). It needs iOS 17.4 or later. The token service
already sees every token when it renews it every eight hours, so keeping it out of the first sign-in would protect
nothing.

The desktop app reached the same conclusion on its own: it now opens GitHub's consent page in the browser and takes
the answer back on a port of its own computer, and the code you copy to github.com is left only for an
organization's own OAuth App ([how the desktop signs in](../githq/DECISIONS.md#d23)). The phone keeps that second way
too: someone whose organization runs its own app for githq signs in with it on the phone as everywhere else, on a
page laid out for the phone, with a copy button for every value to type into GitHub's form
([the organization's app on the phone](DECISIONS.md#d11)).

The token stays in the iPhone's Keychain, which iOS keeps even after the app is deleted. Deleting the app usually
means "forget me", so the first launch after an install forgets any token an earlier install left there
([forgetting on reinstall](DECISIONS.md#d9)). Sign-ins, token renewals and sign-outs in the phone app are counted in
githq's anonymous usage statistics as the iPhone app's, apart from the desktop's
([the phone in the statistics](DECISIONS.md#d13)).

One more door exists only in the phone app: a small "Sign in with a token" link. It is for Apple's reviewers, who
cannot get past GitHub's own sign-in page with a shared account — GitHub asks a new device for a code sent by email,
or for a second factor — so they paste a token of a demo account githq keeps for them
([the reviewer's way in](DECISIONS.md#d6)). The account is `githq-review`, and a script fills it with repositories,
issues, pull requests and a project to look at ([the demo account](DECISIONS.md#d12)). A token GitHub turns down is
told apart from GitHub being out of reach, so a reviewer on a bad connection is not told their token is wrong
([refused or unreachable](DECISIONS.md#d10)).

## Getting builds to phones

The phone joins the desktop app's two streams of releases rather than getting its own
([how builds reach phones](DECISIONS.md#d5)). Every merge to `main` that changes code builds the desktop's
Development stream, and now also an iPhone build that goes to TestFlight: the owner, as a tester, has what they
just merged on their phone minutes later. When the owner says to release, the same release that publishes the
desktop app is submitted to the App Store and goes out as soon as Apple approves it. If Apple turns it down, the
phone skips that version and gets the fix with the next one. While Apple still has the previous version, App Store
Connect takes no new one, so a release published then reaches the App Store only once the submission is run again
after Apple is done with the earlier version.

The versions are the desktop's: an iPhone only accepts three numbers as a version, so the desktop's
`0.3.0-dev.214` becomes version `0.3.0`, build `214`. A Stable release's build is `214.1`: the Development build of
the same commit may already have taken `214` for that version, and App Store Connect takes a build number only once.

## Left for later

- Android: the same app and the same build for phones; its token store needs a little Kotlin at start-up.
- githq.dev links opening in the app instead of Safari. The file Apple checks is already on githq.dev, for the
  desktop's links; the phone app joins it. Links to github.com cannot
  open in githq: that domain is GitHub's.
- Being reviewed by Apple will show what this design did not foresee.

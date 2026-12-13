# Threat model

What could go wrong for the client's security, and the rules, the behaviors or the decision that answer each threat, where something does (SEC-16). It covers what is built, and each change that builds or changes something that a requirement of the bar speaks of brings it up to date. [The map of the security bar](security-bar.md) places the bar's requirements.

## What the client is

One desktop app, in two halves ([the architecture](../architecture.md#the-two-halves)): the shell, a program that runs as the person on their device, and the window, a page that the system's webview draws. What is built of it opens a window, keeps a log, updates itself, tells the window the device's region, which it reads of the system's settings (SHELL-019), sends the API the requests that the window asks for (SHELL-020), keeps the session's tokens and the device tokens in the system's store of secrets (SHELL-027, SHELL-039), and keeps an ID of its installation in a file of its own, the device store (SHELL-033).

## What is worth protecting

| Asset | Where it is |
|---|---|
| The installed app: the code that runs as the person | The device, where an installer or an update put it |
| The key that signs updates | Its private half is with the repository's owner and in the repository's secrets, its public half in every build (ADR-0009) |
| What the log holds | The standard output, and the log file on the device (SHELL-006) |
| The telemetry: the log's lines, and a span and a measure of each try of a request | The shell's memory (SHELL-046), and the API's telemetry operations, to which the shell sends it while the deployment offers it and the person consents (SHELL-048) |
| The session's tokens, by which a request is the person's | The shell's memory, and the system's store of secrets (SHELL-027) |
| The device tokens, by which a sign-in comes from a device that the account knows | The shell's memory, and the system's store of secrets (SHELL-039) |
| The installation's ID, which each sign-in sends | The device store, a file on the device (SHELL-033) |
| What a person types to prove who they are, such as a password or a code of the second factor | The window's request, and the shell's memory while the sender sends it to the API in the request's body (SHELL-020) |

## Where trust changes

| Boundary | What crosses it |
|---|---|
| The network, between the app and the place that serves updates | The file that names the newest version, and that version's package |
| The network, between the app and the API | The requests that the window asks the shell to send, with what the shell puts in them, such as the session's tokens, the device tokens, the installation's ID and the device's name, and their answers |
| The window and the shell | The commands that the window sends, among them what a person types to prove who they are, and the messages that the shell sends, among them the answers' bodies, which hold personal data, such as a member's email address, and secrets beside the tokens, such as a setup's `secret` and the recovery codes (SEC-02 keeps the tokens alone from the window) |
| The app and the system's store of secrets | The session's tokens, and the device tokens with each one's account's ID and the hash of its email address (SHELL-039, SHELL-040), which on Linux pass the person's session bus as they are ([the `shell` spec's Design](../spec/shell.md#design), The store of secrets) |
| The app and the other programs of the device | The app's files, its log file, its device store, what it keeps in the store of secrets, its environment, and the system's settings that it reads, such as the region of the setting of how dates are written |
| The repository and what it is built from | The crates, the packages, the tools of the build, and the actions and runners of CI |

## Threats

| Threat | Answer |
|---|---|
| Whoever serves or carries the updates gives an installed app a package of their own | The app installs only a package that carries the signature of the key that it was built with, which it checks after the download and again before the install (SEC-10, SHELL-012, SHELL-014) |
| The same, with an older release that the key did sign, under a newer version's number | The signature names the version that it was made for, and the app takes it for no other. The app downloads no version that is not newer than its own (SHELL-012) |
| The file that names the newest version is read or changed on its way | A build for a person asks for it over HTTPS alone: the check of the build's settings fails where `src-tauri/tauri.conf.json` loosens that (SEC-10) |
| The private half of the key is stolen | Its holder can update every installed app. The key is kept where ADR-0009 says, with a password, and no working session reads it. The client has no way to replace the key of an installed app: a new key reaches only a newly installed app |
| The private half of the key is lost | No installed app updates any more, and each has to be installed anew (ADR-0004) |
| A release goes out that no installed app takes, such as one that another key signed | The release job publishes nothing unless each system's package carries the signature that the public half in the build's settings checks (OPS-03) |
| A release goes out whose app doesn't start, which no installed app can update away from | The release job installs each system's installer and starts the app, and publishes nothing unless each one's log holds the lines of the shell's and of the window's start (OPS-03) |
| Code that is not the app's gets into the window's page, such as markup in a text that the page shows | The page runs no script but the app's own files and loads nothing from an address outside the app (SEC-03, SHELL-002, SHELL-003), no code of the window sets markup from a string (SEC-05), and such code reaches only the commands that the window is granted by name (SEC-04, SHELL-004) |
| The log gives away something of the person | A line holds the values that [the `shell` spec's Design](../spec/shell.md#design) names (The log), with a panic's message only where it is a text of the code's own, and no text that an error carried (SEC-11, SHELL-008, SHELL-010). On macOS and Linux the log file is the person's account's alone (SHELL-006). The shell cuts each value of a line, and refuses a line of the window's that is not as SHELL-009 says |
| The window's page floods the log | The log file never holds more than a fixed size (SHELL-007) |
| The telemetry gives away something of the person, or leaves the device without their consent | A record holds a line's values (The log, above), or a try's span and measure, whose attributes the one list of CODE-22 bounds, with the operation's path in place of an address, so with no ID and no query (SHELL-047, SEC-11). The shell sends only while the deployment offers the telemetry and `startup` read that the person consents, holds nothing while it keeps no session's tokens, and drops what it holds where the session ends, the deployment stops offering the telemetry or the person doesn't consent (SHELL-046, SHELL-048 to SHELL-050, STARTUP-010). It sends through the sender, over the TLS that checks the API's certificate (SEC-06) |
| The window's page floods the telemetry | The shell holds 512 lines and 512 spans at most, and the measures of 1,024 sets of the values of their attributes (SHELL-046) |
| Whoever stands between the app and the API reads or changes a request or an answer | A build sends to an `https://` address alone, but a build of Cargo's profile `debug`, such as the one that `just dev` runs, which may send to `http://` on a loopback address: `src-tauri/build.rs` fails a build otherwise. The connection checks the API's certificate as the system checks it (SEC-06, ADR-0025), and follows no redirect ([the `shell` spec's Design](../spec/shell.md#design)) |
| An API, or what stands in its place, gives an answer that the contract doesn't document, such as a field named twice | The shell reads each answer into the type that the copy of the contract gives it before anything acts on it, and the window gets a failure where it doesn't read (SEC-09, SHELL-023) |
| An answer fills the device's memory, or never ends | The shell reads at most a fixed size of an answer (SEC-18, SHELL-025), and ends a request whose answer hasn't ended within a fixed time (SHELL-024). Of the stream, whose answer has no end, it holds at most a fixed size of a frame (STARTUP-014), and closes a stream on which no frame came within the time that STARTUP-015 gives |
| A program of another account of the device reads the session's tokens or the device tokens | The shell keeps them in the system's store of secrets alone (SHELL-027, SHELL-039, SEC-01), from which a program that a second account started in its own context read none, on each system ([the `shell` spec's Design](../spec/shell.md#design), A second account). On macOS and Linux the device store is the account's alone (SHELL-035) |
| A copy of the app's files, such as a backup, gives away the session | No code writes a secret to a file of the app's (SEC-01), and the device store holds the installation's ID alone (SHELL-033) |
| What a person typed to prove who they are leaks on its way | The window's page runs no script but the app's own (SEC-03), the shell sends it to the API alone, over TLS that checks the API's certificate (SEC-06), but from a build of Cargo's profile `debug`, which may send to `http://` on a loopback address, as the threat of whoever stands between the app and the API says, no line of the log holds it (SEC-11), and no code writes it to a file. The shell's memory holds it in types that clear nothing, which [the map](security-bar.md)'s V3.4.1 places |
| A token outlives the session that it was given for | The shell removes the session's tokens when the API answers the person's sign-out or the account's deletion with 204 (SHELL-031), and where the API refuses them as `request.unauthenticated`, or refuses their refresh as `auth.session_expired` or `auth.invalid_refresh_token` (STARTUP-006, STARTUP-007). The device tokens stay at a sign-out, as the plan's line Leaving a session says and ADR-0037 decides, which [the map](security-bar.md)'s V3.5.3 places |
| Code in the window's page sends the API a request of its choosing, or learns a secret from an answer | The window sends only the operations of the copy that the shell's command takes, parsed into their types (SHELL-021), and no answer that it gets holds a session's token or a device token (SEC-02) |
| A dependency has a vulnerability, or is not what it claims to be | Each half's dependencies resolve from a lock file (CODE-01), the crates come from crates.io alone (`deny.toml`), and CI fails on a listed advisory (SEC-12) |
| An action of CI is changed under its name | The workflows name each action by a commit's full ID (CODE-01) |
| A person takes an installer that is not the template's | The template's installers carry no certificate's signature (ADR-0008), so a person tells them by where they come from: the repository's releases, over HTTPS |

## What is not answered

- **Another program that runs as the person.** It can read and change the app's files, among them the installed app where the system installs it into a directory of the person's own, and it can start the app with an environment of its choosing. Tauri reads the variable `TAURI_WEBVIEW_AUTOMATION` from that environment, and where it is `true`, lets a driver read and press in the window. On Windows and on Linux it can read the session's tokens and the device tokens from the store of secrets (ADR-0033), and on Linux also on their way to it over the person's session bus, since the shell's session with the Secret Service is `plain`. On macOS a second build's read of them got no answer within 45 seconds, and on Intel's chips the system's dialog asked the person for the keychain's password ([the `shell` spec's Design](../spec/shell.md#design), A second build on macOS). The client doesn't defend the person's account against itself.
- **The tools that the build downloads.** Tauri's bundler fetches the programs that make an `.AppImage` when it first builds one, and it names one of them, the one that packs the `.AppImage`, by a release that moves. The client's build unpacks what that program packed, and packs it again behind the runtime that the repository holds (CODE-11). The other programs are taken as Tauri gives them, and so are the files that they gather, but for the kinds that the build takes out and the compiled schemas, which it makes anew (CODE-11). The license files that the notices take from crates' source repositories are held to their checksums in `about.toml`.
- **A package of any size.** The shell holds a downloaded package in memory until the restart, and Tauri's updater bounds no download. Whoever serves the updates, or stands in for that place, can serve a package that fills the device's memory before any signature is checked.

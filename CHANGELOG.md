# Changelog

What each release changes, for the forks that port it. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the versions follow semantic versioning, as [docs/operations/releases.md](docs/operations/releases.md#what-a-release-is) says how a release takes its version.

Each final release has a section here, under its version and its date, which `just release` asks for before it releases the version ([Before a release](docs/operations/releases.md#before-a-release)). Beside what the release added, changed, removed and fixed, the section holds:

- **Security:** each fix of a vulnerability, marked as one, so a fork ports it first ([SECURITY.md](SECURITY.md)).
- **Upgrade notes:** what a fork does to take the release.

A prerelease has no section: what it holds stays under Unreleased until the final release of its number.

## [Unreleased]

### Added

- The walking skeleton: an app that opens a window, keeps a log, and updates itself from the repository's releases, as an installer for Windows, macOS and Linux, with the tasks and the checks that build and test it.
- The components that the screens are built from, written in React on HeroUI's parts and on Beautiful UI's source (ADR-0028): the button, which shows a spinner and takes no press while it works, the fields, the overlays and the toasts, the table, the tabs, the sidebar, the quick-response (QR) code, the icons, and the others that the components' spec covers, with the kit's tokens in a light and a dark theme, its two typefaces, and their look in the colors of the system's contrast theme and while the system asks for more contrast. `just kit-check` compares each with the kit's preview of it.
- The function that writes a date, a time and how far off a time is in the form of the device's region, which the shell reads of the system's setting, and the function through which an area's code reads its words, in English (ADR-0024), with the words that React Aria writes itself in the window's language where React Aria carries it (ADR-0029).

- The types that are made from the copy of the API's contract, in both halves, and `just contract`, which takes a newer contract as the copy and makes them again. CI fails where they are behind the copy.
- The sender: the shell sends the API each request of an operation that the window asks for, and nothing of one that the contract doesn't take, and gives the window the answer, with its `etag` where the contract documents one, or a refusal, no answer, an answer that the contract doesn't document, or a refusal that the app answered itself. The API's address is a setting of the build: a build fails where it names none, or one that is not `https://`, but for `http://` on a loopback address in a build of Cargo's profile `debug`, such as `just dev`'s.
- The start of the window: it reads the API's capabilities, and then the session that the system's store of secrets holds, with a spinner until it has read both, and a panel that says the server can't be reached, with a button that tries again, where it can't.
- A session across starts: where the API refuses a request because its access token has expired, the shell refreshes the session's tokens, one refresh at a time, and sends the request again, and where the API says that the session has ended, the shell removes its tokens and tells the window. `just dev` runs against an API that serves the contract on the same machine ([docs/operations/ci.md](docs/operations/ci.md#running-the-app-against-an-api)).
- The sending of telemetry: while the deployment offers the clients' telemetry and the person has agreed, which `startup` reads from the API, the shell sends its log's lines, a span of each try of a request, but where the system's generator of random numbers gives no number, and how long each such try took to the API's three telemetry operations, every 60 seconds, as the OpenTelemetry Protocol's JSON. It holds them from the app's start until it has read the system's store of secrets, and from then on while a session is kept, and drops what it holds where the session ends, the deployment turns the telemetry off or the person doesn't agree. A product's operator lists the app's identifier and its metric in the deployment's configuration, as the guide to starting a product says.
- The refresh of the session's tokens before their access token expires: the shell counts the time that the API's answer gave the token from the answer's own date, so a device whose clock is wrong refreshes on time, and refreshes once three quarters of it has passed, also when the device slept meanwhile.
- The stream: while a session lasts, the shell holds the API's stream of events open, takes it up again after the last event that it read whenever it ends or goes quiet, passes each event to the window, and stops or starts the sending of telemetry where the person's consent changes elsewhere. Where the API says that it couldn't replay all that the window missed, the window reads the session again.
- Where the API refuses a request because the account owes a step, such as confirming its email address, or because the deployment turned a feature off, the shell tells the window, which reads the session or the capabilities again, and the request ends with that refusal's code.
- A request that the app sends while it may send its telemetry carries the trace context of its span, so the app's span and the API's spans of the request are one trace, and what the app sends of its log's line about each try that is a span holds that span's IDs. A try that got no answer is measured as a timeout or a connection's failure, and one that the app couldn't make as another failure, `_OTHER`.
- The toasts through which a screen says that an action failed and the person can fix nothing: each stays until it is closed, names what was tried, and quotes the refusal's trace reference, with a button that copies the whole trace ID to the system's clipboard, or, after too many requests of a control that is no button, says when the person can try again, and one toast, however many requests fail, says that there is no connection. The toast that says an action is done leaves by itself after 4 seconds.
- Signing in with an email address and a password, and, for an account with an authenticator app, with the app's code or one of its recovery codes, with what the API refuses said beside each field or under the button, and the line that says why where the session ended.
- Verify your email, the first step that an account owes before the app: the person proves the account's address with the code of an email to it, asks for a new code, which a toast that leaves by itself confirms, or signs out, after which Sign in shows.
- The window's menus and keys: on macOS the system's standard menus, through which a field takes the system's keys, such as copy and paste; a right-click shows the webview's menu on a text field and on selected text alone, and no longer its menu of a browser's items, such as Reload, elsewhere; and on Windows the webview's browser keys, such as F5, which reloaded the window, do nothing.

### Upgrade notes

None: no final release came before this one.

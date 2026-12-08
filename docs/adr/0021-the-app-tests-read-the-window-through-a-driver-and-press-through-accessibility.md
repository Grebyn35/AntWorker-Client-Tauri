# ADR-0021: The app tests read the window through the system's own driver, and press through its accessibility interface

## Context

An app test runs the built app, with its shell and its window, and proves what takes both halves, the window's limits among it (ADR-0018). To read and to press in the window of a running app, a test needs a driver for the webview that draws it.

Tauri's documentation was read for this decision, on 2026-12-06. It names a driver for the webview of Windows and one for the webview of Linux, which a program of Tauri's own, `tauri-driver`, starts and speaks to, and it says of the third system: "macOS has no WKWebView driver tool available". For all three systems it recommends a service of the WebdriverIO project, which on macOS "runs an embedded WebDriver server inside your app", through a plugin that is built into the app under test and granted to its window.

The check that shows an update from end to end has to press a button in an installed app on each system (ADR-0004), macOS among them.

On 2026-12-07 the app tests ran on GitHub's runners through `tauri-driver`. On Linux each test's session opened. On Windows none did: the driver of the webview answered "session not created: DevToolsActivePort file doesn't exist" while the app ran, with the driver that the runner brings and with the one of the version of the runner's webview.

The alternatives were:

- the service with its plugin on every system, which puts a plugin and a grant into the app under test that no person's build has, in the tests that prove what the window is granted, and brings a JavaScript test runner with its packages for the app tests alone;
- the plugin on macOS alone, which leaves the same difference on one system;
- no app test, and the window's limits read from the build's settings alone, which shows what the settings say and not what a webview does with them.

## Decision

- **The app tests speak the WebDriver protocol themselves,** from the test support, to `tauri-driver`, which starts the system's own driver. The app under test holds nothing for them.
- **An app test that needs a driver runs on Linux.** On the other two systems the window's limits are held by the checks of the build's settings and of the window's grants, whose files are the same for the three systems (SEC-03, SEC-04).
- **On macOS and on Windows the check of an update presses the button through the system's accessibility interface,** which reads the window as a screen reader does. On Linux it presses through the driver.
- **The app tests are Rust tests,** as the shell tests are, so that the two share their stand-ins (TEST-07).

## Consequences

- The app that the app tests run is built from the app's own source, with the tests' settings for its identifier and for where it asks for updates. The builds of the check of an update take, besides, a name, a version and the public half of a key of the check's own, and the check of a release's installer runs the release's own app ([Releases](../operations/releases.md#what-the-run-does)).
- What a webview does with the content policy, and what Tauri does with a command that is not granted, is proven on one of the three systems, until the driver of Windows opens a session with the app, which is an issue of the repository.
- On Linux the app tests run on a display server that draws to memory, with a window manager, which the test support starts, also where the machine has a display of its own, so that no other program's window is on it.
- Where a system gets a driver that opens a session with the app, the same tests run there.

## Status

Accepted.

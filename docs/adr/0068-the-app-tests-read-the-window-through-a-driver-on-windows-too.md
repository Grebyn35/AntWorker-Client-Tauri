# ADR-0068: The app tests read the window through a driver on Windows too

## Context

ADR-0021 has an app test that needs a driver run on Linux, since no session of the driver of Windows' webview, WebView2, opened with the app on CI: "session not created: DevToolsActivePort file doesn't exist". It says that where a system gets a driver that opens a session with the app, the same tests run there. This decision is of that one point.

Runs on CI's `windows-2025`, on 2026-12-23, with the driver's verbose log, showed why none opened:

- The driver starts the app with the variable `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS`, whose `--remote-debugging-port=0` has the webview open the port that the driver speaks to, and with the variable of the folder of the webview's data. The webview, WebView2 158.0.4370.61, was started with that folder and without the argument.
- The account of CI's runner is elevated, and Microsoft's page on secure apps says that WebView2 leaves the variable, and the values of the person's own part of the registry, unread in an elevated process, and reads those of the machine's part, `HKLM`. So it did in the runs. As a second account, which was no administrator, the driver opened a session by its variable alone.
- With the argument in `HKLM`'s value for `client.exe`, and with the driver of the webview's own version, a session opened in the elevated account too. The runner's own driver is Microsoft Edge's, which was a version ahead of WebView2, and refuses another version than its own.

What a webview does with the window differs from system to system: WebView2 showed a second button in the field of a password, and a tint over the first code box, which no run of the tests on Linux could show.

## Decision

- **The app tests that read the window through a driver run on Windows as on Linux,** but for what only the tests' own display on Linux gives, such as the color of a point of the window, and what only one system has, such as the variables of Linux's locale.
- **`just app-test` brings the driver on Windows.** `tools/windows/app-test.ps1` fetches the one of the version of the WebView2 that the machine runs, from Microsoft's host, into the build's directory, and runs none that Microsoft didn't sign.
- **In an elevated terminal, as on CI, it writes the argument into `HKLM`'s value for `client.exe` while the tests run,** and removes it after them.

The other designs:

- **The tests stay on Linux.** What WebView2 does with the content policy, with a command that is not granted and with focus would be known from the systems' documentation, and from the owner's own app.
- **The argument in the app itself, in the tests' build.** WebView2 takes it from the app elevated or not. The app under test would open a port that no person's build opens, by code that only the tests need, against ADR-0021.
- **CI's tests run as an account that is not elevated.** Every job's toolchains and caches are the runner's account's.

## Consequences

- The version of the driver is no pin of the repository's (CODE-01): it follows the webview, which Windows updates by itself, and a driver of another version opens no session.
- On Windows the tests' apps share the places that the system gives their identifier: the log, the device store, and the session's tokens and the device tokens in the Credential Manager. A test starts from none of them.
- While the tests run in an elevated terminal, the webview of each other app whose program is named `client.exe` that starts opens a port for debugging on the loopback address.
- WebView2's driver lets a script that it runs itself run a text as code, whatever the page's content policy says, so the test of that policy makes its tries in a timer of the page's.
- macOS has no driver, as ADR-0021 says.

## Status

Proposed.

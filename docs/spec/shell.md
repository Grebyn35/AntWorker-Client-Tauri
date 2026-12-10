# Shell

## Purpose

What the app does on the device that belongs to no screen ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the window and its limits, the log, the updates, with the plain line that says an update is ready, and the device's region.

## Contract

None. No behavior of the area names an operation of its row in [the plan](../plan.md#the-areas) yet.

## Boards

| Board | Behaviors |
|---|---|
| `Desk-01-Window.dc.html` | SHELL-001: the window's title and its sizes. SHELL-019: the device's region, which dates and times follow |
| `Desk-04-Update.dc.html` | SHELL-011 to SHELL-017: when the app asks for a newer version, what it does with one, what the window shows before the app, and what a restart does |

## Behaviors

### The window and its limits

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| SHELL-001 | At its start the app opens one window, whose title is the product's name. The page that the window draws is 1280 wide and 800 high when the window opens, and the window gets no smaller than a page of 1100 by 600 | ARCH-14 | `shell_001_` |
| SHELL-002 | The window's page runs no script but those of the app's own files: a script or a handler that is written into the page doesn't run, and no text is run as code | SEC-03 | `shell_002_` |
| SHELL-003 | The window's page loads nothing from an address outside the app: a script, a picture, a style, a frame, a request and a typeface that the page asks of such an address each reach no host | SEC-03, ARCH-02 | `shell_003_` |
| SHELL-004 | A command of the shell answers the window's page only where the window is granted that command by its name. The shell refuses any other command, also one of a plugin of which the window is granted another command | SEC-04 | `shell_004_` |

### The log

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| SHELL-005 | The shell writes each line of its log to the standard output and to the log file, to each of the two while it takes lines: the standard output until a write to it has failed, and the file until a line can't be added to it, as where the file can't be opened, a write to it fails, or its oldest lines can't go. A line on the standard output says that the file takes no more lines, where the standard output still takes them. A line is one JSON object on a line of its own, which holds the time, the line's level, the half that wrote it, and the name of what happened, with each of its values cut to 256 characters. The first line of a start names the app's version, but where the file can't be opened, whose line comes first, and where the app can't be built (SHELL-008) | CODE-15, ADR-0019 | `shell_005_` |
| SHELL-006 | The log file is `app.log`, in the system's place for an app's logs. On Windows that is `logs` in the directory that the app's identifier names in the person's local application data. On macOS it is the directory that the identifier names in `Library/Logs` of the person's home directory. On Linux it is `logs` in the directory that the identifier names in `XDG_DATA_HOME`, or in `.local/share` of the person's home directory where `XDG_DATA_HOME` holds no absolute path, as where it is empty. On macOS and Linux the shell makes the file, and each directory that it makes for it, for the person's account alone, also where it makes the file anew as the oldest lines go (SHELL-007) | ADR-0019 | `shell_006_` |
| SHELL-007 | The log file never holds more than 1,048,576 bytes. Where a line would take it past that, the oldest lines go first, until 524,288 bytes are left at most, and the file then starts with a whole line. Where the file ends in a part of a line when the shell opens it, as a write that failed part way leaves it, the part goes before the first line is added, and the lines before it stay | ADR-0019 | `shell_007_` |
| SHELL-008 | A panic in the shell, once its log is open, which is before Tauri's updater is set up, is a line of the log, with the place in the code that panicked. The line holds the panic's message only where the message is a text of the code's own, with nothing put into it | SEC-11 | `shell_008_` |
| SHELL-009 | A line that the window's logger sends is written to the log as the window's. The window's logger cuts each value to 256 characters. The shell takes a line whose level is `info`, `warn` or `error`, whose event is 1 to 64 of the characters `a` to `z`, `0` to `9`, `_` and `.`, and which holds at most 8 values, each of at most 256 characters, under a name of 1 to 32 of those characters that is not `time`, `level`, `half` or `event`. It refuses any other line, and writes nothing of it | SEC-04, SEC-09, CODE-15 | `shell_009_` |
| SHELL-010 | An error that nothing in the window's code caught, and a rejection of a promise that nothing handled, are each a line that the window's logger sends the log (SHELL-009): an error with the name of its kind and the file, the line and the column that it came from, a rejection with the name of its kind. A thrown value that is no error is named by its type. The line holds no text of the error | SEC-11, CODE-15 | `shell_010_` |
| SHELL-018 | When the window's code starts in the window, it gives the log a line that says so, which is in the log as the window's | CODE-15, CODE-21 | `shell_018_` |

### Updates

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| SHELL-011 | An app that an installer put on the device, as the Design reads it, asks the place that serves updates for a newer version when it starts, and again four hours after each check, with the download that it made, has ended, for as long as it runs. Any other app asks for none, such as the program that a build for the app tests leaves in the build's directory. Neither does an app of which the device can't tell whether an installer put it there, or for which Tauri's updater can't be made, whose log says so once, as a failure that the app doesn't make good | ADR-0004, ADR-0009 | `shell_011_` |
| SHELL-012 | Where the answer names a version newer than the app's own, the shell downloads that version's package without asking the person. The update is ready once the package carries the signature, for that version, of the key whose public half the app was built with. The shell then tells the window the version, by a message, and from then on answers the window's question for the ready update with it. A version that is not newer is not downloaded, and neither is the version that is ready already. A package that carries a signature of another key, of other bytes or for another version, or one that names no version, is not ready, and the window is told nothing | SEC-10, ADR-0004 | `shell_012_` |
| SHELL-013 | A check that fails, because the place can't be reached, refuses, or answers what is no release, and a download that fails, each show the person nothing: the window is told nothing, the failure is a line of the log, and the next check goes as any other | ADR-0004 | `shell_013_` |
| SHELL-014 | When the window asks for the restart, the shell installs the ready update and opens the app again. Until then it installs nothing. Where no update is ready, the restart installs nothing and fails. Where the update can't be put in place, the app runs on as it was, the failure is a line of the log, and the update stays ready | SEC-10, ADR-0004 | `shell_014_` |
| SHELL-015 | While no update is ready, the window shows no line about one. Once one is ready, whether it was ready when the window's code started or the shell says so later, the window shows the line `A new version is ready.` with the button `Restart to update`. In place of the line's words, a screen reader hears `Version 1.5.0 is ready` as a status, where 1.5.0 stands for the update's version | UI-02, UI-03, UI-10 | `shell_015_` |
| SHELL-016 | A press of the button asks the shell for the restart. While the restart is under way, the button takes no further press. Where the restart fails, the line stays, and the button takes a press again | UI-05, UI-10 | `shell_016_` |
| SHELL-017 | An app that the system's installer installed, which is the setup program on Windows, the disk image on macOS and the `.AppImage` on Linux, updates itself: after a press of `Restart to update`, the app that is installed is the newer version, and it is open again. An app that was closed without that press is still the version that was installed | ADR-0004, ADR-0008, SEC-10 | `shell_017_` |

### The device's region

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| SHELL-019 | When the window asks, the shell answers the device's region, which the system's setting of how dates and numbers are written names after its language and any script, in two letters or three digits, in capitals: `SE` of `sv-SE`, of `en_SE`, of `sv_SE.UTF-8` and of `en_SE@rg=gbzzzz`. Where the setting names no such region, as `C.UTF-8` doesn't, and where the system holds no setting, the answer is none. Where the setting can't be read, the answer is none, and the log gets a line, `region.unread`, at `warn`, with the kind of the failure | UI-12, CODE-14, CODE-21 | `shell_019_` |

## Design

**The area in the shell.** The area's part of the shell is a Tauri plugin named `shell`, so its commands are `plugin:shell|log`, `plugin:shell|region`, `plugin:shell|restart_to_update` and `plugin:shell|update_status`. `src-tauri/build.rs` names the four, which gives each a permission of its own, and `src-tauri/capabilities/main.json` grants the window each of them, and the one command of Tauri's own by which the window's code listens for a message. The shell holds the commands of Tauri's updater plugin too, which it asks itself, and grants the window none of them.

**The device.** What a shell test stands in for of the system is behind one trait, `Device`: the directory of the log file, the standard output, the time, the passing of time, whether an installer put the app on the device, the installing of an update, the opening of the app again, and the setting of how dates and numbers are written. `SystemDevice` is the system itself, which gives no directory, so that the log file is in Tauri's place for an app's logs. A shell test gives the app a stand-in for it when it builds the app, takes the window's place itself, and gives the app a place that serves updates of the test's own through the build's settings (TEST-03). The log's writer makes, reads and writes the file and its directories itself, through the standard library.

**Whether an installer put the app on the device** is read from the running program: on Windows, a mark that the build puts into the program when it makes the setup program; on macOS, a program that runs from inside an `.app` bundle, wherever the bundle is, so the `.app` that `just build` leaves in the build's directory too; on Linux, the same mark for the `.AppImage`, in a program that the `.AppImage` started. On macOS the device can't tell where the system doesn't say where the running program is.

**The device's region** is read from the system's own setting, which a webview doesn't always follow: with the region Sweden beside the language English, WebKit on macOS and WebKitGTK give `en-US` as `navigator.language` and as the locale of `Intl`, and so does WebView2 with the regional format `Swedish (Sweden)`, which it follows only where the format's language is the system's own, as with `English (Sweden)`. `SystemDevice` reads the regional format on Windows, which is `LocaleName` under `Control Panel\International` of the person's own part of the registry, the name that the system's `GetUserDefaultLocaleName` gives too. On macOS it reads the identifier of the current locale, which the system makes of the language and the region, as `en_SE`. On Linux it reads the first of `LC_ALL`, `LC_TIME` and `LANG` that holds a value, as the C library takes the locale of the time. Each read was run on its system, and gave `SE` of the regional formats `Swedish (Sweden)` and `English (Sweden)`, of the locales `en_SE` and `sv_SE` of macOS, and of `LC_TIME=sv_SE.UTF-8` beside `LANG=en_US.UTF-8`.

**Tauri's updater** is made once, when the app starts to ask for updates. What keeps it from being made stays for as long as the app runs, such as a path that holds a symbolic link on macOS ([Where an update finds nothing](../operations/updates.md#where-an-update-finds-nothing)), so the log says so once, as `update.unavailable`.

**The log.** `Log` gives each line to a thread of its own, which writes the lines in the order in which they were given, so that no caller waits for a file (CODE-07). A line's time is the device's when the line is given (CODE-20). The window's first line is that of its start (SHELL-018), which the check of a release's installer waits for (OPS-03). The values that the two loggers give a line are names of events and of kinds of failure, versions, places in the code, and a panic's message where SHELL-008 lets it in. The text that an error carries stays out: it may hold a path, with the person's name in it (SEC-11). No screen shows the file or opens it (ADR-0019).

**Updates.** The shell asks through Tauri's updater plugin, whose settings are in `src-tauri/tauri.conf.json`: the address of the place that serves updates, the public half of the key, and `requireSignedVersion`, which is what holds a package to the version that it was signed for. The package of a ready update is held in memory until the restart, so an app that is closed installs nothing, and downloads the package again at its next start. On macOS and Linux the restart puts the package in the place of the installed app, and the shell then opens the app again. On Windows the restart starts the package, which is the setup program, and ends the app: the setup program puts the newer version in place, and opens the app again.

**The line in the window.** `Desk-04-Update.dc.html` draws the line before the app with its words in a status, and the line of the sidebar with a status that a screen reader hears as its table's row of what a screen reader hears. The plain line takes the first one's words for the eye, and the table's words for a screen reader (UI-10). The status that a screen reader hears is in the page before it says anything, so that its change is announced. The line's words are hidden from a screen reader, and the words that a screen reader hears are hidden from the eye.

**The tests that read the window through a driver** are `shell_001_` to `shell_004_`, and the test of SHELL-019 that reads the region of the locale's variables, and they run on Linux (ADR-0021). The test of SHELL-017 runs on each system: it presses the button through the driver on Linux, and through the system's accessibility interface on macOS and on Windows.

## Open design questions

None.

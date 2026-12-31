# Coverage map

The areas that a client of the contract has to decide, and where each is decided. This file answers "did we miss anything?" by reading fixed lists, instead of a fresh guess each time.

## Where the areas come from

The map works down from these lists, so that an area is in it whether or not a problem has been seen there:

- **The security bar:** Level 2 of version 5.0.2 of the Thick Client Application Security Verification Standard (TCASVS) of the Open Worldwide Application Security Project (OWASP) (ADR-0015).
- **The accessibility bar:** Levels A and AA of version 2.2 of the Web Content Accessibility Guidelines (WCAG), as clause 11 of EN 301 549, version 4.1.1, applies them (ADR-0016).
- **The contract:** what `openapi.json` asks of every client that sends its operations, beside the operations themselves.
- **The design:** each kind of board in `design/export/`.
- **Tauri's documentation:** the pages of its sections `concept`, `security`, `develop`, `distribute`, `learn`, `plugin` and `reference`, in the repository `tauri-apps/tauri-docs` at commit `d4eb31fc`, each named by its path under `src/content/docs/`. A page gives no row where it is about a mobile system, an editor or a debugger, an example of a library of tests, or Tauri's own project, or where it lists a section's pages.
- **Engineering foundations:** what the code of every codebase decides, such as its structure, its failures and its tests.
- **Template concerns:** what a template that products are made from needs, and a single product doesn't.

Each row names where its area is decided: a rule of [docs/standards/](standards/README.md) or a behavior of an area's spec, by its ID, an area's spec, an architecture decision record (ADR), a section of [the architecture](architecture.md), of [the plan](plan.md) or of the README, a board, a document of `docs/operations/` or `docs/guides/`, `CLAUDE.md`, or a file of the build's settings. A row whose area isn't decided yet names the step of [the plan](plan.md#the-steps) that decides it, as "step 5", and the change that decides it rewrites the row. An area that the client leaves out is in [Out of scope](#out-of-scope), with the reason. An area joins the map when one of these lists holds it, and not when a review imagines one.

## The security bar

| Area | Decided by |
|---|---|
| Each requirement of the bar's two levels, in its six chapters | [The map of the security bar](operations/security-bar.md), which gives each its place (SEC-16, the plan's last step) |
| The threats to the client, and where trust changes | [The threat model](operations/threat-model.md) (SEC-16) |
| The window and its webview, which no requirement of the bar names | SEC-02 to SEC-05, ARCH-01, ARCH-02 (ADR-0015) |
| A sign-in through a provider, which no requirement of the bar names | SEC-07, SEC-08, SHELL-142 to SHELL-144 of [the `shell` spec](spec/shell.md#a-providers-page) (ADR-0015, ADR-0076) |

## The accessibility bar

UI-11 holds the window to every success criterion of the bar. The rows say what the client decides of each guideline, and of the clause on the system's settings.

| Area | Decided by |
|---|---|
| 1.1 Text alternatives | UI-10: every control carries an accessible name, and one that shows an icon and no words a tooltip too |
| 1.2 Time-based media | Nothing of the client: no board plays audio or video |
| 1.3 Adaptable | UI-02: a screen is built from the components, which take their roles and their structure from the parts that ADR-0028 names, and UI-14: a field that takes something of the person says what (success criterion 1.3.5) |
| 1.4 Distinguishable | The contrast of the colors: the tokens, whose change is the owner's (ADR-0016, UI-01), which are the kit's, and the template's values and token `edge` where words would stand at less than 4.5:1, or what shows a control and its state at less than 3:1 (ADR-0030). Reflow is left out (ADR-0016). How a person makes the text larger: the zoom of the window, which [On the device](plan.md#on-the-device) gives The window, and where the page is then narrower than the boards draw it, what the [`navigation` spec's Design](spec/navigation.md#design) says of the layout. The spacing of text: no statement, since the client gives a person no way to change it, which clause 11.1.4.12 of EN 301 549 binds, and which the clause's second note doesn't ask the client to build |
| 2.1 Keyboard accessible | UI-10, from `Desk-02-Keyboard.dc.html` |
| 2.2 Enough time | UI-05: how long each kind of toast stays. UI-09: nothing repeats but the spinner |
| 2.3 Seizures and physical reactions | UI-09 |
| 2.4 Navigable | UI-10: the order of focus, its ring, and where it starts. SHELL-001: the window's title |
| 2.5 Input modalities | UI-10: nothing works by pointer alone. The size of what a pointer presses: UI-11, and the components' targets, which the [components' spec](spec/components.md#design) says of |
| 3.1 Readable | UI-03, ADR-0024 and ADR-0029: the window's words, in English, kept apart from its code, and those that React Aria writes itself, in the window's language where React Aria carries it |
| 3.2 Predictable | UI-02 and UI-05: one component and one surface for each kind of thing. The window's frame, which the `navigation` area holds |
| 3.3 Input assistance | UI-05: what the API refused is said beside its field. UI-07: a confirmation. `Desk-02-Keyboard.dc.html`: a code is pasted into its six boxes at once |
| 4.1 Compatible | UI-10: what appears by itself is announced, as an alert or as a status. UI-11: the automated check of the page as each window test ends |
| The system's settings for accessibility, clause 11.7 of EN 301 549 | The theme, from `Desk-01-Window.dc.html`, the region (UI-12) and reduce motion (UI-09). The size of text that the system sets: the webview's, which zooms the whole page with Windows' Text size and with GNOME's Large Text, as runs on those systems showed, and, where the webview follows no such setting, the window's zoom, which [On the device](plan.md#on-the-device) gives The window. The contrast that the system sets: the [components' spec](spec/components.md#design), The system's contrast theme for Windows' contrast themes, which WebView2 draws the page in, and The values of more contrast for macOS's Increase contrast and GNOME's High Contrast, which the page reads as `prefers-contrast: more` alone |

## The contract

| Area | Decided by |
|---|---|
| Which area sends each operation and takes each frame | [The areas](plan.md#the-areas), the specs' Contract sections, and the list of what the client leaves unused (ADR-0002, DOC-14) |
| What a deployment offers: its features, its providers and its terms of service | ADR-0010, [What a screen offers](architecture.md#what-a-screen-offers) |
| Who may send an operation, by its `x-access` and its `x-permission` | [What a screen offers](architecture.md#what-a-screen-offers), UI-04 |
| What the account owes before the app's pages | [What a screen offers](architecture.md#what-a-screen-offers), UI-06 |
| The session's tokens, their refresh, and the device's clock | ARCH-08, SHELL-027 to SHELL-032 and SHELL-053 of [the `shell` spec](spec/shell.md#the-sessions-tokens), SHELL-044 and SHELL-045 of [its answers of `startup`](spec/shell.md#the-answers-of-startup), STARTUP-005 to STARTUP-008, STARTUP-011 and STARTUP-012 of [the `startup` spec](spec/startup.md#the-session-in-the-shell), STARTUP-009 and STARTUP-024 of [its start](spec/startup.md#the-start), and the person's sign-out, SIGN_IN-022 and SIGN_IN-056 of [the `sign_in` spec](spec/sign_in.md#behaviors) |
| A refusal: its status, its code and its problem | ARCH-05, ARCH-06, UI-03, UI-05 |
| The general refusals | UI-06 |
| A request that fails on its way, with `Idempotency-Key` and `Retry-After` | SHELL-036 to SHELL-038 of [the `shell` spec](spec/shell.md#a-request-that-fails-on-its-way) |
| The headers that only inform: `RateLimit`, `RateLimit-Policy`, `Cache-Control`, `Location` and `Content-Location` | [The API, through the shell](architecture.md#the-api-through-the-shell): no code reads them |
| A change sent with `If-Match`, from an `etag` | ARCH-13, and UI-06 for `request.precondition_failed` |
| A read sent with `If-None-Match`, and an answer of `304` | [The API, through the shell](architecture.md#the-api-through-the-shell): no request carries the header. ARCH-13, SEC-19 |
| A list, with `cursor`, `limit`, `search` and the filters | UI-08: how a list takes its next page. Each area's spec for its lists (DOC-14) |
| A part of a file's bytes, with `Range`, `If-Range` and `206` | SHELL-127 of [the `shell` spec](spec/shell.md#the-files-that-come-from-the-api) |
| An upload, and a body that is too large | SHELL-111 to SHELL-116, SHELL-137 and SHELL-140 of [the `shell` spec](spec/shell.md#the-files-that-go-to-the-api), and SHELL-123 and SHELL-141 of [its uploads](spec/shell.md#the-uploads-that-the-window-holds), with PROFILE-010 of [the `profile` spec](spec/profile.md#the-photo) and WORKSPACES-034 of [the `workspaces` spec](spec/workspaces.md#the-workspaces-picture) |
| A signed URL | UI-06 for `request.signed_url_expired` |
| The stream, its frames and `Last-Event-ID` | STARTUP-013 to STARTUP-019 of [the `startup` spec](spec/startup.md#the-stream). ARCH-07, ARCH-13 |
| Telemetry, and the person's consent to it | SHELL-046 to SHELL-052, SHELL-054 and SHELL-056 of [the `shell` spec](spec/shell.md#telemetry), STARTUP-010 of [the `startup` spec](spec/startup.md#the-session-in-the-shell), and STARTUP-017 of [its stream](spec/startup.md#the-stream). CODE-22, SEC-11, and [The foundation](architecture.md#the-foundation) |
| A trace ID | UI-05: the trace reference. SEC-11 |
| A request's `traceparent` | SHELL-056 and SHELL-047 of [the `shell` spec](spec/shell.md#telemetry). ADR-0036, for when a request carries it, and for the link of a span to the API's trace |
| What a newer contract adds within its version | ARCH-07, and [The copy of the contract](operations/ci.md#the-copy-of-the-contract) |
| The device's name, the installation's ID and the device tokens | SHELL-033 to SHELL-035 of [the `shell` spec](spec/shell.md#the-device), and SHELL-039 to SHELL-043 of [its device tokens](spec/shell.md#the-device-tokens). ADR-0032 for what the store keeps beside each device token |
| A provider's sign-in | SEC-07, SEC-08, ADR-0076, SHELL-142 to SHELL-148 of [the `shell` spec](spec/shell.md#a-providers-page), SIGN_IN-078 to SIGN_IN-093 of [the `sign_in` spec](spec/sign_in.md#behaviors), and SECURITY-009 to SECURITY-012 of [the `security` spec](spec/security.md#connecting-a-provider) |
| The API's address | [On the device](plan.md#on-the-device): Requests to the API, and the API's address in [the `shell` spec](spec/shell.md#design)'s Design. OPS-08 for the address that a product's installers reach, and [Running the app against an API](operations/ci.md#running-the-app-against-an-api) for the address of the app that `just dev` runs |

## The design

| Area | Decided by |
|---|---|
| The boards of an area's screens, dialogs, flows and navigation | The area's spec, which is written from the boards that draw something of it ([spec README](spec/README.md#what-a-spec-is-written-from), DOC-14) |
| The general boards, which say what holds for every screen of a kind | The table of their homes in [What a screen is built from](architecture.md#what-a-screen-is-built-from) |
| The boards of the desktop, `Desk-01-Window.dc.html` to `Desk-04-Update.dc.html` | The same table, and [On the device](plan.md#on-the-device) |
| The boards of motion | UI-09, and the spec of each area whose moments they draw |
| The boards of the dark theme | UI-01: the tokens' values for the light and the dark theme |
| The inventory boards, which give each operation and frame of the contract the screen that uses it | [The areas](plan.md#the-areas), and each area's spec (ADR-0002, DOC-14) |
| The kit's tokens, typefaces and components | ADR-0003, ADR-0014, ADR-0028, UI-01, UI-02, and the [components' spec](spec/components.md), whose comparison with the kit's previews holds each component to the kit's look while the plan runs |
| How a screen looks beside its boards | The owner's to accept (ADR-0006) |
| A state or an answer that no board draws | ADR-0007, [A gap in the design](standards/README.md#a-gap-in-the-design) |

## Tauri

| Pages | Decided by |
|---|---|
| `concept/process-model.md`, `concept/Inter-Process Communication/index.mdx`, `concept/Inter-Process Communication/brownfield.md`, `develop/calling-rust.mdx`, `develop/calling-frontend.mdx` | [The two halves](architecture.md#the-two-halves), [What passes between the halves](architecture.md#what-passes-between-the-halves), ARCH-01 |
| `concept/Inter-Process Communication/isolation.md` | [What passes between the halves](architecture.md#what-passes-between-the-halves): Tauri's default pattern for what passes between the halves, and not the isolation pattern, in which a page of the app's own checks the window's messages. SEC-04, SEC-09, ADR-0026 |
| `concept/size.mdx` | The release profile of `Cargo.toml` |
| `security/index.mdx`, `security/lifecycle.mdx` | The threat model and the map of the security bar (SEC-16) |
| `security/capabilities.mdx`, `security/permissions.mdx`, `security/scope.mdx`, `security/runtime-authority.mdx`, `learn/Security/capabilities-for-windows-and-platforms.mdx`, `learn/Security/using-plugin-permissions.mdx`, `learn/Security/writing-plugin-permissions.mdx` | SEC-04, and [The code, by area](architecture.md#the-code-by-area): an area's commands, each with a permission of its own |
| `security/csp.mdx` | SEC-03 |
| `security/http-headers.mdx` | SEC-03: the window's own files carry the content policy, and no header of the setting `app.security.headers` |
| `security/asset-protocol.mdx` | SEC-03, ARCH-02: the window loads pictures from the app's files and from what the bridge hands it |
| `develop/configuration-files.mdx` | `src-tauri/tauri.conf.json`, in which ARCH-14 places the product's name and identifier, and OPS-04 |
| `develop/icons.mdx` | OPS-01, and [The icon](guides/starting-a-product.md#the-icon), which names the template's own, a plain square |
| `develop/resources.mdx` | CODE-12: the license notices that the installed app holds |
| `develop/state-management.mdx` | ARCH-12, ARCH-13 |
| `develop/updating-dependencies.mdx` | CODE-01. The plan's line Updates of the dependencies of [With the repository](plan.md#with-the-repository): step 8 |
| `develop/Plugins/index.mdx` | [The code, by area](architecture.md#the-code-by-area): an area's part of the shell joins the app as a plugin |
| `develop/Tests/index.mdx`, `develop/Tests/mocking.mdx`, `develop/Tests/WebDriver/index.mdx`, `develop/Tests/WebDriver/ci.md`, `develop/Tests/WebDriver/manual-setup.mdx` | ADR-0018, ADR-0021, ADR-0068, TEST-02, TEST-03 |
| `develop/Debug/index.mdx` | The map of the security bar, V2.1.3: what a build for a person holds of the tools to debug it |
| `develop/Debug/linux-graphics.md` | What a person is shown when the app can't start, such as where the system's webview draws nothing: step 8 |
| `distribute/index.mdx`, `distribute/windows-installer.mdx`, `distribute/dmg.mdx`, `distribute/macos-application-bundle.mdx`, `distribute/appimage.mdx` | ADR-0008 and [The systems](plan.md#the-systems): one kind of installer for each system. The oldest version of each system, and how the setup program gets the webview where Windows lacks it: step 8 |
| `distribute/Sign/windows.mdx`, `distribute/Sign/macos.mdx` | ADR-0008, [Signatures](operations/releases.md#signatures) |
| `distribute/Sign/linux.mdx` | Whether the `.AppImage` carries a signature of its own, beside the updater's: step 8 |
| `distribute/Pipelines/github.mdx` | OPS-03, [What CI runs](operations/ci.md#what-ci-runs) |
| `learn/window-customization.mdx` | [On the device](plan.md#on-the-device): The window, with the system's title bar |
| `learn/window-menu.mdx` | UI-10: the keys are those of `Desk-02-Keyboard.dc.html`, those of the window's zoom, and the system's own. [On the device](plan.md#on-the-device): The window, whose menus hold no item of the app's own, and for what is built SHELL-063 of [the `shell` spec](spec/shell.md#the-window-and-its-limits), whose Design says what a run showed of each system's menus and keys |
| `learn/splashscreen.mdx` | [On the device](plan.md#on-the-device): one window, whose start-up screen `Screen-02-Start-up.dc.html` draws |
| `plugin/clipboard.mdx` | SHELL-058, SHELL-071 and SHELL-135 of [the `shell` spec](spec/shell.md#the-clipboard), whose Design says what a run showed of each system |
| `plugin/dialog.mdx` | SHELL-111 and SHELL-140 of [the `shell` spec](spec/shell.md#the-files-that-go-to-the-api), for the system's file picker, and SHELL-124 of [its files from the API](spec/shell.md#the-files-that-come-from-the-api), for the save panel. A dialog that asks the person something opens inside the window (`Dlg-01-In-the-window.dc.html`) |
| `plugin/file-system.mdx`, `plugin/upload.mdx` | SHELL-112 to SHELL-116 of [the `shell` spec](spec/shell.md#the-files-that-go-to-the-api), and SHELL-125 to SHELL-130 and SHELL-139 of [its files from the API](spec/shell.md#the-files-that-come-from-the-api). Its [Design](spec/shell.md#design), The transfers that the window holds, for what is under way when the app closes. SHELL-006 for the log file |
| `plugin/http-client.mdx` | ARCH-03, SEC-06, SEC-18, and ADR-0025: through the proxy that the system names |
| `plugin/logging.mdx` | ADR-0019, CODE-15, CODE-21 |
| `plugin/opener.mdx` | SEC-07, and SHELL-131 of [the `shell` spec](spec/shell.md#the-files-that-come-from-the-api), for a saved file shown in its folder, and [SHELL-072](spec/shell.md#pages-elsewhere), whose Design says what the system's opener is and what a run showed of each system |
| `plugin/os-info.mdx` | SHELL-034 of [the `shell` spec](spec/shell.md#the-device), whose Design says what each system gives as the device's name |
| `plugin/process.mdx` | SHELL-014: the restart that installs an update. SHELL-106: the opening of the app again |
| `plugin/single-instance.mdx` | [On the device](plan.md#on-the-device): One instance |
| `plugin/store.mdx` | SHELL-033 and SHELL-073 of [the `shell` spec](spec/shell.md#behaviors), the device store. OPS-07 |
| `plugin/stronghold.mdx` | SHELL-027 of [the `shell` spec](spec/shell.md#the-sessions-tokens) and SHELL-039 of [its device tokens](spec/shell.md#the-device-tokens): the system's own store, which the spec's Design names for each system. SEC-01 |
| `plugin/updater.mdx` | ADR-0004, ADR-0009, SEC-10, [How an installed app updates](operations/updates.md). How much of a download the app holds in memory: step 8 |
| `plugin/window-state.mdx` | SHELL-001, from `Desk-01-Window.dc.html`: the window opens at the size that the screens are drawn at |
| `reference/environment-variables.mdx` | OPS-01 for a build where the environment holds no private half of the key of the updates, OPS-05, and [Signatures](operations/releases.md#signatures) |
| `reference/webview-versions.md` | Step 8, which settles the versions of the systems |

## Engineering foundations

| Area | Decided by |
|---|---|
| The structure of the code, and the uses between its parts | ADR-0013, ARCH-09 to ARCH-12, [The code, by area](architecture.md#the-code-by-area) |
| What more than one area stands on | [The foundation](architecture.md#the-foundation), ADR-0023 |
| Failures | ARCH-05, ARCH-06, ARCH-15, CODE-14, CODE-16 |
| What comes from outside, and its types | ARCH-04, ARCH-07, SEC-09, SEC-17 |
| State, time and concurrency | ARCH-08, ARCH-12, ARCH-13, CODE-07, CODE-20 |
| Tests | ADR-0018, TEST-01 to TEST-07 |
| The contract | ADR-0002, ARCH-04, TEST-04 |
| Names, formatting, comments, and the size of files and functions | CODE-02, CODE-08, CODE-09, CODE-18, CODE-19, DOC-02 to DOC-04 |
| Lints and warnings | CODE-04 to CODE-06 |
| Toolchains, dependencies and their licenses | CODE-01, CODE-10 to CODE-12, ADR-0017, ADR-0027, ADR-0028 |
| The log, and the client's own telemetry | ADR-0019, CODE-15, CODE-21, CODE-22 |

## Template concerns

| Area | Decided by |
|---|---|
| A machine's setup, and the app run from the working tree | OPS-02, [What a machine needs](operations/ci.md#what-a-machine-needs) |
| What is done with the repository | OPS-01, ADR-0022, [The tasks](operations/ci.md#the-tasks), and [With the repository](plan.md#with-the-repository) for what isn't built yet |
| What a product sets once: its name, its identifier, its icon and the key of its updates | OPS-04, OPS-05, [the guide to starting a product](guides/starting-a-product.md) |
| A product's look | ADR-0014, UI-01 |
| A product's language | ADR-0024, ADR-0029, UI-03, and [The language](guides/starting-a-product.md#the-language) |
| A product's API, and the address that its builds send to | OPS-08, ARCH-03, and [The API](guides/starting-a-product.md#the-api) |
| Adding an area | OPS-09, ARCH-17, and [the guide to adding an area](guides/adding-an-area.md) |
| A part of the client that a product leaves out | ADR-0010: a screen follows the API's capabilities, and no part is removed |
| The documents, and the guidance of Claude Code | DOC-05, `CLAUDE.md` |
| The template's releases, their versions and its changelog | OPS-03, ADR-0020, DOC-11 |
| What a product ports from a newer release | DOC-11 |
| What a release reads of what an earlier one kept on the device | OPS-07 |
| The template's license | [License and suggestions](../README.md#license-and-suggestions) |
| The license texts of what an installer carries | CODE-11, CODE-12, ADR-0017, ADR-0027 |
| CI, and what a pull request needs before it merges | CODE-03, [What CI runs](operations/ci.md#what-ci-runs). The jobs that a pull request needs: step 8 |
| Advisories and updates of the dependencies | SEC-12, CODE-01. A run between pushes, and the weekly proposals: step 8 |

## Out of scope

Each of these, with the reason:

- **What only a mobile system has,** and Tauri's pages on it: the client is built for Windows, macOS and Linux (ADR-0008).
- **The other kinds of package, and the stores:** `distribute/debian.mdx`, `distribute/rpm.mdx`, `distribute/flatpak.mdx`, `distribute/snapcraft.mdx`, `distribute/aur.mdx`, `distribute/microsoft-store.mdx`, `distribute/app-store.mdx`, `distribute/crabnebula-cloud.mdx` and `distribute/Pipelines/crabnebula-cloud.mdx`. The client is one kind of installer for each system (ADR-0008), which updates from the repository's releases (ADR-0009).
- **What the app could do on the device beyond [On the device](plan.md#on-the-device),** which lists what it does (ADR-0005), and which no board draws: starting with the system (`plugin/autostart.mdx`), an icon in the system's tray (`learn/system-tray.mdx`), the system's own notifications (`plugin/notification.mdx`), keys that work outside the window (`plugin/global-shortcut.mdx`), the arguments of a command line (`plugin/cli.mdx`), a program that runs beside the app (`develop/sidecar.mdx`, `learn/sidecar-nodejs.mdx`, `plugin/shell.mdx`), a database on the device (`plugin/sql.mdx`), and a place on the screen where the window opens (`plugin/positioner.mdx`).
- **An address that opens the app** (`plugin/deep-linking.mdx`): the code that an email brings is typed into the app (`Screen-07-Reset-password.dc.html`, `Screen-08-Verify-email.dc.html`, `Dlg-03-Change-email.dc.html`), an invitation arrives in it (`Dlg-09-Notifications.dc.html`), and a provider's answer comes to a loopback address (SEC-08).
- **A connection of the window's own, or a server of the app's** (`plugin/websocket.mdx`, `plugin/localhost.mdx`): the window asks the network for nothing (ARCH-02), its files are the app's own (SEC-03), and the shell holds the stream (SEC-18).
- **The window's reach into the file system, kept on the device** (`plugin/persisted-scope.mdx`): the shell, and not the window, reads and writes the files that the person picks ([The foundation](architecture.md#the-foundation) of the architecture).

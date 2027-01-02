# Architecture

How the client is put together: its two halves and what passes between them, how the shell carries the contract, how the code is laid out by area, what decides what a screen offers, where the design's general boards have their homes, and the foundation: what more than one area stands on, with the duties of [On the device](plan.md#on-the-device), and where each part lives. The [glossary](#glossary) defines the terms.

The rules that bind the code are in [docs/standards/](standards/README.md), and this document cites them by their IDs. Until a part is built, what this document says of it is its intended design (DOC-01), and [the plan](plan.md#the-steps) says which step builds it.

## The two halves

The client is one desktop app, built with Tauri, in two halves:

| Half | Written in | Holds |
|---|---|---|
| The shell | Rust | The program that runs on the device. It opens the window, keeps the session and its secrets, sends every request to the API, holds the stream, and does what [On the device](plan.md#on-the-device) lists |
| The window | TypeScript, with React (ADR-0028) | The page that the shell's window shows. It draws the screens, from the components, and holds what the screens show of the API's answers |

The window's components stand on the parts that the kit names: HeroUI's, whose behavior and accessibility are React Aria Components', and those of Beautiful UI, the library of components that the design's kit is made from, taken as source, with Tailwind's classes naming the tokens in those and in the layout around them. The kit's own components, the sidebar and the quick-response (QR) code, are written here in React from the kit's script, with what they hold of HeroUI's parts, of Beautiful UI's and, in the QR code, of Project Nayuki's QR Code generator (ADR-0028). Which other library a part of either half is built on is chosen when the part is built.

## What passes between the halves

The window's code and the shell deal with each other in two ways, both through one module of the window, the bridge (ARCH-01):

- **A command.** The window asks the shell to do something, and gets an answer or a failure: to send an operation of the contract, to fetch a picture that the API serves, such as an avatar, to start a provider's sign-in, to let the person pick a file. A command has a name, a typed input and a typed answer.
- **A message.** The shell tells the window what happened, unasked: a frame of the stream arrived, the session ended, the account owes a step, a feature of the deployment is off, an update is ready, whether the stream reconnects changed, how far an upload or a download is.

ARCH-02 says what the window asks of the network, SEC-04 how it is granted a command, and SEC-02 what no answer and no message carries. The build's settings name no pattern for what passes between the halves, so they keep Tauri's default, and not the isolation pattern that Tauri's page `concept/Inter-Process Communication/isolation.md` describes, in which a page of the app's own checks the window's messages: the shell grants each command by its name (SEC-04), and parses what the window sends it (SEC-09), as ADR-0026 says.

## The API, through the shell

The window knows the API as the operations of the copy of the contract, and the shell sends them.

- **A request names an operation** (ARCH-04), and one module of the shell, the sender, sends it (ARCH-03). The sender holds the address that the app was built for, and it tries a request that fails on its way again, as SHELL-036 to SHELL-038 of [the `shell` spec](spec/shell.md#a-request-that-fails-on-its-way) say.
- **The sender adds what the shell alone holds, and keeps what the shell alone may hold.** It puts the session's access token on a request that needs one, adds the kept refresh token to the refresh's body, and adds the device's name, the installation's ID and the device tokens to the requests whose bodies take them, so the window's body of such a request lacks those fields. It takes the session's tokens and the device token out of each answer that brings them, keeps them in the store of secrets as SHELL-027 and SHELL-039 say, and passes on the rest (SEC-02).
- **The shell parses each answer whose body is JSON, and each frame,** into a type that is made from the copy of the contract, before any code reads it, and the window gets the parsed value (SEC-09, ADR-0026). A task makes those types, into the directory `contract/` of each half (ARCH-04).
- **A request ends for the window as an answer or as a failure** (ARCH-05), and the window's code decides by the failure's kind and a refusal's code (ARCH-06).
- **What the copy of the contract doesn't hold** is passed over as ARCH-07 says.
- **A picture that an answer names by its path,** such as a person's `avatar_url`, the window asks for by that path, through the command `picture`, which gives it the picture's bytes, and the window shows them at the address of a `Blob`, and keeps them, within a bound, while the window's frame is drawn (ADR-0057).
- **A file that the person uploads or downloads** passes between the device and the API through the shell: the window names it, and the place where it is saved, by a number that the shell gave it, and hears by a message how far it is (ADR-0070).
- **No code reads the headers `RateLimit`, `RateLimit-Policy`, `Cache-Control`, `Location` and `Content-Location`** that the contract documents on answers, and no request carries `If-None-Match`. A request carries a `traceparent` where SHELL-056 says (ADR-0036), and each names the app, its version and its system in its `User-Agent` (SHELL-153, ADR-0079). The window holds what it read for as long as ARCH-13 says, and the app keeps on the device only what SEC-19 lists of what the API gave.

Some general refusals are answered by the shell, or by one area, before the code that sent the request learns of them (UI-06).

## The session

The shell holds the session: its tokens, and what it is. The window knows the session by what the shell tells it: whether there is one, which user it signs in, and which steps the account owes ([What a screen offers](#what-a-screen-offers)), which the shell answers when the window asks, and that the session ended, which it says by a message (STARTUP-007, STARTUP-008). It knows it, too, by an answer of its own request that gives a session, and by a sign-out that ends it, which an area gives `startup` (STARTUP-024).

The sender keeps the time that the session's access token has left (SHELL-053), and the `startup` area's part of the shell decides by it when the tokens are refreshed (STARTUP-011). ARCH-08 says what that means for the refresh of the tokens, and for the device's clock.

The window's composition file shows, by what `startup` holds of the session, one of the screens before the app, or the window's frame. The start-up screen shows while the app reads the capabilities and takes up the session that the store of secrets holds, then each screen before the app while STARTUP-025 of [the `startup` spec](spec/startup.md#the-start) shows it, such as Sign in while the window holds no session or one that ended, and the window's frame while the session that it holds owes none of the steps, once `profile` and `workspaces` have read what the window's frame shows (STARTUP-025, STARTUP-032, ARCH-12). It draws every screen inside the update that the window holds, and inside what takes the place of them all once one threw (SHELL-104), and each screen before the app stands in `shell`'s column, and in its panel where the screen draws one, which draw the line that says an update is ready under it, while the window's frame stands in neither, since its sidebar holds its own (SHELL-015, SHELL-080, ADR-0052).

## The stream

The `startup` area's part of the shell holds the stream open, through the sender, which opens it and reads its frames, as STARTUP-013 to STARTUP-016 of [the `startup` spec](spec/startup.md#the-stream) and the spec's Design say. It passes each frame to the window as a message, and the `startup` area's part of the window hands the frame to each area that asked for frames of its name. It tells the window, too, whether it reconnects the stream, which `navigation`'s sidebar shows (ADR-0050). An area changes what it holds by a frame as it does by an answer, and reads it again where a frame names it, or where the stream's replay was cut short (ARCH-13).

## The code, by area

[The plan](plan.md#the-areas) lists the areas. An area's code is in a directory named for the area, in each half that holds code of it (ADR-0010, ARCH-09):

| Path | Holds |
|---|---|
| `src-tauri/src/<area>/` | The area's part of the shell |
| `src/<area>/` | The area's part of the window |
| `contract/` | The copy of the contract, and the list of what the client leaves unused of it (ADR-0002) |
| `src-tauri/src/contract/`, `src/contract/` | The types that a task makes from the copy of the contract, in each half (ARCH-04), which each area and each composition file may use |
| `design/` | The design's export and the kit, a reference that the app's build doesn't read (ADR-0011) |

Each half has one composition file beside its areas' directories, which names the areas and joins them (ARCH-12): `src-tauri/src/lib.rs` and `src/main.ts`.

Around the areas' directories, the root of the repository holds:

| Path | Holds |
|---|---|
| `src-tauri/` | The shell's crate: beside its code and its tests ([Tests](#tests)), the build's settings, the window's grants, the app's icons, the bans that Clippy holds the crate to (CODE-07), and in `licenses/` the license texts of parts that a crate carries, whose text neither the crate's package nor its source repository holds (CODE-12) |
| `src/`, `index.html`, `public/` | The window's code, the page that it is drawn in, with what the page shows before that code has loaded, and the script that gives the page its theme before then, which the build leaves as it is |
| `tests/` | The app tests, what the tests share, the screens that `just look` photographs, and the comparison of the components with the kit's previews ([Tests](#tests)) |
| `xtask/` | The program of the repository's checks, and of what its tasks do beside building the app |
| `tools/` | What the tasks need on Linux: the system's packages, the image that holds them, and what the `.AppImage` carries of the AppImage tools, with the list of the files that it may carry but the app's own (CODE-11). On Windows, the script that runs the app tests with the driver of its webview (ADR-0068) |
| `justfile` | Every task of the repository (OPS-01) |
| `Cargo.toml`, `Cargo.lock` | The workspace of the Rust crates, with each dependency's version and the lints, and its lock file (CODE-01, CODE-10) |
| `rust-toolchain.toml`, `.node-version` | The pinned toolchains (CODE-01) |
| `rustfmt.toml`, `clippy.toml`, `deny.toml` | The settings of the formatter, of Clippy, and of the check of the crates' licenses, sources and bans |
| `about.toml`, `about.hbs` | The settings and the form of the license notices that an installer carries (CODE-12) |
| `advisories.json` | The advisories that don't touch the app, each with its reason (SEC-12) |
| `package.json`, `package-lock.json` | The window's packages, and their lock file (CODE-01) |
| `tsconfig.json`, `vite.config.ts`, `biome.json` | The settings of the TypeScript compiler, of the window's build and its tests, and of the window's formatter and linter. The compiler, the formatter and the linter read the program of `.claude/` too |
| `docs/`, `README.md`, `CLAUDE.md`, `SECURITY.md`, `CHANGELOG.md`, `.claude/` | The documents (DOC-05), and in `.claude/` the program that the review's skill has a working session run (ADR-0074) |
| `.github/` | CI's workflow, and the action that sets a runner up |
| `.gitattributes`, `.gitignore` | How git checks the files out, and what it leaves out of the repository |

An area's part of the shell joins the app as a Tauri plugin named for the area, so a command of the area is `plugin:<area>|<command>`, with a permission of its own (SEC-04). What a shell test stands in for of the system, such as the standard output, the passing of time and the installing of an update, is behind one trait, `Device`, in `src-tauri/src/shell/` (TEST-03).

The areas in the two halves:

| Area | Its part of the shell | Its part of the window |
|---|---|---|
| `shell` | The sender, the store of secrets, the device's name and the installation's ID, the device store, the window with its limits, its theme and its zoom, the one instance, the updates, the opening of the app again, the log, the sending of telemetry, a provider's sign-in in the system's browser, the files, the clipboard, the pages that open elsewhere, the device's region, and the command that fetches a picture through the sender | The bridge, the window's logger, what the window records of telemetry, the toasts, the wait of a button after a refusal of `request.rate_limited`, the form of a dialog, with the line of its failure, the confirmation before an action, the note of what couldn't be read, the read of one thing that an area holds, the sections of a page, and what a screen reads as an answer comes. The focus of a button that goes, the copy button, where a right-click shows a menu, the keys of the zoom, the pictures that the screens show, and the wait for a provider. The pages of a list, the parts that every list draws alike, the rows that frames change, their moves and their menus, and the picture of a person. The uploads and the downloads under way, with what a list draws of them and the dialog of an upload. The column and the panel of the screens before the app, with the line that says an update is ready (SHELL-015), and that update, which the window holds for every screen, with its restart (SHELL-080, SHELL-081), and the panel that takes the place of every screen once one threw (SHELL-104) |
| `startup` | The session and its refresh, the stream, with whether it reconnects it, and its answer to the shell of whether the person consents to telemetry | The start-up screen, what the window knows of the session, the capabilities, the person's consent to telemetry, the frames' way to the areas, and whether the stream reconnects |
| `navigation` | None | The window's frame around every screen, and the theme and whether the sidebar is folded, which the person chose on this device |
| `file_list` | None | The page of a list of files, which `workspace_files` and `your_files` draw: its search, its table, whose rows follow the stream's frames, and what a person does with a file there (ADR-0073) |
| `entry_list` | None | The page of an audit log's entries, which `workspaces` draws of a workspace's log, and `your_data` of the person's own: its filters, its table, and everything that an entry holds (ADR-0078) |
| `components` | None | The components, and the functions that format a date or a time, that write how large a file is and how much of it went, that read an area's words, that give the letters that stand for a name, and that say whether the system's setting that reduces motion is on |
| Each other area | None | Its screens |

An area is used from outside its directory through its index file alone, but for what ARCH-10 lets reach another file of it, and which area may use which is a short list (ARCH-11):

| Area | May use |
|---|---|
| `components` | None |
| `shell` | `components` |
| `startup` | `shell`, `components` |
| `navigation` | `shell`, `startup`, `components` |
| `file_list`, `entry_list` | `shell`, `startup`, `components` |
| `workspaces`, `your_data` | `shell`, `startup`, `navigation`, `components`, `entry_list` |
| `members`, `invitations` | `shell`, `startup`, `navigation`, `components`, `workspaces` |
| `security` | `shell`, `startup`, `navigation`, `components`, `sign_in` |
| `workspace_files` | `shell`, `startup`, `navigation`, `components`, `workspaces`, `file_list` |
| `your_files` | `shell`, `startup`, `navigation`, `components`, `file_list` |
| Each other area | `shell`, `startup`, `navigation`, `components` |

The screens of `members` and `workspace_files`, and the tab of `invitations` with its dialog, are of a workspace, and `workspaces` holds the open workspace. What `workspace_files` and `your_files` draw alike, and no other area does, is an area of its own, `file_list`, since neither of the two may use the other (ADR-0073), and so is what `workspaces` and `your_data` draw alike of an audit log, `entry_list` (ADR-0078). The dialogs of `security` draw the fields and the panels in which `sign_in` asks for a password, a code and the setup of an authenticator app (ADR-0077). The composition file of a half may use each area of that half.

An area's pages reach `navigation` through a composition file, and `sign_in`'s answer to a refusal that asks for proof of who the person is, and `workspaces`' answers to a refusal of a permission and of a workspace that isn't found (UI-06), reach the bridge, through which the window sends each operation that it names, in the same way (ADR-0041, ADR-0054, ADR-0056). So does `profile`'s dialog that changes the email address reach `sign_in`'s Verify your email. ARCH-12 says what goes that way.

The area `shell` is not the half of that name: it is one of the areas that [the plan](plan.md#the-areas) lists, with a part in each half.

## What the window holds

What the API gave, such as a list of members or a profile, is held in the window as ARCH-13 says: in which area, what changes it there, and when it is dropped.

## What a screen offers

A screen offers a person only what the API would take from them (UI-04). Four answers of the API each say what a screen may not offer:

| What decides | Where the API gives it | What follows it |
|---|---|---|
| A feature of the deployment | `GET /v1/capabilities`, under `features` | A screen, a row of a menu or an action that belongs to the feature shows only while the answer has the feature on. A feature that the answer doesn't name is off (ADR-0010) |
| A permission in a workspace | The workspace's answer, under `permissions` | A control that sends an operation whose `x-access` is `workspace` shows only while that workspace's permissions hold the operation's `x-permission` |
| Being a superadmin | `GET /v1/users/me/superadmin` | A control that sends an operation whose `x-access` is `superadmin` shows only while the answer is true |
| What the account owes | The session, as `email_verification_required`, `second_factor_setup_required` and `terms_acceptance_due` | The owed steps, which a person who owes one meets before the app's pages |

`GET /v1/capabilities` also gives the providers that a person signs in through, and the deployment's terms of service or none, and the screens before the app follow both, as the page Security does the providers.

The four are what must hold for a control to show, and an area's spec says what else decides one. The rank of a member's role is such a thing: the contract says that it limits who may change or remove whom.

The `startup` area's part of the window reads the capabilities and holds what the session owes, the `workspaces` area holds the open workspace with its permissions, and the `superadmin` area holds whether the person is a superadmin. A screen of a workspace asks one function of the `workspaces` area whether the person may send an operation there: the function reads the operation's `x-permission` from the copy of the contract. The capabilities are read when the app starts, what the session owes and whether the person is a superadmin when a session begins or is taken up, and a workspace's permissions when it opens. Each is read again when a frame or a refusal says that it changed (UI-06), a workspace's permissions also after what the person changes of it, and where its page Settings asks for its version (WORKSPACES-026, WORKSPACES-027, WORKSPACES-044), and the capabilities and the session also where [the `startup` spec](spec/startup.md) says, such as where an area asks for it (STARTUP-027, STARTUP-029).

## What a screen is built from

UI-02 says what a screen is built from, and UI-01 where its look is (ADR-0014).

The design's general boards say what holds for every screen, or for every screen of a kind. Each of these has its home in a rule, or in an area's spec: in its behaviors, or, for what no window test can see, such as how a part moves or scrolls, in its Design:

| Board | Rules | Behaviors |
|---|---|---|
| `Dlg-01-In-the-window.dc.html` | None | `components`: what a screen reader reaches of an open dialog, and, in its Design, that a dialog opens inside the window, over a backdrop |
| `Dlg-06-Confirmations.dc.html` | UI-07: when a confirmation is asked, what it says, and how it ends | `shell`: how a confirmation opens, acts, fails and closes. Each confirmation that it draws, in the area whose action it confirms |
| `Dlg-11-Pages-that-load.dc.html` | UI-08: how a page loads, and how it fails to | `shell`: the note of what couldn't be read. `workspaces`, `security` and `your_data`: the states that it draws of their pages |
| `Dlg-12-Failures-and-answers.dc.html` | UI-05: which surface each answer gets | The words of each toast that it lists, in the area whose action or whose news the toast is, and in `shell` for the toast that says there is no connection. `invitations`: the state that it draws of the dialog that invites someone |
| `App-02-Members-states.dc.html` | UI-08: how a list loads, fails, comes up empty and takes its next page | `shell`: how a list's pages are read, and the parts that every list draws alike. `members`: the states that it draws of the list of members |
| `Motion-01-Rules.dc.html` | UI-09: what a component moves, what repeats, and what the system's setting that reduces motion does | `components`, in its Design: the motion classes |
| `Motion-02-Moments.dc.html` | UI-09: what a screen moves | Each moment, in the area or the component that shows it |
| `Desk-01-Window.dc.html` | UI-12: dates and times | `shell`: the window's title bar and its sizes, the theme that the window itself opens in and takes, and the device's region. `navigation`: how the page and the sidebar scroll, the widths, and the theme that the page shows. `components`: how a date and a time are written, and, in its Design, where the toasts sit and how a dialog, a menu and a popover scroll |
| `Desk-02-Keyboard.dc.html` | UI-10: its six rules, and where focus starts | `components`: the keys of each component |
| `Desk-03-Built-from.dc.html` | UI-02: what is a component and what is layout | The components that it names are those that `components` builds, and what it has a screen build of them, such as a row's menu, is in the Design of the area that draws it |

## The foundation

The foundation is what more than one area stands on (ADR-0023). The table holds each part of it, and each duty of [On the device](plan.md#on-the-device), which is a part of it where more than one area uses it, with where each lives in the code and which area's spec states it when it is built: as behaviors, or, for what no window test can see, such as how a part moves, in its Design. [The plan](plan.md#the-steps) says which step builds each. A part that lives in an area lives in one that each area which uses it may use (ARCH-11), and what an area does for another that the list doesn't let it use reaches it through a composition file (ARCH-12).

| Part | Lives in | Stated by |
|---|---|---|
| Secrets | `src-tauri/src/shell/`, the store of secrets, in which the sender keeps the session's tokens and the device tokens | `shell` |
| A session across starts | `src-tauri/src/startup/`, and the start-up screen in `src/startup/` | `startup` |
| Fresh tokens | `src-tauri/src/startup/`, and the time that the access token has left in `src-tauri/src/shell/`, which the sender keeps | `startup`, and `shell` for the time left |
| Leaving a session | `src-tauri/src/shell/`, the sender, which removes the session's tokens from the store of secrets where a session ends: at the 204 that answers the person's sign-out or the deletion of the account (SHELL-031), and where an answer of `startup`'s ends the session, which the row of the answers to the general refusals joins | `shell`, and `startup` for its answers that end the session |
| Requests to the API | `src-tauri/src/shell/`, the sender | `shell` |
| A request that fails on its way | `src-tauri/src/shell/`, the sender | `shell` |
| The stream | `src-tauri/src/startup/`, the open and the reader of the frames in `src-tauri/src/shell/`, which are the sender's, and the frames' way to the areas in `src/startup/` | `startup`, and `shell` for the time that the open waits for its answer's head (SHELL-024) |
| A provider's sign-in | `src-tauri/src/shell/`, whose command opens the provider's page and takes its answer, and `src/shell/`, whose `useProviderPage` asks for it and whose parts say that the app waits, which `sign_in` and `security` use | `shell` for the system's browser and the listener, `sign_in` for signing in and proving who the person is through a provider, and `security` for adding a provider to an account |
| The device's name and the installation's ID | `src-tauri/src/shell/`: the sender adds them, and the device store keeps the installation's ID | `shell` |
| Telemetry | `src-tauri/src/shell/`, which sends it, and `src/shell/`, through which the window records it. The sender tells the shell's telemetry what the capabilities say of it, as the window reads them, and `src-tauri/src/startup/` answers the shell whether the person consents, which the shell's composition file joins (ARCH-12) | `shell`, and `startup` for the person's consent |
| One instance | `src-tauri/src/shell/` | `shell` |
| The window | `src-tauri/src/shell/`, and `src/shell/` for where a right-click shows a menu and for the keys of the zoom | `shell` |
| What the person chose on this device | `src-tauri/src/shell/`, the device store, which `navigation` uses for the theme and the folded sidebar, with what the window holds of them in `src/navigation/`, `workspaces` for the workspace that was open last, with what the window holds of it in `src/workspaces/`, and `shell` for the zoom and the theme of the window itself | `navigation`, `workspaces` for the workspace that was open last, and `shell` for the zoom and the theme of the window itself, and for the device store, which keeps them, and the window's reads and choices of them |
| Files | `src-tauri/src/shell/`, and `src/shell/`, which holds the uploads and the downloads under way for each area that has one, with what `Dlg-08-Upload.dc.html` and `App-06-Files-states.dc.html` draw of them | `shell`, and the area of an upload that is of no list of files for its words, as `profile` for the person's photo and `workspaces` for a workspace's picture (SHELL-141) |
| The clipboard | `src-tauri/src/shell/`, where the sender makes the public link of a file that a screen copies, from the file's `content_url` and the API's address, which the sender alone holds (ARCH-03), and `src/shell/`, whose button copies a value that an area offers | `shell` |
| Pages elsewhere | `src-tauri/src/shell/` | `shell` |
| Updates | `src-tauri/src/shell/`, the line before the app and the update that the window holds in `src/shell/`, and the sidebar's line in `src/navigation/` | `shell` for what the app does to update, the line that `Desk-04-Update.dc.html` draws under the panel of every screen before the app, and the toast that the board draws where an update can't be put in place. `shell` gives the window the running version, and holds the update that is ready, with the restart, for every screen (ADR-0052). What the board draws of an update in the sidebar and the account menu is `navigation`'s |
| The log | `src-tauri/src/shell/`, and the window's logger in `src/shell/` | `shell` |
| The bridge | `src/shell/` | `shell` |
| What a shell test stands in for of the system, and the shell's reads of the clock and its waits | `Device`, in `src-tauri/src/shell/` | None: CODE-20 and TEST-03 hold it |
| The value of a lock that a thread held when it panicked | `Held`, in `src-tauri/src/shell/` | None: CODE-14 holds it |
| The pictures that the screens show, such as an avatar | `src-tauri/src/shell/`, whose command `picture` fetches a picture's bytes through the sender, by the path that an answer gave the window, and `src/shell/`, whose `HeldPictures` holds each picture that a screen shows, from those bytes, and keeps it, within a bound, while the window's frame is drawn (ADR-0057), and whose `PicturesWithin` drops those of a part of the window as the part goes, as the avatars of a workspace's members where another workspace opens | `shell` |
| The toasts, the line of a failure in a dialog, and the note of what couldn't be read | `src/shell/`, through which an area shows a toast, in the place that `components` gives the toasts, draws the line in its dialog, and draws the note in the place of what it couldn't read | `shell` for how a toast, the line and the note are shown and for the toast that says there is no connection, and the area whose action or news a toast or a line is, or what a note stands in the place of, for its words (UI-05, UI-08) |
| The column and the panel of the screens before the app, with the line under them that says an update is ready | `src/shell/`, `BeforeTheApp` and `Panel`, in which `sign_in`'s screens before the app and `startup`'s start-up screen stand (ADR-0052) | `shell` |
| What takes the place of the screens once one of them threw | `src/shell/`, `CaughtScreens`, inside which the window's composition file draws every screen (ADR-0064) | `shell` |
| The reading of a list's pages, with the wait of its search, its foot, the line `Searching` and what stands in its place where a search finds nothing | `src/shell/`, `useList`, `ListFoot`, `ListSearching` and `NoneMatch`, which the area of a list gives its operation and its words (UI-08, UI-13, ADR-0060) | `shell` for how the pages are read and for the parts that every list draws alike, and the area of each list for its rows, its words and when a frame has it read again |
| The rows of a list that the frames change one by one: what the pages, the reads of one item, the answers to a change and the frames say of each, of which the newest holds | `src/shell/`, `useLiveList`, to which the area of the list gives its operations, and says what each of its frames says of an item (ADR-0081). `file_list` and `security` hold the rows of theirs themselves, whose items never change | `shell` for what the rows then show (SHELL-154 to SHELL-159, SHELL-162), and the area of each list for its operations, its frames and what its rows hold |
| How the rows of a list that changes row by row come and go, and the picture of a person | `src/shell/`, `RowMoves` and `PersonPicture`, which the area of the list says which row comes or goes, and whose picture it is (UI-09). The page Profile draws `PersonPicture` too, of the person who is signed in | `shell`, and the area of each list for when a row comes and goes |
| The menus of a row of a list, of what the person may do with its item and of the values that they may give it, and the change of an item from its row, which is sent against the version that it was made over | `src/shell/`, `RowMenu`, `RowValue` and `changeRow`, to which the area of the list gives what the menus offer, its words and its operations | `shell` for how the menus look and how a change goes (the `shell` spec's Design), and the area of each list for what its menus offer, what a change does, and where the focus of a menu goes |
| The page of a list of files: its title, its search, its table, whose rows come and go as the stream's frames say, and the upload, the download, the public link and the deletion of a file on it | `src/file_list/`, `useFileList` and `FilesPage`, to which the area whose files they are gives its operations, its frames and its words (ADR-0073) | `file_list` for what each such page does, and `workspace_files` and `your_files` for the operations, the frames and the words of theirs |
| The focus that a button takes with it as it goes from the page, such as the `Try again` of a note that its press takes away | `src/shell/`, `useLostFocus`, `useLosesFocus`, `useTakesFocusBack`, `useListFocus` and `ListRows`, through which the area that draws the button gives that focus on (UI-10, ADR-0063), and which has the dialog that the button stood in hold it until then (SHELL-160), and `useGivesFocusOn`, by which it does so of a dialog or a menu whose opener has gone, or goes with what the dialog deleted, or that opened while nothing held the focus, and `useGivesFocusBack`, by which Confirm it's you does so of what held the focus as it opened | `shell` for the foot, the note and the rows of a list and for a page's note (SHELL-101 to SHELL-103, SHELL-161), `startup` for the panel of its start-up screen, whose focus the start holds and gives by `useStartsFocus`, `sign_in` for the button that a note takes the place of (SIGN_IN-053), `file_list` for the buttons of its rows, its notices and its dialogs (FILE_LIST-007, FILE_LIST-015, FILE_LIST-016, FILE_LIST-019, FILE_LIST-020, FILE_LIST-021), and `profile` for the buttons of its photo and its dialog (PROFILE-011, PROFILE-018). `security` states it for the notes, the links and the buttons of its two pages (SECURITY-003, SECURITY-004, SECURITY-009, SECURITY-010, SECURITY-015, SECURITY-017, SECURITY-023, SECURITY-027, SECURITY-032 to SECURITY-034, SECURITY-040, SECURITY-041, SECURITY-043 to SECURITY-045), and `workspaces` for the sections and the dialogs of the page Settings, for a workspace that the person left, deleted or created, for the audit log's filter of who did it, and for No workspace (WORKSPACES-003, WORKSPACES-026, WORKSPACES-028, WORKSPACES-035, WORKSPACES-039, WORKSPACES-043, WORKSPACES-044, WORKSPACES-046 to WORKSPACES-048, WORKSPACES-056). `members` states it for its tabs, menus and questions (MEMBERS-019, MEMBERS-020, MEMBERS-024 to MEMBERS-026), and `invitations` for the buttons that invite, the rows of its lists and the dialogs that they open (INVITATIONS-003, INVITATIONS-009, INVITATIONS-011, INVITATIONS-014, INVITATIONS-018 to INVITATIONS-020, INVITATIONS-029, INVITATIONS-030, INVITATIONS-032) |
| The wait of a button after a refusal of `request.rate_limited` that holds a `Retry-After`, with its line | `src/shell/`, `useWait` and `WaitLine`, which `sign_in`'s screens, `navigation`'s account menu, the confirmation before an action, the page Profile with its dialog, the page Security with its dialogs, the page Settings with its dialogs, the dialogs that create a workspace and invite someone, and the foot of a list use (UI-06) | The area of each button that waits, `sign_in`, `navigation` (NAVIGATION-008), `profile` (PROFILE-012, PROFILE-017, PROFILE-025), `security` (SECURITY-012, SECURITY-021, SECURITY-024, SECURITY-026, SECURITY-031), `workspaces` (WORKSPACES-032, WORKSPACES-036, WORKSPACES-045, WORKSPACES-049), `invitations` (INVITATIONS-022) and `shell` for the foot of a list (SHELL-094) and for a confirmation (SHELL-152), for its wait, and the `shell` spec's Design for how the wait and its line work |
| The confirmation before an action that the person can't undo themselves in one step | `src/shell/`, `Confirmation`, to which the area of the action gives its words and what the action does (UI-07) | `shell` for how it opens, acts, fails and closes, and the area of each action for what it asks and what follows |
| The read of one thing of the API's that an area holds, with its reads again | `src/shell/`, `useHeldRead`, by which `profile` holds the account, and `security` the ways into it and its second factors (ARCH-13) | The area that holds each thing, for when it is read, and what a failure shows |
| A section of a page that is made of sections, with its heading and the line that says what it is for | `src/shell/`, `Section` and `SectionLine`, in which the pages Profile, Security and Settings draw theirs | The area of each page, for what a section holds |
| The section in which a person changes a name in place, and the one in which they change a picture, with what of them is under way, which `useChanges` holds for what a person asks of a member, of an invitation and of a workspace that they leave, hand over or delete too | `src/shell/`, `NameSection`, `PictureSection` and `useChanges`, to which the area whose name or picture it is gives its words, its requests and what it holds (ADR-0075) | The area of each: `profile` for the person's (PROFILE-008 to PROFILE-017), `workspaces` for a workspace's (WORKSPACES-028 to WORKSPACES-036), `members` for what is asked of a member (MEMBERS-021, MEMBERS-022), and `invitations` for what is asked of an invitation (INVITATIONS-015, INVITATIONS-016, INVITATIONS-028, INVITATIONS-030) |
| The frame and the form of a dialog, with its request and what became of it, and whether a button's dialog is open | `src/shell/`, `DialogFrame`, `DialogForm`, `useRequests` and `useOpened`, in which `security`, `workspaces` and `invitations` draw theirs, and by the last of which `members` opens its questions | The area of each dialog |
| Who a person is whom a thing of a workspace names by their ID alone | `src/workspaces/`, `usePeople`, which reads each as a member of the workspace, once for all that names them, while the area's screen shows (ARCH-13) | The area of each such thing: `workspace_files` for who added a file (WORKSPACE_FILES-003, WORKSPACE_FILES-019), `invitations` for who invited someone (INVITATIONS-005), and `workspaces` for whom an entry of its log names (WORKSPACES-052) |
| The page of an audit log's entries: its title, its filters, its table, and what an entry holds | `src/entry_list/`, `useEntries` and `EntriesPage`, to which the area whose log it is gives its read and its words, with `Filter`, `SearchChoices`, `Choice` and `ChosenFoot`, of which that area draws a filter of its own (ADR-0078) | `entry_list` for what each such page does, and the area of each log for its read, its words and who did what |
| What a screen reads as an answer comes: which code a refusal holds and which field it names, and whether the part of the window that asked still shows | `src/shell/`, `refusedAs`, `namesField` and `useDrawn`, by which `sign_in`, `profile`, `file_list`, `security`, `workspaces`, `members` and `invitations` each say what became of a request | The area of each screen, for what it says of the answer |
| The fields of a password and of a code that proves who the person is, and the setup of an authenticator app with its recovery codes | `src/sign_in/`, `PasswordField`, `CodeField`, `SetupToScan`, `SetupCode` and `CodesToSave`, which `security`'s dialogs draw too (ADR-0077) | `sign_in` for what each does, and `security` for its dialogs (SECURITY-017, SECURITY-022, SECURITY-027, SECURITY-032) |
| The types that are made from the copy of the contract | `src/contract/` and `src-tauri/src/contract/` | None: ARCH-04 holds them |
| What the window knows of the session, the capabilities, the person's consent to telemetry, the frames' way to the areas, and whether the stream reconnects | `src/startup/` | `startup` |
| Which shows, a screen before the app, the start-up screen among them, or the window's frame | The window's composition file, by what `startup` holds ([The session](#the-session)) | `startup` |
| The open workspace, with its permissions and its versions, whether the person may send an operation there, which roles rank below theirs, what a change of it does to it, what hands it over, which the page Members uses too, the next one that opens where the person leaves or deletes it, and the one that opens where they joined it | `src/workspaces/`, with the one function of UI-04 | `workspaces` |
| The person's own name, email address and the address of their picture, which the window's frame shows, with the picture that `shell` holds | `src/profile/`, which the window's composition file gives `navigation`, and of which it gives `sign_in` the email address (ARCH-12) | `profile`, and `sign_in` for the address that Sign in shows filled in after a session that ended elsewhere (SIGN_IN-060) |
| The dialog that changes the account's email address, which Verify your email opens too | `src/profile/`, which the window's composition file gives `sign_in` (ARCH-12) | `profile`, and `sign_in` for the link that opens it (SIGN_IN-057) |
| The tabs of the page Members, with the count beside Invitations and the button that invites someone | `src/members/`, to which the window's composition file gives what `invitations` shows in its tab and holds (ARCH-12, ADR-0082) | `members` (MEMBERS-018), and `invitations` for its tab, its count and the button |
| The invitations that wait for the person: the bell beside the account's control, with its popover, and the list on No workspace | `src/invitations/`, whose `Bell` the window's composition file gives `navigation`, whose `OnNoWorkspace` it gives `workspaces`, and whose `HeldInvitations`, which holds how many wait and the person's answers, it draws around the window's frame (ARCH-12, ADR-0082) | `invitations`, `navigation` for the bell's place (NAVIGATION-003), and `workspaces` for what No workspace shows of its own beside them (WORKSPACES-058) |
| The answers to the general refusals | The areas that UI-06 names, which the composition file of each half joins to the code that sends requests (ARCH-12) | The area that UI-06 names for each |
| The components, the kit's tokens and the motion classes | `src/components/` (UI-01, UI-02, UI-09) | `components` |
| What the tests of more than one area share, such as the stand-ins | The directories of support that [Tests](#tests) names | None: TEST-03 and TEST-07 hold it |
| Dates and times, how far off a time is, how large a file is, and how much of it went | `src/components/`, the one function of UI-12 for each, and the device's region in `src-tauri/src/shell/`, which reads it of the system, and which reaches the function through the window's composition file before the file draws the window (ARCH-12) | `components`, and `shell` for the region |
| The words of the window | `src/components/`, the one function of UI-03, and each area's words in its directory. `WindowLocale`, in `src/components/`, in which the window's composition file draws everything, gives React Aria's parts the locale of the one function of UI-12, for the words that React Aria writes itself (ADR-0029) | `components` for the function and `WindowLocale`, and each area for its words |

## Tests

The tests are at three levels (TEST-02). TEST-03 says what stands in for what is outside the code under test, and TEST-04 what a test may give as an API's answer (ADR-0018). An area's tests are in a directory named for the area, as its code is:

| Path | Holds |
|---|---|
| `src-tauri/tests/<area>/` | The area's shell tests. Those of `shell` in `src-tauri/tests/shell/system/` change what the person at the machine has, and `just device-test` runs them (ADR-0059) |
| `src/<area>/`, in the files whose names end in `.test.ts` or `.test.tsx` | The area's window tests, and, in `src/shell/`, the tests of the stand-in for the shell, which TEST-04 names, of what the window tests' support in `tests/window/` does as a test ends, which takes away what the test left, so that a test depends on no other (TEST-05), and checks the page's accessibility (UI-11), and of the window's composition file's ask for the region (SHELL-057), since the window tests are read from `src/` alone. A test that starts the window's composition file stands in the directory of the area whose behavior it proves, and uses each area, as ARCH-11 says |
| `tests/app/app/<area>/` | The area's app tests |
| `tests/app/installed/<area>/` | The area's tests that install the app with a system's installer |
| `tests/app/dev/` | The test that runs the app from the working tree (OPS-02) |
| `tests/app/released/` | The check of a release's installer, which the release job runs on each system (OPS-03) |
| `tests/app/look/` | The screens that `just look` photographs of the built app, by area, for a person to look at, which is no level of the tests ([docs/operations/ci.md](operations/ci.md#the-tasks)) |
| `src-tauri/tests/support/`, `tests/window/`, `tests/app/support/` | What the tests of one level share (TEST-07) |
| `tests/kit/` | The comparison of the components with the kit's previews, which `just kit-check` runs, and which is no level of the tests: the plan's last step deletes it (ADR-0003) |
| `tests/support/` | What the shell tests and the app tests share: the stand-ins that answer on a loopback address, the key that signs what the stand-in for the place that serves updates serves, a session as an API answers one, the reading of the log file, the end of a program, and the wait for what a test expects (TEST-05). The tests of the checks use the key and the end of a program too |
| `xtask/src/fixture.rs` | What the tests of several checks share. What the tests of one check share, where they stand in several files, is in its `tests.rs` (TEST-07) |

An app test that reads the window through the system's driver for its webview runs on Linux and on Windows, and macOS has no such driver. One that reads a file of WebView2's runs on Windows alone (SHELL-149). One that needs what only the tests' own display on Linux gives, such as the color of a point of the window or a screen that holds the window whole, or what only Linux has, such as the variables of its locale, runs on Linux alone (ADR-0021, ADR-0068). The check of an update presses its link `Restart to update` through the system's accessibility interface on macOS and on Windows (ADR-0021).

The repository's checks are a program of their own, in `xtask/`, and each check has the tests that prove the rule that it holds. [docs/operations/ci.md](operations/ci.md#what-ci-runs) names the tasks that run the tests and the checks.

## Glossary

The documents assume that a developer knows these acronyms, and don't spell them out: API, CI, CSS, HTTPS, ID, JSON, RFC, TLS, UI and URL. These names are written in capitals, and are no acronyms to spell out: AA, BSD, BSL, CDLA, EN, GCC, GNOME, GPL, GTK, ISC, LGPL, MIT, MPL, OFL, README and SIL.

| Term | Meaning |
|---|---|
| AppImage tools | The programs that make the `.AppImage` with Tauri's bundler: linuxdeploy, which gathers the system's libraries, its plugin for GTK, AppImageKit's `AppRun`, which starts the app inside it, and the packer, which puts the AppImage's runtime at its head (ADR-0027) |
| AppImage's runtime | The program at the head of an `.AppImage` that opens it when a person starts it. The repository holds the one that the client's `.AppImage` carries (ADR-0027) |
| Area | A part of the client that has a spec of its own, and a directory of its own in each half that holds code of it. [The plan](plan.md#the-areas) lists the areas |
| Audit log | The list that an API keeps of who did what, a workspace's or a person's own, each entry of which names its action, such as `member.removed` |
| Behavior | One statement of an area's spec, with an ID, that a test proves (DOC-09) |
| Board | One drawing of the design, a file of `design/export/` |
| Bridge | The one module of the window that sends commands to the shell and takes its messages |
| Capabilities | What `GET /v1/capabilities` answers: the deployment's features, the providers that a person signs in through, and its terms of service |
| Client | The desktop app that this repository builds. A client of a provider is another thing: what the provider knows an app by that asks it to sign a person in, by an ID and the addresses to which it sends a browser back. The client of an audit log's entry is a third: whatever program made the request that the entry records, by its address and its `User-Agent`, as the contract names it |
| Command | A named request of the window to the shell, with a typed input and a typed answer |
| Component | A part that screens are built from, such as a button or a table, which holds its own look |
| Composition file | The one file of a half that names the half's areas and joins them |
| Content policy | What the build tells the window about where it may load scripts, styles, typefaces and pictures from |
| Contract | The OpenAPI document `openapi.json` that an API publishes: its operations, with their requests, answers and error codes, and the frames of its stream (ADR-0002) |
| Copy of the contract | The contract as the repository holds it, in `contract/`, which says what the client may use of an API |
| Development build | A build that no person installs: one that a developer runs while working on the client, or that a test or a check runs, but for the check of a release's installer, which runs the release's own (OPS-03) |
| Device store | The one file in which the shell keeps what the person chose on this device and the installation's ID ([The foundation](#the-foundation)) |
| Device token | A value that the API returns with a session's tokens, which the app keeps and sends with a later sign-in |
| Failure | How a request ends for the window when it doesn't succeed, in one of the four kinds that ARCH-05 names |
| Feature | A part of what an API offers that a deployment may be without, which the capabilities name as on or off |
| Field error | One entry of a problem's `errors`: the field of the request that the API refused, and a code that says why |
| Foundation | What more than one area stands on, which [The foundation](#the-foundation) lists beside the duties of [On the device](plan.md#on-the-device) (ADR-0023) |
| Frame | One event of the stream, with a name that the contract's event catalog lists |
| General board | A board that says what holds for every screen, or for every screen of a kind, such as every list |
| General refusal | A refusal whose code starts with `request.`, which the contract documents for operations of several areas |
| Index file | The one file of an area's directory through which code outside the directory uses the area, but for what ARCH-10 names |
| Kit | The set of components that the design's boards are built with, in `design/kit/` |
| Loopback address | An address that reaches only the device itself |
| Measure | One value that the app records of a metric, such as how long one try of a request took, with the values of the metric's attributes (SHELL-047) |
| Member | A user who belongs to a workspace, with a role in it |
| Message | What the shell tells the window unasked, such as a frame that arrived |
| Metric | A number that the app records over time as telemetry, such as how many requests failed, with its name, its kind, its unit and its attributes (CODE-22) |
| Motion class | A named way of moving, such as fading in, which the components' stylesheet defines and a screen's code uses by its name |
| Mutant | The code with one small change, such as a `<` made `<=` or a call left out, against which its tests run: one that no test fails on shows a part of the code that no test holds. A tool makes them, or a person by hand, and mutation testing is the run of the tests against each (ADR-0058) |
| Operation | One method on one path of the contract, such as `GET /v1/capabilities` |
| Owed step | A screen before the app that an account must pass: proving its email address, setting up an authenticator app, or accepting the terms of service |
| Permission | A name, such as `members.read`, that a workspace's answer lists for what the person's role may do there, and that an operation of a workspace names as its `x-permission` |
| Person | Whoever uses the app |
| Portal | On Linux, a desktop's service on the session bus that gives an app what it asks of the desktop, such as its setting of light or dark, and says when that changes |
| Problem | The body of an answer of the API that is no success: its status, its code, a title and a detail for humans, its trace ID, and its field errors where it has them |
| Product | An app that a developer builds from a copy of this template |
| Provider | A service that a person signs in through, with an account that they hold there. The capabilities list those that the deployment offers, and an account can be connected to one that it offered before |
| Rail | The sidebar once it is folded, 52 pixels wide, which shows the icons of its entries and none of their words |
| Refusal | An answer of the API of 400 or more whose body is a problem, and whose `Retry-After`, where it has one, is a number of seconds (ARCH-05) |
| Region | The device's region: the country or the area that the system's setting of how dates and numbers are written names, as `SE`, which the shell reads (SHELL-019), and in whose form the window writes a date, a time and a number (UI-12) |
| Release job | The four jobs of CI's workflow that make a release, once every other job of a run on `main` has passed ([Releases](operations/releases.md#what-the-run-does)) |
| Replay | The frames that the API sends on a stream whose open carries a `Last-Event-ID` (STARTUP-013), after the stream's first frame, `stream.opened`, of what happened after the frame of that ID and before the stream opened. Where the API doesn't send all of them, the `stream.opened` says that the replay was cut short, by its `truncated` (STARTUP-017) |
| Role | What a member is in a workspace, which the contract ranks from the highest to the lowest: owner, admin, member |
| Screen | What the window shows for one purpose: a page, a dialog, or a panel before the app |
| Secret Service | On Linux, the interface on the session bus by which an app reaches the desktop's store of secrets, such as GNOME's keyring |
| Sender | The one module of the shell that sends every request to the API |
| Session | A person's signed-in state on a device, on this one where nothing says another, which the API began at a sign-in and which lasts until it ends there or the person signs out |
| Session bus | On Linux, the channel of D-Bus on which the programs of one person's desktop session reach each other, at the address that the variable `DBUS_SESSION_BUS_ADDRESS` names |
| Session's tokens | The access token, which goes with each request that needs a signed-in person, and the refresh token, which gets a new pair |
| Shell | The half of the app that is a program on the device, written in Rust. The area `shell` is another thing, an area with a part in each half |
| Signed URL | An address of a file's bytes that the API signs for one session, which takes the place of a credential until it expires |
| Span | One timed piece of what the app did, such as a request to the API, with its name and its attributes, which the app records as telemetry (CODE-22) |
| Spec | The document of one area, in `docs/spec/`, which states what the area guarantees as behaviors |
| Stand-in | What takes the place, in a test, of something outside the code under test, such as a program that answers as an API would |
| State | One of the forms that a screen takes, such as loading, failed or empty |
| Stream | The one connection on which the API sends the app server-sent events (SSE), frame by frame, while a session lasts |
| Superadmin | A user whom a deployment lets list, create, transfer and delete workspaces, whichever they belong to |
| Threat model | The document that lists what could go wrong for the client's security, and which rule or behavior answers each |
| Token of the kit | A named value of the design, such as a color or a radius, which the components and the screens use by its name |
| Trace ID | The ID of a trace: the one that the API gives each request, which a problem, a frame and an answer's `Server-Timing` carry, and the one that the shell gives the span of a try of a request (SHELL-047), which the API's trace of the try takes where the try carries the span's `traceparent` (SHELL-056) |
| Trace reference | A refusal's trace ID as a screen shows it, shortened, for a person to quote |
| Transfer | Of a file, its upload or its download, as both halves of the app and the message `transfer` name the two (ADR-0070). Of a workspace, its handing over to another owner |
| Webview | The part of a system that draws web content inside an app's window, in which the window's code runs |
| Window | The half of the app that draws the screens, written in TypeScript, and the one window of the system that shows it |
| Window's frame | What the window shows around every screen: the sidebar, and what opens from it |
| Words of an area | The words that the window shows for an area, which the area keeps in its directory, apart from the code that shows them, and which that code reads through one function (UI-03) |
| Workspace | What a product's users share: its members, each with a role, and what belongs to it, such as its files |
| X server | On Linux, the program that draws the windows and takes the keys, and that holds the clipboard, at the place that the variable `DISPLAY` names, which may be another host |
| `x-access` | The mark that the contract puts on each operation for who may send it: anyone (`public`), a signed-in user (`user`), a member of the workspace (`workspace`) or a superadmin (`superadmin`) |

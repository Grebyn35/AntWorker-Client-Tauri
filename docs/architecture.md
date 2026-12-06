# Architecture

How the client is put together: its two halves and what passes between them, how the shell carries the contract, how the code is laid out by area, what decides what a screen offers, where the design's general boards have their homes, and where each duty of [On the device](plan.md#on-the-device) lives. The [glossary](#glossary) defines the terms.

The rules that bind the code are in [docs/standards/](standards/README.md), and this document cites them by their IDs. Until a part is built, what this document says of it is its intended design (DOC-01), and [the plan](plan.md#the-steps) says which step builds it.

## The two halves

The client is one desktop app, built with Tauri, in two halves:

| Half | Written in | Holds |
|---|---|---|
| The shell | Rust | The program that runs on the device. It opens the window, keeps the session and its secrets, sends every request to the API, holds the stream, and does what [On the device](plan.md#on-the-device) lists |
| The window | TypeScript | The page that the shell's window shows. It draws the screens, from the components, and holds what the screens show of the API's answers |

Which libraries each half is built on is chosen when its parts are built, as [the plan](plan.md#the-steps) says of its third and fourth steps.

## What passes between the halves

The window's code and the shell deal with each other in three ways:

- **A command.** The window asks the shell to do something, and gets an answer or a failure: to send an operation of the contract, to start a provider's sign-in, to let the person pick a file. A command has a name, a typed input and a typed answer, and the window is granted each command by its name (SEC-04).
- **A message.** The shell tells the window what happened, unasked: a frame of the stream arrived, the session ended, an update is ready.
- **A picture.** The shell fetches each picture that a screen shows of the API's, such as an avatar, and hands it to the window.

One module of the window, the bridge, sends the commands and takes the messages, and the window's other code goes through it (ARCH-01). The window asks the network for nothing, but for its own code in a development build (ARCH-02). No answer of a command and no message carries a session's token or a device token (SEC-02).

## The API, through the shell

The window knows the API as the operations of the copy of the contract, and the shell sends them.

- **A request names an operation.** A screen's code gives the bridge an operation of the copy, with its parameters and its body, in types that are made from the copy (ARCH-04). One client in the shell sends every request to the API (ARCH-03): it holds the address that the app was built for, and what [On the device](plan.md#on-the-device) says of a request that fails on its way is its work.
- **The shell adds what it alone holds, and keeps what it alone may hold.** It puts the session's access token on a request that needs one. It adds the device's name, its ID and the device tokens to the requests whose bodies take them. It takes the session's tokens and the device token out of an answer that brings them, and stores them, before the answer goes to the window (SEC-01, SEC-02).
- **A request ends in one of two ways for the window:** as the answer of a success, or as a failure value (ARCH-05). A failure is one of three kinds: a refusal, which is a problem that the API answered with, with its status, its code, its trace ID, and its field errors where it has them; no answer, where the request reached no API or its answer never came; and an answer that the copy doesn't document for the operation. The window's code decides by the kind, and by a refusal's code (ARCH-06).
- **What the copy doesn't hold is passed over** (ARCH-07): a field that it doesn't document, and a frame whose name it doesn't list.

Some refusals never reach the screen whose request they answer: the shell, or one area, answers them wherever they come, as UI-06 lists for each general refusal of the contract.

## The session

The shell holds the session: its tokens, in the system's store of secrets, and what it is. The window holds no token. It knows the session by what the shell tells it: whether there is one, which user it signs in, and which steps the account owes ([What a screen offers](#what-a-screen-offers)).

- **One part of the shell decides when the tokens are refreshed** (ARCH-08): the `startup` area's. The window keeps no timer for it.
- **The device's clock ends no session.** A session ends when the API says that it has, such as by refusing a refresh, and when the person signs out. The shell never ends one because a time that the API gave has passed on the device's clock.
- **A refresh that comes late is made good.** When the API refuses a request as `request.access_token_expired`, the shell refreshes the tokens and sends the request again, once. A device whose clock is wrong pays one more request, and keeps its session.

## The stream

The `startup` area's part of the shell holds the stream, as [On the device](plan.md#on-the-device) says. It passes each frame to the window as a message, and the `startup` area's part of the window hands the frame to each area that asked for frames of its name. An area changes what it holds by a frame as it does by an answer (ARCH-13).

## The code, by area

[The plan](plan.md#the-areas) lists the areas. An area's code is in a directory named for the area, in each half that holds code of it (ADR-0010, ARCH-09):

| Path | Holds |
|---|---|
| `src-tauri/src/<area>/` | The area's part of the shell |
| `src/<area>/` | The area's part of the window |
| `contract/` | The copy of the contract, and the list of what the client leaves unused of it (ADR-0002) |
| `design/` | The design's export and the kit, a reference that the app's build doesn't read (ADR-0011) |

Each half has one composition file beside its areas' directories, which names the areas and joins them (ARCH-12).

The areas in the two halves:

| Area | Its part of the shell | Its part of the window |
|---|---|---|
| `shell` | The client that sends the operations, the store of secrets, the window with its limits, the one instance, the updates, the log, the files, the clipboard, and the pages that open elsewhere | The bridge |
| `startup` | The session and its refresh, and the stream | The start-up screen, what the window knows of the session, the capabilities, and the frames' way to the areas |
| `sign_in` | A provider's sign-in, the device's name and ID, and the device tokens | Its screens |
| `navigation` | None | The window's frame around every screen, and what the person chose on this device |
| `components` | None | The components |
| `your_data` | The sending of telemetry | Its screens |
| Each other area | None | Its screens |

An area is used from outside its directory through its index file alone (ARCH-10), and which area may use which is a short list (ARCH-11):

- `components` uses no area.
- `shell` may use `components`.
- `startup` may use `shell` and `components`.
- `navigation` may use `shell`, `startup` and `components`.
- Each other area may use those four.
- `members`, `invitations` and `workspace_files`, whose screens are of a workspace, may also use `workspaces`, which holds the open workspace.
- The composition file of a half may use each area of that half.

An area's pages, and what it puts into the window's frame, such as its entry in the sidebar, reach `navigation` through the window's composition file: the area's index file gives them, and the composition file hands them on. So `navigation` names no area whose pages it shows, and a product that deletes an area's directory (ADR-0010) takes its line out of the composition file.

## What the window holds

Each thing that the API gave, such as a list of members or a profile, is held in one place in the window, in the area that its operation belongs to (ARCH-13). An answer or a frame changes it there, every screen that shows it reads it there, and it is dropped when the session ends.

## What a screen offers

A screen offers a person only what the API would take from them (UI-04). Four answers of the API decide that:

| What decides | Where the API gives it | What follows it |
|---|---|---|
| A feature of the deployment | `GET /v1/capabilities`, under `features` | A screen, a row of a menu or an action that belongs to the feature shows only while the answer has the feature on. A feature that the answer doesn't name is off (ADR-0010) |
| A permission in a workspace | The workspace's answer, under `permissions` | A control that sends an operation whose `x-access` is `workspace` shows only while that workspace's permissions hold the operation's `x-permission` |
| Being a superadmin | `GET /v1/users/me/superadmin` | A control that sends an operation whose `x-access` is `superadmin` shows only while the answer is true |
| What the account owes | The session, as `email_verification_required`, `second_factor_setup_required` and `terms_acceptance_due` | The owed steps, which a person who owes one meets before the app's pages |

`GET /v1/capabilities` also gives the providers that a person signs in through, and the deployment's terms of service or none, and the screens before the app follow both.

The `startup` area's part of the window reads the capabilities and holds what the session owes, the `workspaces` area holds the open workspace with its permissions, and the `superadmin` area holds whether the person is a superadmin. A screen of a workspace asks one function of the `workspaces` area whether the person may send an operation there, and names no permission itself: the function reads the operation's `x-permission` from the copy of the contract. Each of the four is read when the app starts or a workspace opens, and again when a frame or a refusal says that it changed, as UI-06 lists for the refusals.

## What a screen is built from

A screen is built from the components, in the `components` area, and from plain elements for its layout (UI-02). The look is in the tokens and in the components' source, and in no screen (UI-01, ADR-0014).

The design's general boards say what holds for every screen. Each has its home in a rule, or in the behaviors of an area's spec:

| Board | Rules | Behaviors |
|---|---|---|
| `Dlg-01-In-the-window.dc.html` | None | `components`: a dialog opens inside the window, over a backdrop |
| `Dlg-06-Confirmations.dc.html` | UI-07: when a confirmation is asked, what it says, and how it ends | Each confirmation that it draws, in the area whose action it confirms |
| `Dlg-11-Pages-that-load.dc.html` | UI-08: how a page loads, and how it fails to | None |
| `Dlg-12-Failures-and-answers.dc.html` | UI-05: which surface each answer gets. UI-06: the general refusals | The words of each toast that it lists, in the area whose action it follows |
| `Motion-01-Rules.dc.html` | UI-09: what repeats, and what the system's setting that reduces motion does | `components`: the motion classes, and the settings that it lists |
| `Motion-02-Moments.dc.html` | UI-09: only the moments that it lists move | Each moment, in the area or the component that shows it |
| `Desk-01-Window.dc.html` | UI-12: dates and times | `shell`: the window's title bar and its sizes. `navigation`: what scrolls, the widths, and the theme |
| `Desk-02-Keyboard.dc.html` | UI-10: its six rules, and where focus starts | `components`: the keys of each component |
| `Desk-03-Built-from.dc.html` | UI-02: what is a component and what is layout | `components`: the component that each drawn part is built from |

## On the device

Where each duty of [On the device](plan.md#on-the-device) lives in the code, and which area's spec states it as behaviors when it is built:

| Duty | Lives in | Stated by |
|---|---|---|
| Secrets | `src-tauri/src/shell/`, the store of secrets, which `startup` and `sign_in` use | `startup` for the session's tokens, `sign_in` for the device tokens |
| A session across starts | `src-tauri/src/startup/`, and the start-up screen in `src/startup/` | `startup` |
| Fresh tokens | `src-tauri/src/startup/` | `startup` |
| Leaving a session | `src-tauri/src/startup/` | `startup` |
| Requests to the API | `src-tauri/src/shell/`, the client | `shell` |
| A request that fails on its way | `src-tauri/src/shell/`, the client | `shell` |
| The stream | `src-tauri/src/startup/`, and the frames' way to the areas in `src/startup/` | `startup` |
| A provider's sign-in | `src-tauri/src/sign_in/` | `sign_in`, and `security` for adding a provider to an account |
| The device's name and ID | `src-tauri/src/sign_in/` | `sign_in` |
| Telemetry | `src-tauri/src/your_data/` | `your_data` |
| Logs | `src-tauri/src/shell/` | `shell` |
| One instance | `src-tauri/src/shell/` | `shell` |
| The window | `src-tauri/src/shell/` | `shell` |
| The window's limits | `src-tauri/src/shell/`, and the build's settings beside it | `shell` |
| What the person chose on this device | `src/navigation/` | `navigation` |
| Files | `src-tauri/src/shell/` | `shell` |
| The clipboard | `src-tauri/src/shell/` | `shell` |
| Pages elsewhere | `src-tauri/src/shell/` | `shell` |
| Updates | `src-tauri/src/shell/`, and what the window shows of an update in the area that [the plan](plan.md#the-steps) builds it in | `shell` |
| Installers | The build's settings in `src-tauri/`, and the release job | `shell` |

## Tests

The tests are at three levels, each with what is real in it and what stands in for the rest (TEST-02, TEST-03). In a test, a stand-in answers in an API's place, and gives the answers that the copy of the contract documents (TEST-04, ADR-0018).

## Glossary

| Term | Meaning |
|---|---|
| Area | A part of the client that has a spec of its own, and a directory of its own in each half that holds code of it. [The plan](plan.md#the-areas) lists the areas |
| Behavior | One statement of an area's spec, with an ID, that a test proves (DOC-09) |
| Board | One drawing of the design, a file of `design/export/` |
| Bridge | The one module of the window that sends commands to the shell and takes its messages |
| Capabilities | What `GET /v1/capabilities` answers: the deployment's features, the providers that a person signs in through, and its terms of service |
| Command | A named request of the window to the shell, with a typed input and a typed answer |
| Component | A part that screens are built from, such as a button or a table, which holds its own look |
| Composition file | The one file of a half that names the half's areas and joins them |
| Content policy | What the build tells the window about where it may load scripts, styles, typefaces and pictures from |
| Contract | The OpenAPI document `openapi.json` that an API publishes: its operations, with their requests, answers and error codes, and the frames of its stream (ADR-0002) |
| Copy of the contract | The contract as the repository holds it, in `contract/`, which says what the client may use of an API |
| Development build | A build that a developer runs while working on the client, which no person installs |
| Device token | A value that the API returns to a registration or a sign-in, which the app keeps and sends with a later sign-in |
| Failure | How a request ends for the window when it doesn't succeed: a refusal, no answer, or an answer that the copy doesn't document |
| Feature | A part of what an API offers that a deployment may be without, which the capabilities name as on or off |
| Field error | One entry of a problem's `errors`: the field of the request that the API refused, and a code that says why |
| Frame | One event of the stream, with a name that the contract's event catalog lists |
| General board | A board that says what holds for every screen, and draws no one area |
| General refusal | A refusal whose code starts with `request.`, which the contract documents for operations of several areas |
| Index file | The one file of an area's directory through which code outside the directory uses the area |
| Kit | The set of components that the design's boards are built with, in `design/kit/` |
| Loopback address | An address that reaches only the device itself |
| Message | What the shell tells the window unasked, such as a frame that arrived |
| Operation | One method on one path of the contract, such as `GET /v1/capabilities` |
| Owed step | A screen before the app that an account must pass: proving its email address, setting up an authenticator app, or accepting the terms of service |
| Permission | A name, such as `members.read`, that a workspace's answer lists for what the person's role may do there, and that an operation of a workspace names as its `x-permission` |
| Person | Whoever uses the app |
| Problem | The body of an answer of the API that is no success: its status, its code, a title and a detail for humans, its trace ID, and its field errors where it has them |
| Product | An app that a developer builds from a copy of this template |
| Reference | A refusal's trace ID as a screen shows it, shortened, for a person to quote |
| Refusal | An answer of the API whose body is a problem |
| Screen | What the window shows for one purpose: a page, a dialog, or a panel before the app |
| Session | A person's signed-in state on this device, which the API began at a sign-in and which lasts until it ends there or the person signs out |
| Session's tokens | The access token, which goes with each request that needs a signed-in person, and the refresh token, which gets a new pair |
| Shell | The half of the app that is a program on the device, written in Rust |
| Stand-in | A program that answers in a test in the place of something outside the code under test, such as an API |
| State | One of the forms that a screen takes, such as loading, failed or empty |
| Stream | The one connection on which the API sends the app server-sent events (SSE), frame by frame, while a session lasts |
| Threat model | The document that lists what could go wrong for the client's security, and which rule or behavior answers each |
| Token of the kit | A named value of the design, such as a color or a radius, which the components and the screens use by its name |
| Trace ID | The ID that the API gives each request, which a problem and a frame carry |
| Window | The half of the app that draws the screens, written in TypeScript, and the one window of the system that shows it |
| Window's frame | What the window shows around every screen: the sidebar, and what opens from it |

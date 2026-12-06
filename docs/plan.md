# The plan

How the client gets built: what it is built from, the steps and what each ends with, its areas, the systems it is built for, and what the app does on the device. Each step has an issue, open until the step is done, which holds what the step's working session needs beyond this file (DOC-07). The last step deletes this file, and from then on what is left to do is in the issues alone.

## What the client is built from

| For | Source |
|---|---|
| What the client does with an API | The contract of the AntWorker API, `openapi.json`, and nothing else of an API (ADR-0002) |
| The screens, the flows, the words and the motion | The design's boards, in `design/export/` (ADR-0003) |
| How a component looks, and which properties it has | The kit that the boards are built from, in `design/kit/` (ADR-0003) |
| What the app does on the device | [On the device](#on-the-device), and the boards `Desk-01-Window.dc.html` and `Desk-04-Update.dc.html` |

The design's export and the kit are in the repository as a reference, and the app's build reads no file of `design/` (ADR-0011). Of the kit, the client takes the values of its tokens and its two typefaces as they are (ADR-0003). A copy of the contract comes into the repository in the third step.

## The steps

One working session takes one step, or one area of the seventh. A step is done when everything that its entry names is done, what it ends with among it, and its review is complete ([Reviews](standards/README.md#reviews)). Its issue closes then.

1. **Plan.** This file, the README, the rules of how the work is done ([standards README](standards/README.md), the `DOC` rules, the [spec README](spec/README.md), `CLAUDE.md`, and the skills and the reviewer in `.claude/`), `design/` with its README, and the decisions that the client starts from, as architecture decision records (ADRs).
   - Ends with: these documents, reviewed, and the ADRs that they propose accepted.
2. **Architecture and rules.** `docs/architecture.md`, with the glossary: the two halves of a Tauri app, the shell that runs on the device and the window that draws the screens, and what crosses between them; where each line of [On the device](#on-the-device) lives, and which area's spec states it; how an area is laid out in the code, in a directory of its own; how a screen follows what the API's capabilities answer (ADR-0010), and what a workspace's permissions answer. The rule files of the code, each with its prefix in the standards README, among them the rules of the tests: their levels, what stands in for an API in a test, and what a test holds for each part of a behavior's statement. The general boards of the design get their homes: which become rules that every screen follows, such as how a failure is shown and how things move, and which become behaviors of an area.
   - Ends with: those documents, reviewed, and the ADRs that they propose accepted. The bars that the owner sets, among them the security bar, are decided in this step.
3. **Walking skeleton.** A window that opens. It is the first code of the `shell` area, whose spec begins with the behaviors that this step builds. What the app does to update is among them: when it asks for a newer version, that it downloads one without asking, checks its signature, and installs it when the person restarts. Until the later steps build what `Desk-04-Update.dc.html` draws, a plain line in the window says that an update is ready, in the words that the board gives its line before the app, with a button to restart. The repository's tasks and CI, with the checks of the documents, of the map from behaviors to tests (DOC-09), and of the contract's coverage (ADR-0002), and the copy of the contract. An installer for each of [the systems](#the-systems). The release job signs the Windows and the macOS installer with a certificate when the repository's secrets hold one for that system. When they hold none, it says so, leaves the Windows installer without a signature, and signs the macOS one ad hoc (ADR-0008). `SECURITY.md`, `CHANGELOG.md`, and `docs/operations/` for CI, releases and updates, with the threat model and the map of the security bar's requirements, each begun with what this step builds (ADR-0015). The updater, shown to work from end to end, twice (ADR-0004, ADR-0009):
   - In CI, on each of the systems: the check makes a key where it runs, installs a build that holds the key's public half, and serves it a newer build, signed with that key, to which the installed app updates. No person installs such a build.
   - Then on the owner's machine: the owner makes the key that signs the releases, which no working session makes or reads, and asks for a first release and a second. They install the first from the repository's releases, and their app updates to the second.
   - Ends with: the update shown in CI on each of the systems; the owner's own installed app, which has updated itself and which every later step reaches as an update; the release job shown, while the secrets hold no certificate, to say so, to leave the Windows installer without a signature and to sign the macOS one ad hoc, with `docs/operations/` saying what of signing with a certificate no run could show without one; and `CLAUDE.md` listing the tasks.
4. **Components.** The components that the boards use, which are those that the boards mount by name and those that `Desk-03-Built-from.dc.html` names for the parts that they draw, as source in the repository, with the kit's tokens and typefaces, in the light and the dark theme. This step chooses which libraries a component is built on, which components it takes as source from the kit that this one was made from, and where the typefaces' files come from: a copy of the kit's, or a package of the same typeface. A test compares each component with the kit's preview of it, and this step chooses how. The comparison is the template's own while the plan runs, and the last step deletes it (ADR-0003).
   - Ends with: each such component, with its tests, which is the whole of the `components` area.
5. **Thin slice.** Signing in, the sidebar, and the list of a workspace's members changing as the stream's frames arrive, against a running API that serves the contract. The sidebar carries what `Desk-04-Update.dc.html` draws of an update there and in the account menu, in place of the third step's plain line. What that board draws elsewhere comes with the part of the app that it draws it in. It is the first code of six areas, `startup`, `sign_in`, `navigation`, `workspaces`, `profile` and `members`, and each one's spec begins with the behaviors that the slice builds.
   - Ends with: those behaviors, each with its test, in an app that the updater delivers, and the owner's yes to how the slice looks, written into this step's issue (ADR-0006).
6. **Rule fixes.** What the slice showed to be wrong or missing in the architecture and the rules is corrected, before the other areas repeat it, and `docs/guides/` says how an area is added.
   - Ends with: the corrected documents, and the slice's code following them.
7. **The remaining areas,** one at a time. Each area's spec is written from the lists that the [spec README](spec/README.md#what-a-spec-is-written-from) gives it, and brought with its tests and its code. Each area but `components` gets an issue of its own when this step begins, and the working session that takes the issue builds the area whole: what the earlier steps left of it (DOC-14).
   - Ends with: each area that has such an issue built whole and reviewed, with the owner's yes to how it looks written into that issue (ADR-0006), and no operation and no frame left in a row of [The areas](#the-areas): each is named by a behavior of its area's spec, or by the list of what the client leaves unused (ADR-0002). No line is left in [On the device](#on-the-device) either.
8. **Release candidate.** `docs/guides/` says how a product starts from the template. The changelog and the README describe the client as built. The comparison of the components with the kit's previews is deleted, so that a product gets none (ADR-0003), and so is `design/`, in the change that ADR-0012 describes. The map of the security bar's requirements has a place for each one (SEC-16). A release candidate is released. This file is deleted. The same change rewrites each rule and each document that names it, but for the ADRs, which keep their text once they are accepted (DOC-10), and from then on the check of the contract's coverage reads the specs and the list alone.
   - Ends with: a release candidate that an installed app updates to.

## The areas

An area is the unit that a spec covers ([spec README](spec/README.md)). The areas below hold the contract between them. Each operation and each frame stands in the row of one area, until a behavior of that area's spec names it, or the list of what the client leaves unused does. The change that brings the behavior moves it from the row to that spec's Contract section, and the change that leaves it unused moves it to the list (DOC-14). A behavior of another area that uses the operation or the frame names it, and moves nothing. The check of the contract's coverage reads the rows, the specs' Contract sections and the list of what the client leaves unused, and fails on an operation or a frame that stands in none of the three, or in two (ADR-0002).

| Area | Holds | Operations | Frames |
|---|---|---|---|
| `startup` | Start-up and live updates | `GET /v1/capabilities`<br>`POST /v1/sessions/refresh`<br>`GET /v1/users/me/events`<br>`GET /v1/users/me/sessions/current` | `stream.beat`<br>`stream.closed`<br>`stream.opened` |
| `sign_in` | Signing up and in | `POST /v1/password-resets`<br>`POST /v1/password-resets/confirm`<br>`POST /v1/sessions`<br>`POST /v1/sessions/provider`<br>`POST /v1/sessions/second-factor`<br>`POST /v1/users`<br>`POST /v1/users/me/email/verification`<br>`POST /v1/users/me/email/verification/confirm`<br>`DELETE /v1/users/me/sessions/current`<br>`POST /v1/users/me/sessions/current/reauthenticate`<br>`POST /v1/users/me/sessions/current/reauthenticate/provider`<br>`GET /v1/users/me/terms`<br>`POST /v1/users/me/terms/accept` | `terms.accepted` |
| `profile` | Account: profile | `GET /v1/public/avatars/{avatar_id}`<br>`GET /v1/users/me`<br>`PATCH /v1/users/me`<br>`DELETE /v1/users/me/avatar`<br>`PUT /v1/users/me/avatar`<br>`POST /v1/users/me/email/change`<br>`POST /v1/users/me/email/change/confirm` | `user.updated` |
| `security` | Account: security and devices | `GET /v1/users/me/identities`<br>`POST /v1/users/me/identities/password`<br>`POST /v1/users/me/identities/provider`<br>`DELETE /v1/users/me/identities/{identity_id}`<br>`POST /v1/users/me/password/change`<br>`GET /v1/users/me/second-factors`<br>`POST /v1/users/me/second-factors/recovery-codes`<br>`DELETE /v1/users/me/second-factors/totp`<br>`POST /v1/users/me/second-factors/totp/setup`<br>`POST /v1/users/me/second-factors/totp/setup/confirm`<br>`GET /v1/users/me/sessions`<br>`DELETE /v1/users/me/sessions/others`<br>`DELETE /v1/users/me/sessions/{session_id}` | `identity.added`<br>`identity.removed`<br>`recovery_codes.issued`<br>`second_factor.enabled`<br>`second_factor.removed`<br>`session.created`<br>`session.ended` |
| `your_data` | Account: your data | `DELETE /v1/users/me`<br>`GET /v1/users/me/audit-entries`<br>`GET /v1/users/me/exports`<br>`POST /v1/users/me/exports`<br>`GET /v1/users/me/exports/{export_id}`<br>`GET /v1/users/me/exports/{export_id}/content`<br>`GET /v1/users/me/telemetry-consent`<br>`PUT /v1/users/me/telemetry-consent`<br>`POST /v1/users/me/telemetry/logs`<br>`POST /v1/users/me/telemetry/metrics`<br>`POST /v1/users/me/telemetry/traces` | `export.completed`<br>`export.failed`<br>`export.requested`<br>`telemetry_consent.updated` |
| `your_files` | Account: your files | `GET /v1/public/user-files/{file_id}`<br>`GET /v1/users/me/files`<br>`POST /v1/users/me/files`<br>`DELETE /v1/users/me/files/{file_id}`<br>`GET /v1/users/me/files/{file_id}`<br>`GET /v1/users/me/files/{file_id}/content` | `user_file.deleted`<br>`user_file.uploaded` |
| `workspaces` | Workspaces | `GET /v1/public/workspace-pictures/{picture_id}`<br>`GET /v1/workspaces`<br>`POST /v1/workspaces`<br>`DELETE /v1/workspaces/{workspace_id}`<br>`GET /v1/workspaces/{workspace_id}`<br>`PATCH /v1/workspaces/{workspace_id}`<br>`GET /v1/workspaces/{workspace_id}/audit-entries`<br>`POST /v1/workspaces/{workspace_id}/leave`<br>`DELETE /v1/workspaces/{workspace_id}/picture`<br>`PUT /v1/workspaces/{workspace_id}/picture`<br>`POST /v1/workspaces/{workspace_id}/transfer` | `membership.created`<br>`workspace.transferred`<br>`workspace.updated` |
| `members` | Members | `GET /v1/workspaces/{workspace_id}/members`<br>`DELETE /v1/workspaces/{workspace_id}/members/{user_id}`<br>`GET /v1/workspaces/{workspace_id}/members/{user_id}`<br>`PATCH /v1/workspaces/{workspace_id}/members/{user_id}` | `member.joined`<br>`member.left`<br>`member.removed`<br>`member.role_changed`<br>`member.updated` |
| `invitations` | Invitations | `GET /v1/users/me/invitations`<br>`POST /v1/users/me/invitations/{invitation_id}/accept`<br>`POST /v1/users/me/invitations/{invitation_id}/decline`<br>`GET /v1/workspaces/{workspace_id}/invitations`<br>`POST /v1/workspaces/{workspace_id}/invitations`<br>`DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}`<br>`GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}`<br>`PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}`<br>`POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend` | `invitation.cancelled`<br>`invitation.created`<br>`invitation.declined`<br>`invitation.received`<br>`invitation.revised`<br>`invitation.turned_down`<br>`invitation.updated`<br>`invitation.withdrawn` |
| `workspace_files` | Workspace files | `GET /v1/public/workspace-files/{file_id}`<br>`GET /v1/workspaces/{workspace_id}/files`<br>`POST /v1/workspaces/{workspace_id}/files`<br>`DELETE /v1/workspaces/{workspace_id}/files/{file_id}`<br>`GET /v1/workspaces/{workspace_id}/files/{file_id}`<br>`GET /v1/workspaces/{workspace_id}/files/{file_id}/content` | `file.deleted`<br>`file.uploaded` |
| `superadmin` | Superadmin | `GET /v1/superadmin/workspaces`<br>`POST /v1/superadmin/workspaces`<br>`DELETE /v1/superadmin/workspaces/{workspace_id}`<br>`POST /v1/superadmin/workspaces/{workspace_id}/transfer`<br>`GET /v1/users/me/superadmin` | `superadmin.added`<br>`superadmin.removed` |

Three areas hold no operation and no frame of the contract:

| Area | Holds |
|---|---|
| `shell` | What the app does on the device that belongs to no screen, such as its window, its one instance and its updates: the lines of [On the device](#on-the-device) that no other area's spec states |
| `navigation` | The window's frame around every screen: the sidebar, what opens from it, and how the screens connect |
| `components` | The components that the screens are built from (ADR-0003) |

## The systems

The client is built for three systems, as one kind of installer for each (ADR-0008):

| System | Built for | Installer |
|---|---|---|
| Windows | x86-64 | A setup program, `-setup.exe` |
| macOS | Apple's chips, and Intel's | A disk image, `.dmg` |
| Linux | x86-64 | An `.AppImage` |

The Windows and the macOS installer carry a certificate's signature only when a product has supplied a certificate for that system, and the template's own carry none. Where the macOS installer has none, the release job signs it ad hoc, with a signature that names nobody (ADR-0008). The signature that the updater checks is another thing, and is on every release (ADR-0004).

## On the device

What the app does on the device around its screens: where it keeps a session's secrets, who makes its requests and how, what it reads of the device and sends about it, and how it is installed and updated. [The architecture](architecture.md#on-the-device) says where each line lives in the code, and which area's spec states it as behaviors when it is built. The change that brings the last of those behaviors takes the line out of this table, since the spec is its home from then on (DOC-07).

| Duty | What the app does |
|---|---|
| Secrets | Keeps the session's tokens, and each device token that the API returns to a registration or a sign-in, in the system's own store of secrets, and nowhere else on the device. The window never holds a session's token |
| A session across starts | At its start, takes up the session that the store holds, and tells the person when the API can't be reached, as the board `Screen-02-Start-up.dc.html` draws |
| Fresh tokens | Refreshes the session's tokens before they expire, also after the device has slept |
| Leaving a session | Removes the session's tokens from the store when the session ends, by the person or by the API. The device tokens stay |
| Requests to the API | The shell makes every request to the API, those for the pictures that a screen shows among them, and the window makes none. The app is built for one API's address, over HTTPS alone, but for a loopback address in a development build, and a build with no address fails as a build |
| A request that fails on its way | Tries it again, a bounded number of times and within a bounded time, where the contract makes that safe, with an `Idempotency-Key` of that action's own where the contract documents the header, and waits as long as an answer's `Retry-After` asks, where that is within the bound |
| The stream | Holds one stream of server-sent events (SSE) open while a session lasts, takes it up again from the last frame's ID when it breaks, and passes each frame to the window |
| A provider's sign-in | Opens the provider's page in the system's browser, and takes the answer on a loopback address that it listens on for that sign-in alone, where it answers no request but that sign-in's. Adding a provider to an account, and proving who the person is through one, go the same way |
| The device's name and ID | Sends the device's name, as the system gives it, and an ID that the app makes for its installation and keeps, with a registration and with a sign-in, as the contract's `device_name` and `device_id`. With a sign-in it also sends, as the contract's `device_token`, a device token that it kept. It reads no ID of the machine's own |
| Telemetry | Sends its logs, metrics and traces to the API's telemetry operations, only while the deployment offers that and the person has agreed |
| Logs | Writes a log to the standard output, and to a file on the device that never grows past a fixed size: what is oldest in it goes first, and the size is one setting of the build (ADR-0019). No screen shows the file or opens it. A panic of the shell, and an error that nothing in the window caught, each stand in the log |
| One instance | Runs once: a second start brings the running window to the front |
| The window | One window, with the system's title bar, at the sizes that the board `Desk-01-Window.dc.html` gives |
| The window's limits | The window loads no code but the app's own, and reaches the shell only through the commands that it is granted one by one |
| What the person chose on this device | Keeps the theme, whether the sidebar is folded, and the workspace that was open last, on the device alone |
| Files | Lets the person pick a file or a picture to upload in the system's file picker, and saves a download where the person chooses in the system's save panel, taking a download that broke up again where it stopped |
| The clipboard | Copies a value where a screen offers it |
| Pages elsewhere | Opens a provider's page, and the deployment's terms of service, in the system's browser |
| Updates | Asks the repository's releases for a newer version, downloads it, checks its signature, and installs it when the person restarts, as the board `Desk-04-Update.dc.html` draws (ADR-0004, ADR-0009) |
| Installers | Is built as one installer for each of [the systems](#the-systems) |

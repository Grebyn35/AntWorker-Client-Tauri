# Startup

## Purpose

Start-up and live updates ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the start of the window, which reads the deployment's capabilities and then the session that the shell takes up from the store of secrets, and shows the start-up screen until it has read both; the capabilities and the session that the window holds from then on; and the answers of the area's part of the shell to the two general refusals of the session's tokens, `request.access_token_expired` and `request.unauthenticated` (UI-06, ADR-0034): the refresh of the session's tokens, and the session's end.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/capabilities` | STARTUP-001 to STARTUP-004 |
| `GET /v1/users/me/sessions/current` | STARTUP-008 |
| `POST /v1/sessions/refresh` | STARTUP-005, STARTUP-006 |

## Boards

| Board | Behaviors |
|---|---|
| `Screen-02-Start-up.dc.html` | STARTUP-001: Starting, the spinner in the middle of the window, while the window reads the capabilities and the session. STARTUP-002 and STARTUP-003: No answer, the panel `Can't reach the server` and its button, where either read fails |
| `Flow-02-Sign-in.dc.html` | STARTUP-005 and STARTUP-006: "An expired token is swapped for a new one first, silently". STARTUP-007 and STARTUP-009: a request answered 401 ends the session. The line with which Sign in then opens is `sign_in`'s |

## Behaviors

### The start

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| STARTUP-001 | When the window's code starts, it reads the capabilities, `GET /v1/capabilities`, and once that read succeeds, asks the shell for the session (STARTUP-008). It shows the start-up screen until the reads end, which holds a spinner in the middle of the window, which a screen reader hears as a status named `Starting`, and no heading and no button. Nothing that the reads would let the window draw shows | ADR-0010, UI-02, UI-03 | `startup_001_` |
| STARTUP-002 | Where the read of the capabilities, or the read of the session, ends with a failure, the screen shows, in the spinner's place, a panel with the heading `Can't reach the server`, the line `Check your connection, then try again.` and the button `Try again`. A failure of the read of the capabilities is a failure of any kind that ARCH-05 names, and a failure of the read of the session is the failure `unread` of STARTUP-008 | UI-05, ARCH-05 | `startup_002_` |
| STARTUP-003 | A press of `Try again` reads again what failed: the capabilities, and then the session, where the read of the capabilities failed, and the session alone where its read failed. The screen shows the spinner of STARTUP-001 until the reads end, and then what STARTUP-002 and STARTUP-004 say | UI-05 | `startup_003_` |
| STARTUP-004 | Once the reads of the capabilities and of the session succeed, the start-up screen goes, and what the window draws after it reads the capabilities and the session that the reads gave: no session, a session that ended, or the session that the API answered, with its user's ID and the steps that its account owes | ARCH-13, ADR-0010 | `startup_004_` |
| STARTUP-009 | When the shell says that the session ended (STARTUP-007), the session that the window holds is a session that ended, in place of the one that it held. Where the message comes while the window asks for the session, the session that the window holds once the answer comes is a session that ended, whatever the answer | ARCH-13, UI-06 | `startup_009_` |

### The session in the shell

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| STARTUP-005 | Where the sender asks for the answer to `request.access_token_expired` (SHELL-044), the area's part of the shell refreshes the session's tokens one refresh at a time: the answer waits while a refresh is under way, and then sends `POST /v1/sessions/refresh` through the sender only where the sender still keeps the access token that the refused try carried. Where the sender keeps another by then, the answer sends no refresh, and the sender sends the request again with the one that it keeps (SHELL-045). Where it keeps none by then, the answer sends no refresh, and the request ends with a failure of the kind `answered`, which holds the refusal's code | ARCH-08, ADR-0034 | `startup_005_` |
| STARTUP-006 | Where the refresh succeeds, the sender keeps the tokens that it gave (SHELL-027), and sends the request again (SHELL-045). Where the API refuses the refresh with `auth.session_expired` or `auth.invalid_refresh_token`, the session ends as STARTUP-007 says, and the request ends with a failure of the kind `answered`, which holds the code `request.access_token_expired`. Where the refresh ends with any other failure, such as no answer, or a refusal of another code once the sender's tries end, the sender keeps the session's tokens, and the request ends with the refresh's failure | ARCH-08, UI-06, ADR-0034 | `startup_006_` |
| STARTUP-007 | Where the sender asks for the answer to `request.unauthenticated` (SHELL-044, SHELL-045), and where the API refuses the refresh as STARTUP-006 says, the session ends, where the sender still keeps the tokens whose access token the refused request's try carried: the sender keeps no session's tokens from then on, and removes them from the system's store of secrets, and each key that it keeps (SHELL-038), the window gets the message `session_ended`, and the log gets the line `session.ended`, at `info`, with the code of the refusal that ended it as `code`. The request then ends with a failure of the kind `answered`, which holds its refusal's code. Where the sender keeps other tokens by then, as where a sign-in replaced them while the refresh was on its way, the session doesn't end, and the sender sends the request again with them where it hasn't sent it again yet (SHELL-044, SHELL-045) | UI-06, SEC-01, CODE-21, ADR-0034 | `startup_007_` |
| STARTUP-008 | When the window asks for the session, through `plugin:startup\|session`, the area's part of the shell answers `none` where the sender keeps no session's tokens once it has read the store of secrets (SHELL-030). Otherwise it reads `GET /v1/users/me/sessions/current` through the sender, and answers `signed_in` with the session that the API answered, `ended` where the read ended with a failure of the kind `answered`, as where STARTUP-007 ended the session, and fails with `unread` where the read ended with another failure | ARCH-05, ARCH-15, SEC-02 | `startup_008_` |

## Design

**The start** is `Start`, in `src/startup/start.tsx`, which the window's composition file draws first, in the window's locale. It holds the capabilities and the session in two contexts of React's, which `useCapabilities` and `useSession` read, in what it draws once it has read them: the window reads them at its start, until both reads succeed, and holds them in one place (ARCH-13). It reads the session after the capabilities, as `Screen-02-Start-up.dc.html` says ("It reads what the deployment offers, then looks for a saved session"). The requests of the reads are the sender's (ARCH-03), which tries one again as [the `shell` spec](shell.md#a-request-that-fails-on-its-way) says, so the start-up screen shows the panel of STARTUP-002 only once the sender's tries have ended. `Start` listens for the message `session_ended` from its first drawing, and the session that it holds after the message is one that ended, which `sign_in`'s Sign in reads for the line that says why (UI-06).

**A failure of every kind shows the one panel.** The board draws one state for a read that failed, `No answer`, which says that the capabilities could not be read, and UI-05 gives the start-up board the surface of what the app shows when it can't reach the API at its start. So a refusal, also one of `request.rate_limited` once the sender's tries end, shows the panel, and no line under the button, as UI-06 gives a button that sent a request elsewhere. The panel says nothing of the trace reference that a refusal gives, since the board draws none. No board draws a read of the session that fails, which is a gap in the design: the panel is built for it from the start-up board itself, whose heading and line say nothing of the capabilities (ADR-0007).

**The panel** is a screen before the app (UI-02): a column in the middle of the window, on the `canvas` color, and a panel 400 wide on the `surface` color, with the corners of `radius-window` and the shadow of `shadow-card`. Its heading is of the type `type-title`, and its line of `type-body` in the color `ink-2`, where the board draws the line at 13.5 pixels, for which the kit has no type. The window's composition file draws the screens above the plain line that says an update is ready ([the `shell` spec](shell.md#updates)), so that the line stands at the foot of the window.

**A read of the store of secrets that waits.** The sender reads the store of secrets before its first request (SHELL-030), which is the read of the capabilities. Where the system holds that read, as macOS holds a build's read of what another build wrote after an update until the person answers its dialog ([the `shell` spec](shell.md#design), A second build on macOS), the start-up screen shows its spinner for as long, since nothing can be drawn without the capabilities, and the session that the store holds is still to be taken up.

**The area in the shell.** The area's part of the shell, in `src-tauri/src/startup/`, is a Tauri plugin named `startup`, so its one command is `plugin:startup|session`. `src-tauri/build.rs` names it, which gives it a permission of its own, and `src-tauri/capabilities/main.json` grants the window it. Its answers to the general refusals are `StartupAnswers`, which the shell's composition file gives the sender as the app starts, through the trait `Answers` that `shell`'s index file declares, so that `shell` names no area (ADR-0034, ARCH-12, ARCH-16). It sends the refresh and the read of the session through the functions of `shell`'s index file that send a request through the sender (ARCH-03). A refresh is one at a time by an asynchronous lock, which an answer to an expired token holds from before it reads which access token the sender keeps until the refresh has ended, so that a second answer reads the tokens that the refresh gave. A refresh that a second refresh token sent again, after the first renewed it, is what the copy of the contract's `session.reuse_detected` says ends the session. The answers compare the tokens by `Stamp`, which the sender gives the tokens that it keeps at each change, so that no answer holds a token.

**The message that the session ended** carries nothing: Sign in's line says one thing for every way in which a session ends under the person, as `Flow-02-Sign-in.dc.html` lists them under "Signed out from elsewhere" ("Another device ended this session, the password changed, or the session ran out").

## Open design questions

- What the start-up screen shows on macOS on Apple's chips while the system holds the read of the store of secrets after an update: the run of [the `shell` spec](shell.md#design)'s A second build on macOS showed the system's dialog on Intel's chips alone, so on Apple's chips the spinner may show with nothing on the screen that the person can answer. A run with a person at a Mac on Apple's chips, of an update from a build to another whose signature is ad hoc, settles it.

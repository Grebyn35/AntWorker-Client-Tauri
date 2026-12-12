# Startup

## Purpose

Start-up and live updates ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the start of the window, which reads the deployment's capabilities and shows the start-up screen until it has read them, and the capabilities that the window holds from then on.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/capabilities` | STARTUP-001 to STARTUP-004 |

## Boards

| Board | Behaviors |
|---|---|
| `Screen-02-Start-up.dc.html` | STARTUP-001: Starting, the spinner in the middle of the window. STARTUP-002 and STARTUP-003: No answer, the panel `Can't reach the server` and its button |

## Behaviors

### The start

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| STARTUP-001 | When the window's code starts, it reads the capabilities, `GET /v1/capabilities`, and shows the start-up screen until the read ends, which holds a spinner in the middle of the window, which a screen reader hears as a status named `Starting`, and no heading and no button. Nothing that the read would let the window draw shows | ADR-0010, UI-02, UI-03 | `startup_001_` |
| STARTUP-002 | Where the read of the capabilities ends with a failure, the screen shows, in the spinner's place, a panel with the heading `Can't reach the server`, the line `Check your connection, then try again.` and the button `Try again`. A failure is a refusal of any status that the copy of the contract documents for the operation, no answer, and an answer that the copy doesn't document (ARCH-05) | UI-05, ARCH-05 | `startup_002_` |
| STARTUP-003 | A press of `Try again` reads the capabilities again, and the screen shows the spinner of STARTUP-001 until the read ends, and then what STARTUP-002 and STARTUP-004 say | UI-05 | `startup_003_` |
| STARTUP-004 | Once a read of the capabilities succeeds, the start-up screen goes, and what the window draws after it reads the capabilities that the read gave | ARCH-13, ADR-0010 | `startup_004_` |

## Design

**The start** is `Start`, in `src/startup/start.tsx`, which the window's composition file draws first, in the window's locale. It holds the capabilities in a context of React's, which `useCapabilities` reads, in what it draws once it has read them: the window reads them at its start, until a read succeeds, and holds them in one place (ARCH-13). The requests of the read are the sender's (ARCH-03), which tries one again as [the `shell` spec](shell.md#a-request-that-fails-on-its-way) says, so the start-up screen shows the panel of STARTUP-002 only once the sender's tries have ended.

**A failure of every kind shows the one panel.** The board draws one state for a read that failed, `No answer`, which says that the capabilities could not be read, and UI-05 gives the start-up board the surface of what the app shows when it can't reach the API at its start. So a refusal, also one of `request.rate_limited` once the sender's tries end, shows the panel, and no line under the button, as UI-06 gives a button that sent a request elsewhere. The panel says nothing of the trace reference that a refusal gives, since the board draws none.

**The panel** is a screen before the app (UI-02): a column in the middle of the window, on the `canvas` color, and a panel 400 wide on the `surface` color, with the corners of `radius-window` and the shadow of `shadow-card`. Its heading is of the type `type-title`, and its line of `type-body` in the color `ink-2`, where the board draws the line at 13.5 pixels, for which the kit has no type. The window's composition file draws the screens above the plain line that says an update is ready ([the `shell` spec](shell.md#updates)), so that the line stands at the foot of the window.

## Open design questions

None.

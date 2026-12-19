# Workspaces

## Purpose

Workspaces ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the workspace that opens as the window's frame is drawn, which is the first of the person's workspaces, the workspace's control at the top of the frame's sidebar, which shows it, and No workspace, which the frame's column shows where the person is in none.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/workspaces` | WORKSPACES-001 |

## Boards

| Board | Behaviors |
|---|---|
| `Flow-02-Sign-in.dc.html` | WORKSPACES-001: "The app", which opens "the first in the list, else No workspace", with `GET /v1/workspaces`. Its "workspace last open on this device" is not built yet |
| `Nav-03-Sidebar.dc.html` | WORKSPACES-002: the workspace's control at the top of the sidebar, and "No workspace", where "The workspace list is empty", with the control's placeholder. The switcher that the control opens is not built yet |
| `App-11-No-workspace.dc.html` | WORKSPACES-003: `You're not in a workspace`, in the column of the window's frame. Create workspace and the invitations, which it draws, are not built yet, so the page is App-12's state Neither |
| `App-12-No-workspace-states.dc.html` | WORKSPACES-003: Neither, "A fork without both parts", `You're not in a workspace` with `Ask the person who runs this to add you to a workspace.` |
| `Nav-05-Screens.dc.html` | WORKSPACES-003: No workspace, "Shown in place of these pages when the user belongs to no workspace" |
| `Inv-07-Workspaces.dc.html` | WORKSPACES-001: `GET /v1/workspaces`, on the "Sidebar, No workspace" |

## Behaviors

### The workspace that opens

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACES-001 | As the window's frame is drawn, which waits for this read (STARTUP-032), the area reads the person's workspaces, `GET /v1/workspaces` with `limit` 1, and opens the first workspace of the answer of 200, the one that the person joined last, or, where the answer holds none, holds that the person is in no workspace. It holds the read's failure, of any kind that ARCH-05 names, where the read ends with one, and sends it again where `Try again` asks (STARTUP-032) | ARCH-05, ARCH-13 | `workspaces_001_` |

### The window's frame

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACES-002 | The workspace's control that the window's composition file gives the window's frame (NAVIGATION-003) is the components' control of a workspace, which shows the open workspace's name, and is named by it. Where the person is in no workspace, it is the control's placeholder, `No workspace`, named so | UI-02, UI-03 | `workspaces_002_` |
| WORKSPACES-003 | Where the person is in no workspace, the column of the window's frame shows No workspace (NAVIGATION-004): the heading `You're not in a workspace` and the line `Ask the person who runs this to add you to a workspace.`. Where a workspace is open, it doesn't show | UI-02, UI-03 | `workspaces_003_` |

## Design

**What the area holds** is in `src/workspaces/open.tsx`: `HeldWorkspace`, which the window's composition file draws around the window's frame, reads the workspace that opens as it is drawn, and holds it, or that the person is in none, or the read's failure, for what it draws, while it is drawn (ARCH-13). It is drawn while the window shows the frame, so a sign-out, a session that ends, and a step that the account comes to owe drop what it holds, and the next frame reads it again. The read asks for one workspace, since the frame shows the first alone.

**No workspace** is `App-12-No-workspace-states.dc.html`'s state Neither, since the client offers neither Create workspace nor the invitations yet: "It offers exactly the ways on that the fork has". The page is layout (UI-02): the tile of the icon `Building`, the heading and the line, in a column of 440 pixels in the middle of the window's frame's column, as `App-11-No-workspace.dc.html` draws it. The window's composition file gives it to the frame as the page that the column shows while the sidebar holds no page (NAVIGATION-004), with the workspace's control as its placeholder (WORKSPACES-002), and no name for the Account sidebar's way back, so the account menu offers no `Account` (NAVIGATION-006).

**The workspace's control** is the components' `Sidebar.Workspace`: the tile of the name's first letter in capitals, the name and the chevron, and for no workspace the dashed tile and the muted name. Its press opens nothing yet.

## Open design questions

None.

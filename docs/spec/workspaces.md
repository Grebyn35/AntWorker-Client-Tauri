# Workspaces

## Purpose

Workspaces ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the workspace that opens as the window's frame is drawn, which is the first of the person's workspaces, the workspace's control at the top of the frame's sidebar, which shows it, the switcher that the control opens, whose list of the person's workspaces opens another, a page at a time, with a search, and No workspace, which the frame's column shows where the person is in none.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/workspaces` | WORKSPACES-001, WORKSPACES-004, WORKSPACES-006 to WORKSPACES-010 |

## Boards

| Board | Behaviors |
|---|---|
| `Flow-02-Sign-in.dc.html` | WORKSPACES-001: "The app", which opens "the first in the list, else No workspace", with `GET /v1/workspaces`. Its "workspace last open on this device" is not built yet |
| `Nav-03-Sidebar.dc.html` | WORKSPACES-002: the workspace's control at the top of the sidebar, named `Acme, switch workspace`, where "The workspace's mark still opens the switcher" on the rail, and "No workspace", where "The workspace list is empty", with the control's placeholder |
| `Nav-04-Menus.dc.html` | WORKSPACES-004: the "Workspace switcher", at the "Top of the sidebar", which "Lists the user's workspaces, the current one ticked, a page at a time": the search field `Search workspaces`, the label `Workspaces`, and each row's tile and name. WORKSPACES-007: `Load more`. Its Create workspace is not built yet |
| `Desk-03-Built-from.dc.html` | WORKSPACES-004: "The workspace switcher", a "Popover from the sidebar's workspace control, holding SearchField and a ListBox", with "The search, the tick on the current one, Load more" |
| `Motion-03-Workspace-live.dc.html` | WORKSPACES-004: the switcher's dialog, named `Switch workspace`, whose search field is empty each time it opens. WORKSPACES-005: a press of a row, which opens its workspace and closes the switcher |
| `Flow-03-Workspace.dc.html` | WORKSPACES-004: the "Workspace switcher", "Every workspace the person belongs to, with search". WORKSPACES-005: "The chosen workspace opens", on its first page (NAVIGATION-018) |
| `Desk-02-Keyboard.dc.html` | WORKSPACES-002: the tooltip of the control on the rail, among "The rail's icons". WORKSPACES-004: "A menu or popover", whose focus starts on "Its search field", and Esc, which "Closes the topmost one". WORKSPACES-005: "Focus comes back", to the workspace's control. WORKSPACES-010: "Focus starts where the person acts next", on the search field once `Clear search` emptied it |
| `App-02-Members-states.dc.html` | A general board, through UI-08: WORKSPACES-006: "Loading" and "Could not load". WORKSPACES-007: "More to load" and "Loading more". WORKSPACES-008: "Couldn't load more". WORKSPACES-009: "Searching". WORKSPACES-010: "Nothing matches the search" |
| `App-12-No-workspace-states.dc.html` | WORKSPACES-003: Neither, "A fork without both parts", `You're not in a workspace` with `Ask the person who runs this to add you to a workspace.` WORKSPACES-010: `You're not in a workspace`, which the switcher's list says where the person is in none |
| `App-11-No-workspace.dc.html` | WORKSPACES-003: `You're not in a workspace`, in the column of the window's frame. Create workspace and the invitations, which it draws, are not built yet, so the page is App-12's state Neither |
| `Nav-05-Screens.dc.html` | WORKSPACES-003: No workspace, "Shown in place of these pages when the user belongs to no workspace" |
| `Inv-07-Workspaces.dc.html` | WORKSPACES-001: `GET /v1/workspaces`, on the "Sidebar, No workspace". WORKSPACES-004 and WORKSPACES-009: the "Workspace switcher, with search" |

## Behaviors

### The workspace that opens

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACES-001 | As the window's frame is drawn, which waits for this read (STARTUP-032), the area reads the person's workspaces, `GET /v1/workspaces` with `limit` 1, and opens the first workspace of the answer of 200, the one that the person joined last, or, where the answer holds none, holds that the person is in no workspace. It holds the read's failure, of any kind that ARCH-05 names, where the read ends with one, and sends it again where `Try again` asks (STARTUP-032) | ARCH-05, ARCH-13 | `workspaces_001_` |

### The window's frame

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACES-002 | The workspace's control that the window's composition file gives the window's frame (NAVIGATION-003) is the components' control of a workspace, which shows the open workspace's name, and is named `<name>, switch workspace`. Where the person is in no workspace, it is the control's placeholder, which shows `No workspace`, and is named so. The control says that it opens a dialog, by `aria-haspopup` `dialog`, and whether that is open, by `aria-expanded`. On the rail, and not off it, it shows the workspace's name, or `No workspace`, in a tooltip when keyboard focus reaches it | UI-02, UI-03, UI-10, ADR-0053 | `workspaces_002_` |
| WORKSPACES-003 | Where the person is in no workspace, the column of the window's frame shows No workspace (NAVIGATION-004): the heading `You're not in a workspace` and the line `Ask the person who runs this to add you to a workspace.`. Where a workspace is open, it doesn't show | UI-02, UI-03 | `workspaces_003_` |

### The switcher

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACES-004 | A press of the workspace's control, by a pointer, by Enter or by Space, opens the switcher over the page, a dialog named `Switch workspace`, whose focus starts on its search field, named `Search workspaces`, which is empty. Under the field, and under the label `Workspaces`, it holds the list of the person's workspaces, named `Workspaces`, which it reads each time it opens: `GET /v1/workspaces` with `limit` 50. Each workspace of the answer of 200 is a row, in the answer's order, of the tile of its name's first letter in capitals and its name, and the open workspace's row is selected, with its tick. Esc in the search field closes the switcher, with focus back on the workspace's control, where the field is empty, and empties the field where it holds words | UI-02, UI-03, UI-10 | `workspaces_004_` |
| WORKSPACES-005 | A press of a row of the list, by a pointer, by Enter or by Space, closes the switcher, with focus back on the workspace's control. Where the row is of another workspace than the open one, that workspace opens: the workspace's control shows it, and the window's frame opens its first page (NAVIGATION-018). The press of the open workspace's row changes nothing else | UI-10, ARCH-13 | `workspaces_005_` |
| WORKSPACES-006 | While the read of the list's first page that the switcher sent as it opened, or that the note's `Try again` sent, is under way, the list's place shows three rows of still bars, each of a row's tile and name. Where a read of the first page ends with a failure, of any kind that ARCH-05 names, the list's place shows the note of SHELL-069, `Couldn't load your workspaces`, whose `Try again` reads the first page again, with the search that the field holds | UI-08, ARCH-05 | `workspaces_006_` |
| WORKSPACES-007 | Where the answer of the list's last page that the switcher read holds a `next_cursor`, `Load more` stands under the rows. Its press, by a pointer, by Enter or by Space, reads the next page, with that cursor and the search that the field held as the first page was read, and adds its rows under the rows that are there. While it reads, `Load more` shows the spinner and `Loading`, and takes no press, and the rows stay, and take a press. Where the answer holds no `next_cursor`, no `Load more` shows | UI-05, UI-08, UI-10 | `workspaces_007_` |
| WORKSPACES-008 | Where the read of the next page ends with a refusal of `request.rate_limited` that holds a `Retry-After`, `Load more` takes no press until the time that it names, and a line under it says when the person can try again, such as `Too many tries. You can try again in 12 minutes.`. Where it ends with another refusal, no answer or an answer that the copy of the contract doesn't document, `Couldn't load more.`, as an alert, and `Try again` stand in `Load more`'s place, and the rows stay. `Try again` reads the next page again, as `Load more` does. Where it ends as `answered`, `Load more` shows again, and the switcher says nothing of it | UI-05, UI-06, UI-08 | `workspaces_008_` |
| WORKSPACES-009 | A change of the search field's words reads the list's first page again, `GET /v1/workspaces` with `limit` 50 and `search` of the field's words, or with no `search` where the field is empty. While that read is under way, the switcher shows what it showed, with the spinner and `Searching` beside the label `Workspaces`, as a status, and once it ends, what it read. Where a read of the list's first page is sent after another, the answer of the other, and of each next page that follows it, is dropped | UI-08, UI-10 | `workspaces_009_` |
| WORKSPACES-010 | Where the answer of the list's first page holds no workspace, and the read was sent with a search, the list's place shows `No workspaces match “zoe”`, where `zoe` stands for the search's words, with the line `Check the spelling, or clear the search.` and the button `Clear search`, whose press empties the search field, with focus on it. Where the read was sent with no search, it shows `You're not in a workspace` | UI-02, UI-03, UI-08, UI-10 | `workspaces_010_` |

## Design

**What the area holds** is in `src/workspaces/open.tsx`: `HeldWorkspace`, which the window's composition file draws around the window's frame, reads the workspace that opens as it is drawn, and holds it, or that the person is in none, or the read's failure, for what it draws, while it is drawn (ARCH-13). It holds each workspace that the switcher opens in its place. It is drawn while the window shows the frame, so a sign-out, a session that ends, and a step that the account comes to owe drop what it holds, and the next frame reads it again. The read asks for one workspace, since the frame shows the first alone.

**The switcher** is in `src/workspaces/switcher.tsx`, with the reads of its list in `src/workspaces/list.ts`. It holds the pages of the list that it read while it is open, and drops them as it closes, so that each opening reads them anew, since the person's workspaces change by what happens elsewhere. Each read of the list holds the number of the read of the first page that it is or follows, and its answer is dropped where a later read of the first page was sent, which is how an older search's answer, and a next page of an older search, never show. The page of 50 is the contract's default for `limit`, which the switcher sends.

The switcher is a popover, a dialog, and not a menu, as the account menu is (ADR-0049): it holds the components' search field, the list, a list box of one choice, of React Aria, whose open workspace is its choice, and `Load more`, a button. Tab walks them, and ↓ and ↑ move through the rows (COMPONENTS-016). The control is HeroUI's trigger of the popover, with the sidebar's class of the workspace's control and its label, as the components' Design says, The sidebar's footer and a screen's own triggers. The window's frame gives the control whether the sidebar is folded, from which its tooltip shows on the rail alone. The control says that it opens a dialog, where the boards write `menu`, as the account's control does (NAVIGATION-006).

A press of a row is a change of the list's choice: React Aria's list box takes the press of the chosen row as no choice, which the switcher reads as the open workspace's row. The rows are 40 pixels high, with a tile of 24 pixels, as `Nav-04-Menus.dc.html` draws them, and `Load more` is the components' quiet small button, in the middle, as it draws it too. The bars, the note and the words of a search that finds none are those of `App-02-Members-states.dc.html`, in the list's place, in the components' skeleton, `FailureNote` and empty state. `Couldn't load more.` and `Try again` are the board's line, in `red`, and quiet small button.

**No workspace** is `App-12-No-workspace-states.dc.html`'s state Neither, since the client offers neither Create workspace nor the invitations yet: "It offers exactly the ways on that the fork has". The page is layout (UI-02): the tile of the icon `Building`, the heading and the line, in a column of 440 pixels in the middle of the window's frame's column, as `App-11-No-workspace.dc.html` draws it. The window's composition file gives it to the frame as the page that the column shows while the sidebar holds no page (NAVIGATION-004), with the workspace's control as its placeholder (WORKSPACES-002), and no workspace's name, so the Account sidebar's way back is `Back` (NAVIGATION-009). The placeholder opens the switcher too, as `Nav-03-Sidebar.dc.html` draws it with `aria-haspopup`, whose list shows the workspaces that the person joined since the frame was drawn, and otherwise `You're not in a workspace` (WORKSPACES-010).

**The workspace's control** is the components' `Sidebar.WorkspaceLabel`, in the trigger of the switcher: the tile of the name's first letter in capitals, the name and the chevron, and for no workspace the dashed tile and the muted name.

## Open design questions

None.

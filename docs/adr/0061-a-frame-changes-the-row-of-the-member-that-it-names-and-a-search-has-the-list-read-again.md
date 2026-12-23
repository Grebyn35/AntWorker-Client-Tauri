# ADR-0061: A frame changes the row of the member that it names, and a search has the list read again

## Context

`Flow-04-Members.dc.html` says of the list of members that "A row appears, changes or leaves as it happens. No reload and no banner", and `App-02-Members-states.dc.html` that "A row that arrives live shows only if it matches" the search and the role filter. The list comes a page at a time (ADR-0060), the latest joined first, and a person may have read several pages of it.

The frames of a workspace's members name a member by their ID. Of the five, `member.role_changed` alone carries more, the role, and `workspace.transferred` names the owner and the one before, who is an admin then. ARCH-13 has an area change what it holds by a frame that carries the fields, and read again what a frame names by its ID, once a read of it that is under way has ended.

What held before this decision: the switcher's list reads its first page again for each frame (WORKSPACES-019), since a rename may have any workspace match its search, and a read of the first page drops the pages that `Load more` added.

Three points were open: whether the members' list follows a frame by its row or by a read of its first page, what it does while a search holds, and what becomes of an answer that the API gave before a frame, and that came after it.

## Decision

- **A frame changes the row of the member that it names.** `member.left` and `member.removed` take the row out, and `member.role_changed` and `workspace.transferred` change its role, with no request. `member.joined`, and `member.updated` of a member whom a row shows, or while a page of the list is read, read the one member, by `GET /v1/workspaces/{workspace_id}/members/{user_id}`, and put them in their row, or in the place that the time when they joined gives them. So does a frame of a role that gives a member the role of the filter, where no row shows them or a page of the list is read (MEMBERS-012, MEMBERS-013). The pages that the person read stay.
- **While a search holds, a member who joined or changed has the list read its first page again with it,** as the switcher's does: the API alone says whom a search finds (UI-13). The role filter needs no such read, since a member's role is one of three that the frame or the read of the member gives.
- **The newest holds, by when a read was sent and a frame came, and not by when an answer comes.** The window gives each frame that says that a member left, or that gives a member a role, a number as it comes, and each read, of a page or of a member, one as it is sent. What such a frame said after a read was sent holds over its answer. What was said before it changes nothing of the answer, and neither does the answer of a read that was sent before it, since the answer is the newer.

The other designs:

- **The first page read again for each frame,** as the switcher does. It is less code, but a person who read four pages of members would lose three as anyone joined, and lose their place, which the flow's "No reload" speaks against.
- **The search read by the window,** over a member's name and address, as the contract describes it. The window would then hold a second reading of the API's search, which differs where the two fold the case of letters otherwise.
- **An answer that came after a frame dropped, and its page read again.** In a workspace whose members change often, a page might never show.

## Consequences

- The members' list holds each part of this in `src/members/live.ts`. `shell`'s list gives an area three things for it: a change of the rows that show, what a page's answer makes of them, and what the list shows and is asked for at a moment (SHELL-100).
- A list whose frames name things that a search or a filter can't be read of by the window, as the switcher's, reads its first page again.
- While a search holds, the pages that `Load more` added go as a member joins or changes.
- A member who joined, and whose read fails after the shell's tries, shows once the list is read again.

## Status

Proposed.

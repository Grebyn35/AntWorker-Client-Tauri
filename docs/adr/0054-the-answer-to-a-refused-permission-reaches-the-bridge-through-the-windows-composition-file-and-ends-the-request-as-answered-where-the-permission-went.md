# ADR-0054: The answer to a refused permission reaches the bridge through the window's composition file, and ends the request as answered where the permission went

## Context

UI-06 gives `workspaces` the answer to `request.permission_denied`: "The workspace is read again, with its permissions, and what they don't allow goes (UI-04)." `Flow-03-Workspace.dc.html` draws it as "The role changed meanwhile: the page reloads its permissions, and the button goes", and `Flow-04-Members.dc.html` as "Your own role changed: the permissions reload, and the menu goes". ADR-0041 settled how an answer of an area with no part of the shell reaches the code that sent the request: `shell`'s bridge declares `Answers`, the window's composition file gives it the area's answer, and the bridge's `send` asks for it.

The copy of the contract documents the refusal for 27 operations. 23 have the `x-access` `workspace`, each with an `x-permission` and the workspace's ID in its path. 4 have the `x-access` `superadmin`, which UI-06 gives `superadmin`, an area of the seventh step.

Three things are left open:

- **How the request ends.** `Flow-05-Invitations.dc.html` draws a refusal of `request.permission_denied` where the permission is still held: "The role offered is not below your own any more: the role list reloads." A read of the workspace again may also fail, or answer the permissions that the person held.
- **Which workspace is read.** A request names a workspace in its path, and the area holds the open one.
- **The answer's own read.** `GET /v1/workspaces/{workspace_id}`, which reads the workspace again, documents `request.permission_denied` too. Asked for the answer, its refusal would wait for a read of the workspace, which waits for the read under way, which is that refusal's own (WORKSPACES-013).

## Decision

- **The bridge asks `workspaces`' answer, which the composition file gives it as it gives `sign_in`'s,** where a request of an operation that names an `x-permission`, as each one whose `x-access` is `workspace` does, is refused with `request.permission_denied`, which the copy documents for the operation with the refusal's status. It gives the answer the workspace that the request's path names and the operation's `x-permission`, and the request waits for it.
- **The answer reads the workspace again where it is the open one, and says whether the permission went.** Where the read of it that the ask waits for answers permissions that don't hold the operation's, the request ends as `answered`, which holds `request.permission_denied` (ARCH-05), once the area drew them, where the workspace is still the open one as the read ends. The control that sent it is gone when its code learns that the request ended, with the permissions that the area drew, or with the workspace's page, where the switcher opened another meanwhile, and nothing is said. Where that read is refused with `request.not_found`, the workspace went, and the request ends as `answered` too, as WORKSPACES-018 says when (ADR-0055). In the other cases, which WORKSPACES-014 names, among them where the permission is still held, and where the area stopped being drawn before the read ended (WORKSPACES-023), the refusal comes back to the code that sent it, as it is, and UI-06 shows it as a failure with nothing to fix, or the area that sent it says more of it for its operation, as `Flow-05-Invitations.dc.html` draws.
- **`workspaces` reads the open workspace again through the bridge's `sendAsIs`,** which sends a request as `send` does and asks for no area's answer, so that a refusal of `request.permission_denied` of that read is the read's failure, for which the area reads nothing more.
- **A refusal of an operation whose `x-access` is `superadmin`,** which names no `x-permission`, asks for no answer, and comes back as SHELL-022 says, until the step that builds `superadmin` builds its answer.

This changes one point of ADR-0041: the window sends each operation that it names through `send`, but for `workspaces`' reads of the open workspace again, which it sends through `sendAsIs`. The rest of ADR-0041 stands.

The other designs:

- **The request always ends as `answered`,** once the workspace was read again. Where the permission is still held, or the read failed, the control stays, and its press would have done nothing that the person sees, and the invitations' dialog couldn't read its refusal.
- **The answer joins the read under way,** as a frame does, with no second way to send. The answer's own read would wait for itself: its refusal waits for the answer, which waits for the read's end.
- **The answer tells its own read apart from the request that it is given.** The bridge would give each answer the request, and the area would compare it with the one that it sent, for one operation.
- **The answer ends the request at once, and reads the workspace afterwards.** The code that sent it would learn of the end before the control goes, and couldn't tell a permission that went from one that is still held.

## Consequences

- `shell`'s bridge has `sendAsIs`, and each member of `Answers` is given where an area answers that refusal: where the composition file gave none, the refusal ends the request as SHELL-022 says, as ADR-0041 has it for a window test that gives no answer.
- The `shell` spec states when the bridge asks for the answer and how the request ends (SHELL-082), and `sendAsIs` (SHELL-083). The `workspaces` spec states the read again and the answer (WORKSPACES-014). UI-06's row of `request.permission_denied` cites both, and its second table names the refusal that comes back.

## Status

Proposed.

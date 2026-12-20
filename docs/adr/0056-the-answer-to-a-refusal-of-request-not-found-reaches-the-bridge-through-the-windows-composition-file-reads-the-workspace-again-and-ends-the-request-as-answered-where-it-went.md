# ADR-0056: The answer to a refusal of request.not_found reaches the bridge through the window's composition file, reads the workspace again, and ends the request as answered where it went

## Context

UI-06 gave `workspaces` the answer to `request.not_found`: "The person's workspaces are read again. Where the open one is gone, the next one opens, with a toast that stays". `Flow-03-Workspace.dc.html` draws it as `404 request.not_found`, "The workspace is gone: the next one opens, with a toast". The copy of the contract documents the refusal for 23 operations, each of which names a workspace in its path, and answers it for a workspace of which the caller isn't a member. It names no other thing by it: a file, a member and an invitation that aren't found have codes of their own, `files.not_found`, `workspaces.member_not_found` and `invitations.not_found`, and a superadmin's operations answer a workspace that doesn't exist with `workspaces.not_found`.

ADR-0041 settled that an area's answer to a general refusal reaches the bridge as a member of `Answers`, which the window's composition file gives it, and this decision changes that point by a third member. ADR-0054 settled how `workspaces`' answer to `request.permission_denied` reaches the code that sent a request: `shell`'s bridge asks the answer that the window's composition file gave it, and the area reads the workspace again through `sendAsIs`. ADR-0055 settled what the area does once a read of the open workspace by its ID is refused with `request.not_found`: it reads the person's workspaces, and opens the next, with one message.

Two points are open:

- **Whether the refusal alone says that the workspace went,** or the area reads it again first.
- **How the request ends.**

## Decision

- **The bridge asks `workspaces`' answer, which the composition file gives it as it gives the answer to a refused permission,** where a request of an operation whose path names a workspace is refused with `request.not_found`, which the copy documents for the operation with the refusal's status. It gives the answer the workspace that the request's path names, and the request waits for it.
- **The answer reads the workspace again where it is the open one,** by its ID, once the read under way has ended where one is, as WORKSPACES-014 does. Where that read is refused with `request.not_found`, the workspace went, the area does what ADR-0055 says, and the answer says that the workspace went, so that the request ends as `answered`, which holds `request.not_found` (ARCH-05), as WORKSPACES-018 says when: where the workspace is still the open one, once the read of the person's workspaces after it has ended and the window shows what opened, and where another opened meanwhile, as the read of the workspace ends. The message says what happened, and the control that sent the request went with the workspace. In the other cases, which WORKSPACES-020 names, among them where the read answers the workspace, and where the area stops being drawn while the read that the answer waits for is under way (WORKSPACES-023), the refusal comes back to the code that sent it, as it is, and UI-06 shows it as a failure with nothing to fix.
- **A request refused so while the area reads the person's workspaces after the same workspace went** waits for that read, as an ask about a refused permission does (WORKSPACES-018).
- **`sendAsIs` asks for this answer neither,** so the area's own read of the workspace by its ID, which documents the refusal, is its failure (ADR-0055).

This changes one point of ADR-0041, as ADR-0054 did: `Answers` has a third member. The rest of ADR-0041 and ADR-0054 stands.

The other designs:

- **The refusal alone says that the workspace went,** and the area reads the person's workspaces at once. A refusal that came for a request sent before the person joined the workspace again, as by accepting a new invitation, would end the request as `answered`, after a read of the person's workspaces that opens the same workspace again with nothing said, so that the person would never learn why the request failed. The read by its ID costs one request where the workspace went, and tells the area what the message may say.
- **The request always ends as `answered`.** Where the workspace is still the person's, nothing says why the request failed: the refusal coming back has the screen show a failure with nothing to fix, with its trace reference.
- **The answer is `workspaces`' own, in the code that sent each request,** with no member of `Answers`. Each area that sends a request of a workspace would call `workspaces`, which ADR-0041 settled against for an answer that UI-06 gives one area.

## Consequences

- The `shell` spec states when the bridge asks for the answer and how the request ends (SHELL-085), and SHELL-083 names it among the answers that `sendAsIs` doesn't ask for. The `workspaces` spec states the answer (WORKSPACES-020). UI-06's row of `request.not_found` cites both, and its second table names the refusal that comes back.
- Of the slice, no screen sends a request of a workspace yet but `workspaces`' own reads, which ask for no answer: `members`' part is the first that meets it.

## Status

Proposed.

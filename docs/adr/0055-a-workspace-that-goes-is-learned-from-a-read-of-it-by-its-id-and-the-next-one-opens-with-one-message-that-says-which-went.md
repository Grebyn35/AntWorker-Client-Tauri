# ADR-0055: A workspace that goes is learned from a read of it by its ID, and the next one opens, with one message that says which went

## Context

A workspace can end under a person while it is open: a member removes them, or its owner deletes it. `Flow-03-Workspace.dc.html` draws it as "It ends under you": "The stream closes with access_changed", then "Workspaces reload: The list no longer holds the workspace" (`GET /v1/workspaces`), then "Another workspace: The next one opens, with a toast naming the workspace that went. It stays until closed. No workspace if none is left." `Dlg-12-Failures-and-answers.dc.html` draws the toast ("News that waits"), and `App-12-No-workspace-states.dc.html` the sentence above No workspace's title ("Just removed from the last workspace"). `Dlg-12-Failures-and-answers.dc.html` draws two messages, one for a removal and one for a deletion, and `App-12-No-workspace-states.dc.html` the one of a removal.

The copy of the contract can't tell the two apart. `stream.closed` with the reason `access_changed` comes where "a membership of the caller started, ended or changed its role", and nothing says which: `member.removed` doesn't reach the member that it removed, and a request for a workspace of which the caller isn't a member is refused with `request.not_found`. The owner chose one message for both (#5, issuecomment-7614872622, 2026-12-11): "You no longer have access to Acme."

What the area held before this decision: it reads the open workspace again by its ID where a frame says that it changed (WORKSPACES-012), and keeps what it holds where that read fails. `GET /v1/workspaces` answers 100 workspaces at most, the ones that the person joined last first.

Four points are open:

- **How the area learns that the open workspace went.** `access_changed` doesn't say it, and it comes for the person's own role too, which `Flow-04-Members.dc.html` draws as "Permissions reload: The workspace is read again, with the new role's permissions" (`GET /v1/workspaces/{id}`).
- **What opens in its place.**
- **What is said, and where,** with the owner's one message.
- **What `access_changed` does while No workspace shows,** where it comes for a membership that started, with `membership.created`, which `Inv-07-Workspaces.dc.html` draws as "The workspace appears in the switcher".

## Decision

- **The area learns that the open workspace went from a read of it by its ID that is refused with `request.not_found`,** of the status 404 that the copy documents for it. Every read of the open workspace again is such a read: those of WORKSPACES-012, those that the answers to a refused permission and to `request.not_found` send (ADR-0054, ADR-0056), and the one that `access_changed` brings, which answers the person's new role where the workspace is still theirs.
- **Then the area reads the person's workspaces, `GET /v1/workspaces` with `limit` 100, while the window shows what it holds, and opens what WORKSPACES-001 opens of its answer:** the workspace that the device keeps, the one that went, where the answer holds it, as where the person is in it again, else the first, the one that they joined last, else No workspace. Where that read fails, the window shows the panel that it shows where a read of the window's frame fails (STARTUP-032), whose `Try again` reads the person's workspaces again: the workspace that went can't stay.
- **The owner's one message says which went,** once the read of the person's workspaces that follows has an answer, the one that `Try again` sends where the first failed: a toast that stays until it is closed, `You no longer have access to Acme`, with `Dlg-12-Failures-and-answers.dc.html`'s line `You're now in Side Project.`, where another workspace opens, and the sentence `You no longer have access to Acme.` above No workspace's title, while it shows, where none does. Where the workspace that opens is the one that went, nothing is said.
- **While No workspace shows, `access_changed`, `membership.created` and a replay cut short have the area read the person's workspaces too,** and open what WORKSPACES-001 opens of the answer, with nothing said. No workspace shows "when the user belongs to no workspace" (`Nav-05-Screens.dc.html`), and `Flow-02-Sign-in.dc.html` opens "The workspace last open on this device, else the first in the list, else No workspace". Where this read fails, the area keeps what it holds, as a read again does (WORKSPACES-012).
- **An answer to a refused permission whose read of the workspace is refused with `request.not_found` ends the request as `answered`** (ADR-0054), once the read of the person's workspaces after it has ended and the window shows what it held, where the workspace is still the open one as its read ends, and the area is still drawn as the read of the person's workspaces ends: the control that sent the request went with the workspace, and the toast or the sentence says why. An ask about the workspace that went, while that read is under way, waits for it the same way. WORKSPACES-018 says each case, among them the answer that comes as the read of the workspace ends where another workspace opened meanwhile, and WORKSPACES-023 the refusal that comes back where the area stops being drawn while either read is under way.
- **One read of the person's workspaces is under way at a time.** A frame that comes while one is under way is held until it ends, as WORKSPACES-013 holds those that come during the read of the workspace that opens, and acts on what the area holds then.

The other designs:

- **One read of the person's workspaces on `access_changed`, in place of the read of the open one by its ID.** An item of the list holds the role and the permissions as a read of the workspace gives them, so one read would serve the role that changed too. But an answer of 100 holds the open workspace only where it is among the 100 that the person joined last: a person in more would be told that they lost a workspace that they still have, and moved out of it.
- **A read of the open workspace by its ID on `access_changed` alone,** with a failure of every kind kept as WORKSPACES-012 keeps it. A workspace that went between a frame and its read would stay open, and so would one that went while the stream was closed, with its pages refused.
- **No workspace stays where a membership starts, and the switcher lists the workspace.** The page would tell a person who is in a workspace that they are in none, and to ask to be added.
- **The toast where none is left too.** Its line names the workspace that opens, and `App-12-No-workspace-states.dc.html` draws the sentence in its place, which stays while the page does.

## Consequences

- The `workspaces` spec states the read of the person's workspaces after a workspace went (WORKSPACES-015), the message (WORKSPACES-016), what `access_changed`, `membership.created` and a replay cut short read (WORKSPACES-017), and the answer to a refused permission where the workspace went (WORKSPACES-018), and WORKSPACES-012 keeps what it holds after every failure of its read but `request.not_found`. Its Design records the owner's one message.
- The `shell` spec states the toast of something that happened to the person (SHELL-084), which UI-05 gives that kind of answer.

## Status

Proposed.

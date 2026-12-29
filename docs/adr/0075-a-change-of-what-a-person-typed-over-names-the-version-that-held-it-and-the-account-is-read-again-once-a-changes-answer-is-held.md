# ADR-0075: A change of what a person typed over names the version that held it, and the account is read again once a change's answer is held

## Context

The copy of the contract documents the header `If-Match` on ten operations, each of which changes a thing that the window holds, such as the account's name or a workspace's. It says what the header is for: "so that a change made since it read the record fails rather than being overwritten". The answers of eight of the ten carry the thing's new `ETag`. Those of the two that remove a picture carry none, and neither does the answer that changes the account's email address, which gives the session.

What held before this decision:

- ARCH-13 had an operation send the `etag` that came with what the window holds, and had the area read a thing again where a frame says that it changed.
- `Acct-02-Profile-states.dc.html` says, of a name that another device changed meanwhile: "The API refuses to overwrite a newer name. The field shows the latest, and says why the save did not go through." `App-10-Settings-states.dc.html` says the same of a workspace's name.
- UI-06 has the thing be read again after a refusal of `request.precondition_failed`.
- No area had built a field in which a person changes what the window holds. `profile` is the first.

The two don't fit where the stream works. The frame of the other device's change comes within a second, and the area has read the newer name before the person presses `Save`. The request would then carry the `ETag` of the newer name, and the API would write over it, with nothing said. Open were which version such a request names, and what `profile` holds of the answer to a change of the account.

## Decision

- **A request that changes a value over which the person typed names the last version that held that value** (ARCH-13). The field keeps the value over which they began to type, and the area the `ETag` of the last answer that held it. Where a read gives the thing with the same value and a newer `ETag`, as after a new photo, that one takes the place of the older. Where it gives another value, the older one stays the value's, so the API refuses the request, and the field then shows the latest, as the boards say. The request of a field over which the person typed nothing names, in the same way, the last version that held the value that the field shows. A request that sends no field's value, such as the removal of a photo, names the version that the area holds as it is sent.
- **What the person typed stays in the field** until they save it or leave the page, also where the value changes elsewhere meanwhile, but where the API refuses it since the value is a newer one, which the field then shows in its place.
- **`profile` holds at once what the answer to a change of the account says, and then reads the account again.** The answer of a read that was under way as the change's came is dropped, since the API may have answered it before the change (PROFILE-005).
- **Where the refusal's read gives the same value as before, the person presses again.** The toast says that the change failed, and the next press names the new version.

The other designs:

- **The request names the version that the window holds,** as ARCH-13 had it. It writes over a newer name wherever the frame came first, which is nearly always.
- **The window compares the two names itself at `Save`,** and refuses without a request. The API would still refuse where the frame hasn't come, or the stream is down, so the field would have two ways to one end.
- **The field takes the newer name as the frame comes.** What the person is typing would vanish under their hands, for a change that they may never have collided with.
- **The window sends the refused request again by itself where the value is the same.** It happens only where another thing of the record changed and the area hasn't read it yet: within the second that a frame takes, until the read ends that follows a change of the window's own whose answer carries no `ETag`, and, until the next read, where a read again failed or the stream is down, or where the value itself changed elsewhere and back. A second request, with a bound on how often, would stand in the code for a case that a second press ends.
- **`profile` holds the answer alone, and leaves the rest to the frame.** Two of its four answers carry no `ETag` of the account, the stream may be down, and a read that began before the change would put the old value back.
- **`profile` only reads the account again.** The window would show the old value until then, and where that read fails, until the next one, beside a toast that says it changed.

## Consequences

- ARCH-13 states which version a request names, and the `profile` spec how the field of the name and the area follow it (PROFILE-005, PROFILE-014, PROFILE-016).
- Each change of the account costs one read more, beside the one that the frame of the change brings.
- `workspaces` is the next area with such a field, for a workspace's name, and follows ARCH-13. What it holds of a change's answer is for the working session that builds it to weigh, as is what `invitations` holds, and `members`, whose list a frame changes row by row (ADR-0061).

## Status

Proposed.

# ADR-0041: The proof of who the person is reaches the bridge through the window's composition file, and the request that it answers is sent again once

## Context

UI-06 gives `sign_in` the answer to `request.reauthentication_required`: the dialog that proves who the person is opens, and once it passes, the request is sent again by itself. `Flow-06-Account.dc.html` draws the same: "One shared dialog proves who you are. It opens only when the API asks, and the action that was waiting then continues by itself." ADR-0034 settled the answers of `startup`, which has a part of the shell, and left one that an area with no part of the shell gives to reach the code that sent the request through the window's composition file, with that area's spec saying how the request ends for that code. `sign_in` has no part of the shell, and ARCH-11 lets no area use it, and `shell` none but `components`.

Three things were left open:

- **Where the answer is asked for.** Fifteen operations of the copy of the contract document the refusal, and they belong to five areas.
- **How the window knows that the copy documents the refusal for an operation.** ARCH-07 has the code read a refusal of a code that the copy doesn't list for its operation as `request.internal_error`, and the window's table of the operations held who may send each, and none of its refusals.
- **How the request is sent again, and how it ends.** The person may give the proof up, and an API may refuse again a request that comes after a proof.

## Decision

- **The bridge asks for the answer, and the composition file gives it.** `shell`'s part of the window declares what it asks of the window's areas' answers, `Answers`, and the function by which the window's composition file gives the bridge `sign_in`'s as the window starts (ARCH-12), so that `shell` names no area. The bridge's `send`, through which the window sends each operation that it names (ARCH-05), asks for the answer where a request is refused with `request.reauthentication_required` and the copy documents that refusal for the request's operation with the refusal's status. The window's table of the operations holds, for that, each refusal that the copy documents for each operation, by its status and its code, which `just contract` makes as it makes the rest of the table (ARCH-04).
- **A proof that passed sends the request again, once.** The bridge sends it as a new request of `plugin:shell|send`, which the shell sends with its own tries and its own 30 seconds. The request ends for the code that sent it as the request sent again ends, and a second refusal of `request.reauthentication_required` comes back to that code as it is, which shows it as a failure with nothing to fix (UI-06), or, where the request was a page's read of its content, as UI-08 names it, as UI-08 says.
- **A proof that was given up ends the request as `answered`,** which holds `request.reauthentication_required` (ARCH-05): the person gave up the action. The code that sent it says nothing, but for a page's read of its content, as UI-08 names it, of which the page shows, in the place of what it couldn't read, a line and a button that sends the request again, as UI-08 gives it, and as SIGN_IN-044 says of Set up authenticator.

The other designs:

- **Each area asks for the answer itself,** through what the composition file gives it, as an area's pages reach `navigation`. Every area that sends such an operation would carry the same code, and one that left it out would show the refusal as a failure.
- **The shell's sender asks the window,** by a message, and waits for a command that says whether the proof passed. Two more crossings of the bridge, and a sender that waits on the window, for what the window alone does.
- **A request sent again at each refusal,** with no bound. An API that refuses a request after a fresh proof would open the dialog again after each one.

## Consequences

- The window's table of the operations, `src/contract/operations.ts`, holds each operation's refusals.
- The `shell` spec states when the bridge asks for the answer, the request that it sends again and how the request ends (SHELL-067), and the `sign_in` spec states the dialog and when the proof passes or is given up. UI-06's row of `request.reauthentication_required` cites both, and its second table names the refusal that the request sent again comes back with.
- Where no answer has been given to the bridge, as in a window test that draws no composition file, the refusal ends the request as SHELL-022 says.

## Status

Proposed.

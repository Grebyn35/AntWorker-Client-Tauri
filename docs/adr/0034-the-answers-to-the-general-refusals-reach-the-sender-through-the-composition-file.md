# ADR-0034: The answers to the general refusals reach the sender through the composition file, and a request that an area answered ends as answered

## Context

UI-06 gives `startup` the answers to two general refusals, before the code that sent the request learns of them: to `request.access_token_expired`, a refresh of the session's tokens, after which the request is sent again, once (ARCH-08), and to `request.unauthenticated`, the session's end, at which the shell removes its tokens and Sign in opens with a line that says why. The sender, which reads each answer, is `shell`'s (ARCH-03), and ARCH-11 lets `shell` use no area but `components`. The foundation's row of the answers to the general refusals has the composition file of each half join the areas that answer them to the code that sends requests (ARCH-12), and says no more of how.

Three things that building a session across starts meets are left open by the rules:

- **Several refusals at one time.** The copy of the contract records `session.reuse_detected` where "a session's refresh token that was already renewed was used again, which ended the session". Requests that the API refuses as expired at one time would each send a refresh with the same refresh token, and the second would end the session.
- **A token that changed while the request was on its way.** A request that carried an access token that a refresh has replaced since may be refused for that token, and its refusal says nothing of the tokens that the shell keeps by then.
- **What the code that sent the request gets.** ARCH-05 gives the window three kinds of failure (ADR-0013). Once an area has answered a refusal, the code that sent the request still waits for the request's end, and no kind says that it ended so. A refusal of `request.access_token_expired` passed on as it is would read the same where a refresh ended the session as where the request that was sent again was refused again, which UI-06 treats as `request.internal_error` is.

This decision changes one point of ADR-0013, the kinds of failure of ARCH-05, and leaves the rest of it standing.

## Decision

- **`shell` declares the answers that the sender asks for, and `startup`'s part of the shell gives them.** `shell`'s index file declares them as a trait, and the composition file of the shell gives the sender `startup`'s answers as the app starts (ARCH-12), so that `shell` names no area that answers a refusal.
- **The sender asks for an answer only for the session that the request carried.** It asks on a refusal whose code the copy documents for the operation, and only where the request carried the access token that the sender keeps when the refusal comes. Where the request carried another, or none while the sender keeps one, the sender sends the request again, once, with the one that it keeps, and asks for no answer. Where it carried none and the sender keeps none, the refusal comes back as it is.
- **`startup` refreshes the tokens one refresh at a time.** An answer to an expired token waits while a refresh is under way, and sends a refresh only where the sender still keeps the access token that the refused request carried.
- **The sender sends a request again once at most,** after a refresh or with the access token that it keeps by then. The request that it sends again is a request of its own, with its own tries and its own 30 seconds (SHELL-024, SHELL-036), and it ends for the window as it ends: the sender asks for no answer to its refusal of `request.access_token_expired`, which comes back as it is, and asks for the answer to its refusal of `request.unauthenticated` as for the first.
- **ARCH-05 gets a fourth kind of failure, `answered`,** which holds the refusal's code: the request ended with a general refusal that an area answered, and nothing more comes of it. A request that the API refuses as unauthenticated ends so, and so does one refused as expired whose refresh the API refused with `auth.session_expired` or `auth.invalid_refresh_token`, which ends the session as `request.unauthenticated` does. Where the refresh ends with any other failure, the session keeps its tokens, and the request ends with the refresh's failure.

The other designs:

- **The refusal passed on as it is,** with UI-06 saying what the code that sent the request shows of each code once it was answered. The code can't tell an expired token whose refresh ended the session from one that the API refused again after a refresh, which UI-06 answers differently.
- **A refresh for each refusal,** without the wait. A second refresh with a refresh token that the first renewed ends the session.

## Consequences

- The change that builds these answers writes the kind `answered` into ARCH-05, into the bridge's `SendFailure` and the shell's, and into the window tests' stand-in for the shell, and says in UI-06's first table, in the rows of `request.access_token_expired` and `request.unauthenticated`, how the request ends for the code that sent it. Until then ARCH-05's three kinds hold, as no code ends a request so.
- The `shell` spec states when the sender asks for an answer and when it sends a request again, and the `startup` spec states the refresh, the session's end, and what the window is told, each in that change.
- An answer of UI-06's first table that a later area builds, such as `sign_in`'s proof of who the person is, ends a request as `answered` where nothing more comes of it, and otherwise ends it as the request that is sent again ends.

## Status

Proposed.

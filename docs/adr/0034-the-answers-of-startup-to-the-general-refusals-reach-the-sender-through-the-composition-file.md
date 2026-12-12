# ADR-0034: The answers of `startup` to the general refusals reach the sender through the composition file, and a request that an area answered ends as answered

## Context

UI-06 gives `startup` the answers to five general refusals, before the code that sent the request learns of them. Two of them are of the session's tokens: to `request.access_token_expired`, a refresh of the session's tokens, after which the request is sent again, once (ARCH-08), and to `request.unauthenticated`, the session's end, at which the shell removes its tokens and Sign in opens with a line that says why. The other three, `request.email_unverified`, `request.second_factor_setup_required` and `request.feature_disabled`, are answered by the step that the account owes or by the words that a feature is off. The sender, which reads each answer, is `shell`'s (ARCH-03), and ARCH-11 lets `shell` use no area but `components`. The foundation's row of the answers to the general refusals has the composition file of each half join the areas that answer them to the code that sends requests (ARCH-12), and says no more of how. The answers that areas with no part of the shell give, such as `sign_in`'s proof of who the person is, reach the area whose request was refused through the window's composition file, as [the code, by area](../architecture.md#the-code-by-area) says, and this decision leaves them as they are.

Three things that building a session across starts meets are left open by the rules:

- **Several refusals at one time.** The copy of the contract records `session.reuse_detected` where "a session's refresh token that was already renewed was used again, which ended the session". Requests that the API refuses as expired at one time would each send a refresh with the same refresh token, and the second would end the session.
- **A token that changed while the request was on its way.** A try of a request that carried an access token that a refresh has replaced since may be refused for that token, and its refusal says nothing of the tokens that the shell keeps by then.
- **What the code that sent the request gets.** ARCH-05 gives the window three kinds of failure (ADR-0013). Once an area has answered a refusal, the code that sent the request still waits for the request's end, and no kind says that it ended so. A refusal of `request.access_token_expired` passed on as it is would read the same where a refresh ended the session as where the request that was sent again was refused again, which UI-06 treats as `request.internal_error` is.

This decision changes one point of ADR-0013, the kinds of failure of ARCH-05, and leaves the rest of it standing.

## Decision

- **`shell` declares the answers that the sender asks for, and `startup`'s part of the shell gives them.** `shell`'s index file declares them as a trait, whose answers are of types that `shell` declares, and the composition file of the shell gives the sender `startup`'s answers as the app starts (ARCH-12), so that `shell` names no area that answers a refusal. `startup` sends its refresh through the sender (ARCH-03), and the window's command takes no request of `POST /v1/sessions/refresh`, so that `startup` alone refreshes.
- **The sender asks for an answer on a refusal of one of the five codes that UI-06 gives `startup`, where the copy documents the code for the operation.** For `request.access_token_expired` and `request.unauthenticated`, it asks only where the try that the refusal answered carried the access token that the sender keeps when the refusal comes. Where that try carried another access token, or none for an operation that is not `public` while the sender keeps one, the sender sends the request again, once, with the one that it keeps, and asks for no answer. Where it carried none and the sender keeps none, the sender asks for no answer, and the refusal comes back as it is.
- **`startup` refreshes the tokens one refresh at a time.** An answer to an expired token waits while a refresh is under way, and sends a refresh only where the sender still keeps the access token that the refused try carried.
- **The sender sends a request again once at most,** after a refresh or with the access token that it keeps by then. The request that it sends again is a request of its own, with its own tries and its own 30 seconds (SHELL-024, SHELL-036), and with the first one's `Idempotency-Key` where the first carried one (SHELL-038). It ends for the window as it ends: the sender asks for no answer to its refusal of `request.access_token_expired`, which comes back as it is, and asks for the answer to its refusal of `request.unauthenticated` as for the first.
- **ARCH-05 gets a fourth kind of failure, `answered`,** which holds the refusal's code: the request ended with a general refusal that an area answered, and nothing more comes of it. A request whose refusal the sender asked an answer for ends so, but for one refused as expired: where its refresh succeeded, it ends as the request that is sent again ends; where the API refused the refresh with `auth.session_expired` or `auth.invalid_refresh_token`, which ends the session as `request.unauthenticated` does, it ends as `answered`; and where the refresh ended with any other failure, the session keeps its tokens, and the request ends with the refresh's failure, whose kind and code UI-06 answers as on any operation.

The other designs:

- **The refusal passed on as it is,** with UI-06 saying what the code that sent the request shows of each code once it was answered. The code can't tell an expired token whose refresh ended the session from one that the API refused again after a refresh, which UI-06 answers differently.
- **A refresh for each refusal,** without the wait. A second refresh with a refresh token that the first renewed ends the session.

## Consequences

- The change that builds these answers writes the kind `answered` into ARCH-05, into the glossary's Failure, into the bridge's `SendFailure` and the shell's, and into the window tests' stand-in for the shell, and says in UI-05 on which surface it shows, which is none, and in each of the five rows that UI-06's first table gives `startup` how the request ends for the code that sent it. Until then ARCH-05's three kinds hold, as no code ends a request so.
- That change writes into ARCH-15 that a failure which `startup` gives back through `shell`'s trait, such as the refresh's, is of the type that `shell` declares for the trait's answers.
- The `shell` spec states when the sender asks for an answer, when it sends a request again, and that the window's command refuses a request of the refresh, and the `startup` spec states the refresh, the session's end, and what the window is told, each in that change.
- An answer of UI-06's first table that an area with no part of the shell gives, such as `sign_in`'s proof of who the person is, reaches the code that sent the request through the window's composition file, and that area's spec says how the request ends for that code.

## Status

Proposed.

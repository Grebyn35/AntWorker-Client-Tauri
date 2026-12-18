# ADR-0040: The window holds the session that a confirmation answers, and reads the session again so that the stream opens

## Context

`POST /v1/users/me/email/verification/confirm` answers 200 with the `Session` whose account no longer owes the proof of its email address, and changes no token. Two parts hold what the account owes. The window holds the session (ARCH-13), which `startup`'s `useHoldSession` changes from an answer (STARTUP-024). `startup`'s part of the shell holds `Owing`, on which the stream's loop waits once the API refused the stream's open for a step that the account owes: a refusal of such a step sets it, a read of the session through `plugin:startup|session` sets it to what the session that it answers owes, and the loop opens the stream again once the tokens change or such a read answers a session that owes neither step (STARTUP-016). So a confirmation's answer that the window holds leaves the stream closed until the next refresh of the tokens.

A session that the window holds can also be one that the API has changed since: the proof of the address on another device, which `auth.email_already_verified` then says, and the end of the session by the person's own sign-out, whose 204 has the shell keep no tokens (SHELL-031) and tells the window nothing.

The designs were:

- **The window holds the answer, and reads the session again:** `startup` holds the confirmation's session, so that the screen goes at once, and where the session that it held owed the proof or the setup and the one given owes neither, it reads the session again (STARTUP-018, STARTUP-019), which sets `Owing`. One request more, through the sender, after such a confirmation.
- **The shell reads the confirmation's answer:** the sender tells `startup`'s part of the shell of each answer of an operation that is a `Session`, which sets `Owing` from it. No request more, but `shell` reads the bodies of answers that belong to `sign_in` and `security`, and the trait `Answers` gains a method that tells of a success, where it tells of refusals alone (ADR-0034).
- **The window reads the session again alone:** the screen waits for the read, and where it fails, as with no answer, a person who proved the address stays on the screen that asks for the proof, and the next press of `Verify` meets `auth.email_already_verified`.

## Decision

**The window holds the answer, and reads the session again.** `useHoldSession` holds a session that an answer gave, and where the session that the window held owed the proof of its email address or the setup of a second factor and the one given owes neither, the window reads the session again (STARTUP-026). Two points are decided with it, since they keep what the window holds of the session to the answers of its own requests in the same way:

- **A sign-out holds no session.** `useHoldSession` takes no session too, which `sign_in` gives once its sign-out has ended the session, so that Sign in shows with no line that says that the session ended under the person (STARTUP-024, SIGN_IN-014). The shell sends the window no message of the sign-out, which would tell it what its own request's answer told it.
- **An answer held makes a read under way old.** A read of the session that is under way when an area gives the window a session, or none, holds nothing once it ends, since it was sent before the answer that the window holds came (STARTUP-024). An area that learns that the session that the window holds is old asks for a read again (STARTUP-027).

## Consequences

- A confirmation of the email address whose session owes no setup of a second factor either has the window send `GET /v1/users/me/sessions/current` after it (STARTUP-026), and the stream opens once that read answers. Where the read fails, the window holds the confirmation's session, and the stream opens once the tokens change, at the next refresh (STARTUP-011). A confirmation whose session still owes the setup has the window read nothing: the API refuses the stream to an account that owes a step (STARTUP-016).
- `shell` reads no answer's body for `startup`, and `Answers` stays a trait of the refusals.
- A message `session_ended` that comes while the window holds no session changes nothing (STARTUP-009), so a sign-out whose request ended the session on its way, as a refusal that ended it does (STARTUP-007), shows Sign in with no line, whichever of the message and the answer comes first.

## Status

Accepted.

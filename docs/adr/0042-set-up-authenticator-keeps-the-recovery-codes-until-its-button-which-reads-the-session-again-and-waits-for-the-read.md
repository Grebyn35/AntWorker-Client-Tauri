# ADR-0042: Set up authenticator keeps the recovery codes until its button, which reads the session again and waits for the read

## Context

`Screen-09-Set-up-authenticator.dc.html` is the step that an account owes before the app where the deployment requires an authenticator app and the account has none, as the session's `second_factor_setup_required` says. Its confirmation, `POST /v1/users/me/second-factors/totp/setup/confirm`, answers 200 with the account's ten recovery codes, and with no `Session`, so the window learns that the account owes the setup no more from a read of the session alone. The board shows the codes once, "straight after the app is turned on", and "only its own button moves on": `I have saved them`.

The window's composition file shows a screen before the app by the session that `startup` holds (STARTUP-025). That session changes by more than the screen's own requests: a read of the session again that a refusal of a step that the account owes asks for (STARTUP-021), such as one of the shell's own requests, can end after the confirmation, and answer a session that owes the setup no more. A read of the session again can also fail, which leaves the window holding the session that it held (STARTUP-019).

The designs were:

- **The button reads the session again and waits for the read:** the screen holds the codes until `I have saved them`, whose press asks `startup` to read the session again, and learns when that read ends. While it is under way the button works. Where it fails, the codes stay. The ask of STARTUP-027 tells the area that waits for it when its read ends.
- **The confirmation's 200 reads the session again:** the screen asks for the read as the codes show, and the button only takes the codes away. A read that failed leaves the window holding a session that owes the setup once the codes go, so the screen would start a setup again for an account that has an app, unless the button waits for a read of its own then, which is the first design's mechanism with a second read.
- **The area reads the session itself:** the screen sends `GET /v1/users/me/sessions/current` through the bridge and gives the window its answer by `useHoldSession` (STARTUP-024). `sign_in` would send `startup`'s operation, which `startup`'s part of the shell reads through `plugin:startup|session` (STARTUP-008), and the session given would have the window read it again (STARTUP-026).

## Decision

**The button reads the session again and waits for the read.** A function that an area gives its ask to read the session again is called once the first read of the session that begins after the ask has ended, with whether it failed (STARTUP-027). Set up authenticator keeps the codes while the window comes to hold a session that owes the setup no more, until its button's read has ended as `read`: a read that fails keeps them (SIGN_IN-039).

## Consequences

- The read that the button asks for, where it answers a session that owes neither the proof of its email address nor the setup, tells `startup`'s part of the shell so (`Owing`, STARTUP-016), so the stream opens once the person has saved the codes, where it hasn't opened before: another read that answers such a session, such as one of STARTUP-021, or a change of the tokens, opens it sooner.
- A read that fails keeps the codes and the button, which the person presses again.
- `startup` holds every read of the session, the start's and those again, in one place (`Reads`), and `sign_in` sends no operation of `startup`'s.

## Status

Accepted.

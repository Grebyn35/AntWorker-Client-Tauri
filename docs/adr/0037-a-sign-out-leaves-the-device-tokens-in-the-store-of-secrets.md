# ADR-0037: A sign-out leaves the device tokens in the store of secrets

## Context

The security bar's V3.5.3 asks for "secure cleanup of all locally stored sensitive data (including cached credentials, tokens, and session state) upon user logout or application uninstall" (ADR-0015, SEC-16). ADR-0031 settled its part at an uninstall: the setup program's uninstaller on Windows removes what the store of secrets holds for the app, and the part is left out on macOS and Linux, whose installers give the app no step at a removal. This decision settles its part at a sign-out.

A sign-out removes the session's tokens from the store of secrets (SHELL-031). The device tokens stay there (SHELL-039), each with its account's ID and the hash of its email address (ADR-0032), since the copy of the contract has the device's next sign-in carry the device token "that the account's last registration or sign-in on this device returned" (SHELL-041). The copy, the AntWorker API's of its release `v0.1.0-rc.14`, says what a valid one changes of that sign-in: "which limits count it: a sign-in with a password counts in the token's own limit rather than in its email's (AUTH-006), and the completion of a challenge whose sign-in brought a valid one counts in that token's own bucket rather than in its user's (AUTH-061), so that attempts from elsewhere refuse neither. The sign-in, or the completion of its challenge, that starts a session with it ends it, as it gives the next. It spares the sign-in none of its proofs: the password or the provider's code, and the second factor of an account with an authenticator app."

So a device token keeps a person's own device out of a lockout that attempts from elsewhere cause, and does nothing else. Removing the device tokens at each sign-out would take that away after every sign-out. Keeping them leaves on the device what a program that runs as the person can read on Windows and on Linux (ADR-0033): a token gives its holder that token's own limit of sign-ins, and no way past the password, the provider's code or the second factor, and the hash lets its holder check whether an email address they guess has signed in on the device.

## Decision

The owner chose, on 2026-12-13, as the lead developer recommended: **V3.5.3's part of the device tokens at a sign-out is left out of the bar.** A sign-out keeps removing the session's tokens, and the device tokens stay until a newer one takes their place (SHELL-039, SHELL-042), or until the uninstaller removes them on Windows (ADR-0031).

## Consequences

- The map of the bar names this decision in the row V3.5.3.
- A person who signs out of a device that others use leaves on it the device tokens, with each one's account's ID and the hash of its email address.
- A product that needs the device tokens removed at a sign-out takes it on as a change of its own, and its people's sign-ins after a sign-out then count in their email's limit.

## Status

Accepted.

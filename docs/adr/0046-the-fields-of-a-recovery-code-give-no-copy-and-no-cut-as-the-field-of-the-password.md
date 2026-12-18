# ADR-0046: The fields of a recovery code give no copy and no cut, as the field of the password

## Context

The two-step code and Confirm it's you each take a recovery code in a field `Recovery code`, in the place of the code of the account's authenticator app (SIGN_IN-009, SIGN_IN-026). A recovery code works once in the place of such a code, so it is a secret while it is typed. V3.4.3 of [the map of the security bar](../operations/security-bar.md) asks that sensitive data be kept off the clipboard, by clearing it after a while or by allowing no copy of a sensitive field. The field of the password gives no copy and no cut of what it holds (SIGN_IN-002), and Set up authenticator's text of the key and of the codes gives no copy but by its buttons (ADR-0044). The fields `Recovery code` gave a copy and a cut, as any field does, and a copy that the person makes with the system's keys is no copy of the app's, for which no clearing waits (ADR-0043).

The owner chose between two designs (#24):

- **The fields `Recovery code` give no copy and no cut**, as the field of the password gives none.
- **They give a copy and a cut, as any field does.**

## Decision

The owner chose the first. **Each field `Recovery code` gives no copy and no cut of what it holds,** with the same handlers as the field of the password, which cancel the `copy` and the `cut` events of the field's input (SIGN_IN-009, SIGN_IN-026). A person pastes a recovery code into the field from where they saved it, which those handlers leave as it was.

## Consequences

- The page cancels a copy and a cut that a person makes of the field, such as with Ctrl+C. What the webview's copy does once the page cancels it is each webview's, as ADR-0044 says of the screen's text.
- The two-step code and Confirm it's you draw the field from one component, which holds those handlers.

## Status

Accepted.

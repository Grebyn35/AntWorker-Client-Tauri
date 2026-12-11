# ADR-0033: On Windows and Linux the person's other programs can read the tokens

## Context

The security bar's V3.3.1 asks for the session's tokens to be kept in the system's store of secrets, where neither another program nor another account of the device can read them, and it names the stores of the three systems that the client is built for: the Credential Manager, the keychain and the Secret Service (ADR-0015, SEC-16). The client keeps the session's tokens and the device tokens in those stores, and in no file (SEC-01).

A run of the store on CI's runners of each system, on 2026-12-11, which [the `shell` spec's Design](../spec/shell.md#design) gives, showed:

- **Another account.** A program that a second account started in its own context read none of what the first account's program wrote, on Windows, on macOS and on Linux.
- **Another program of the person's own.** On macOS, a second build's read of what the first build wrote waited while the system's dialog asked the person for the keychain's password. On Windows and on Linux, the second build read and replaced it with no question.

A key of the app's own, to encrypt the tokens with before the store keeps them, would be kept on the same device, where the programs that can read the store reach it too. The threat model leaves another program that runs as the person unanswered.

## Decision

The owner chose, on 2026-12-11, as the lead developer recommended: **V3.3.1's part of the person's other programs is left out of the bar on Windows and on Linux.** The part of other accounts stays in the bar on each system, and so does the part of other programs on macOS.

## Consequences

- The map of the bar names this decision in the row V3.3.1, and the threat model says what such a program can read.
- On Windows and on Linux, a program that runs as the person can read the session's tokens and the device tokens from the store of secrets.
- A product that needs that part on Windows or on Linux takes it on as a change of its own.

## Status

Accepted.

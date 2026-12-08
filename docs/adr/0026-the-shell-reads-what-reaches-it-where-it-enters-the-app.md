# ADR-0026: The shell reads what reaches it where it enters the app

## Context

ADR-0013 decided that the shell sends the contract's operations for the window, and said of answers, among its consequences: "The shell reads an answer only where its own work needs it, as it needs a problem, the tokens of an answer that brings them, and the addresses that the capabilities give (SEC-07). What an answer means for a screen is the window's." This decision changes that one point, and leaves the rest of ADR-0013 standing.

SEC-09 has the code read what comes from outside the app by parsing it into a type, and ARCH-05 gives the window a failure of its own kind for an answer that is no success that the copy of the contract documents. Something has to tell such an answer apart, against the copy, before code acts on it. Where the shell reads an answer only for its own work, the window does that, in TypeScript, in a page that a test of the window can reach and that code which isn't the app's might run in.

What the window sends a command crosses into the shell the other way. Tauri's page `concept/Inter-Process Communication/isolation.md` describes a pattern in which a page of the app's own checks the window's messages before the shell gets them.

The alternatives were:

- the window parses each answer, with checks that are made from the copy in TypeScript, and the shell passes on what it doesn't need, which leaves the check where the answer is used, but outside the half that received it;
- the isolation pattern, with a page that checks each command of the window's before the shell does, which checks a second time, in another language, what the shell checks of its commands anyway.

## Decision

- **The shell parses each answer of the API whose body is JSON, and each frame,** into a type that is made from the copy of the contract, before any code reads it, and the window gets the parsed value (SEC-09). An answer that doesn't parse is a failure of the kind that ARCH-05 gives an answer that the copy doesn't document. A frame is read as ARCH-07 says, so one whose name the copy doesn't list is dropped, and one that the copy lists and that doesn't parse is a failure that the spec of the stream's area answers (DOC-14). What an answer means for a screen stays the window's.
- **The build keeps Tauri's default pattern for what passes between the halves,** with no page of the app's own that checks the window's messages: the shell grants each command by its name (SEC-04), and parses what each one is sent (SEC-09).

## Consequences

- The types are made from the copy for both halves, by a task, into the directory `contract/` of each (ARCH-04), and the fifth step, which brings the first of them, chooses the tool.
- What reaches the shell from the network and from the window is read in one half, in Rust, before anything acts on it.
- A product that adds packages to the window relies on the grants of SEC-04 and on what each command checks of its input, as the template does.

## Status

Accepted.

# ADR-0031: The security bar leaves out what would be a promise, or cost more than it guards

## Context

The security bar is Level 2 of version 5.0.2 of the Thick Client Application Security Verification Standard (TCASVS), and the map of the bar gives each of its requirements a place (ADR-0015, SEC-16). Some the client meets in part, and the parts that are left are either a change of the code or a decision of the owner's, since leaving a requirement out of the bar, or taking on a promise, is a change of what the client guarantees. Five such parts were put to the owner on 2026-12-11:

- **V2.1.1, builds that come out the same byte for byte.** Each build starts from pinned toolchains and lock files (CODE-01), but no run has compared two builds of one commit, and an installer holds what changes from one build to the next, such as the time it was made.
- **V2.1.2, a stated time within which a release can be made again.** A run of CI makes a release from the commit that asks for it alone, and the template states no time. The template is kept by its owner when they have the time, so a stated time would be a promise that nobody keeps.
- **V2.3.5 on Windows, libraries loaded from places that the person's other programs can't write to.** The setup program installs the app for the person's account alone (`installMode` `currentUser`), into a directory of their own, where another program of theirs can put a library. Installing for every account asks for an administrator at each install and at each update.
- **V3.4.2, memory that holds a secret kept out of the swap.** The shell holds the session's tokens in memory while it runs, in a type that clears its memory when it is dropped (SEC-01). Keeping that memory out of the swap is a call of the system that the standard library doesn't make, so code that the shell holds to no `unsafe` (CODE-06) would need a dependency for it, for each system.
- **V3.5.3 at an uninstall, what is kept of a session removed.** On Windows the setup program's uninstaller can remove what the store of secrets holds for the app. The template's installer on macOS is a disk image that holds the app's bundle, and on Linux an `.AppImage`: neither gives the app a step that runs when the app is removed.

## Decision

The owner chose, on 2026-12-11, as the lead developer recommended:

- **V2.1.1's part of builds that are the same byte for byte is left out.**
- **V2.1.2's part of a stated time is left out.**
- **V2.3.5's part on Windows is left out:** the setup program keeps installing for the person's account alone.
- **V3.4.2 is left out.**
- **V3.5.3 at an uninstall is met on Windows,** where the setup program's uninstaller removes what the store of secrets holds for the app, **and left out on macOS and Linux.**

## Consequences

- The map of the bar names this decision in each of the five rows, and what is left of them to build, V3.5.3 on Windows, waits in an issue of the repository until it is built.
- A product that needs one of the parts that are left out, as a product whose people share a computer may need V2.3.5, takes it on as a change of its own.

## Status

Accepted.

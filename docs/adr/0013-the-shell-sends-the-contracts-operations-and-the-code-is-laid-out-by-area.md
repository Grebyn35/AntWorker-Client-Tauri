# ADR-0013: The shell sends the contract's operations, and the code is laid out by area

## Context

The client is a Tauri app, which has two halves: a program on the device, and a web page that the program's window shows. [On the device](../plan.md#on-the-device) says that the first of them, the shell, makes every request to the API, and that the second, the window, holds no token of a session and makes no request (ADR-0005). The contract, at the version that this was decided against, holds 89 operations, and the window's screens use them.

So each use of an operation crosses from the window to the shell, and something has to say how: which half knows the operations, and where the code of an area lives when its screens are in one half and its requests leave from the other.

The reading of the earlier client for ADR-0005 also left five problems for this decision to settle:

- It compared the times at which the API said a token expires with the device's own clock, in three places, so a device whose clock is wrong ends a session by itself, or refreshes late.
- Its timer for refreshing the tokens ran in the window, while the tokens lived in the shell.
- A log on the standard output is read by nobody where a build has no console, as its release build on Windows had none.
- Its window fetched pictures itself, under a content policy that allowed inline scripts and any HTTPS host for pictures.
- Every one of its 55 commands could be called by the window, with no grant for each.

The alternatives were:

- a command for each operation, written in Rust and called from TypeScript, which states each operation's request and answer twice, puts a part of every area in both halves, and gives the window some ninety commands to be granted;
- a shell laid out by its duties and a window laid out by area, which gives the code two orders, and leaves a spec's code to be found by a table and not by its name;
- a window that reads when the tokens expire and asks the shell to refresh them, which keeps the timing away from the tokens.

## Decision

- **One command sends any operation of the copy of the contract.** The window names the operation, with parameters and a body in types that are made from the copy. One module of the shell sends it, and sends the API nothing that is not an operation of the copy (ARCH-03, ARCH-04).
- **The shell adds what it alone holds to a request:** the session's access token, the device's name and ID, and the device tokens. **It keeps what it alone may hold of an answer:** the session's tokens and a device token (SEC-01, SEC-02).
- **A request ends for the window as an answer or as one failure value,** of three kinds: a refusal, no answer, and an answer that is no problem and that the copy doesn't document (ARCH-05). What the copy doesn't hold is passed over (ARCH-07).
- **The session's time is the shell's.** One part of the shell decides when the tokens are refreshed. The device's clock ends no session, and a refresh that comes late is made good when the API refuses the request, by a refresh and one more try (ARCH-08).
- **The window asks the network for nothing.** A picture that the API serves comes to it as the answer of a command (ARCH-02). It loads its own code alone (SEC-03), and no command is granted to it in a group (SEC-04).
- **The code is laid out by area in both halves:** `src-tauri/src/<area>/` and `src/<area>/`. An area is used through its index file, the uses between areas follow a short list, and one composition file in each half names the areas (ARCH-09 to ARCH-12).
- **What a screen of a workspace offers is read from the contract's own marks.** One function says whether the person may send an operation there, from the operation's `x-permission` in the copy, and no screen names a permission (UI-04).
- **A general refusal is answered once.** The refusals that many operations can give are answered by the shell, or by one area, for every operation (UI-06), and the spec of the area that answers one has the behaviors for it (DOC-14).

Of the five problems, the first two are settled by the session's time being the shell's, and the last two by what the window is refused. The third is not settled by this decision. ADR-0005 left a log file out, so a log is read where the app is started from a terminal, and what a build with no console of its own needs for that is found when the third step of [the plan](../plan.md#the-steps) makes the first such build.

## Consequences

- An area that needs nothing new of the device is written in the window alone, and its operations are typed from the copy.
- The client can send nothing that the copy lacks, so using what an API adds starts with taking the newer contract (ADR-0002).
- The shell reads an answer only where its own work needs it, as it needs a problem, the tokens of an answer that brings them, and the addresses that the capabilities give (SEC-07). What an answer means for a screen is the window's.
- A spec, its code in each half, and its tests are found by the area's name.
- A product that deletes an area deletes its directories and its place in the composition files (ADR-0010).

## Status

Proposed.

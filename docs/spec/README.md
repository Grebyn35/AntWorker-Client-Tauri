# Area specs

One file per area. An area is a part of the client that has a spec of its own: a group of screens with the operations and the frames of the contract that the plan gives it, or a part with no screen of its own, such as what the app does on the device. [The plan](../plan.md#the-areas) lists the areas. A spec states what its area guarantees, and how it is built where that isn't obvious from the code. The [standards](../standards/README.md) state the rules every area follows. A spec never restates a rule; it cites the rule's ID.

A spec is written just before its area is built, and kept current with the code from then on (DOC-01). A behavior enters it in the change that brings its test (DOC-09).

## What a spec is written from

An area's spec is written from four lists, each read whole before the first behavior is written:

1. **The operations and the frames of the contract that [the plan](../plan.md#the-areas) gives the area.**
2. **Every answer that those operations can give.** The contract documents each operation's statuses, and under each status of a refusal its error codes.
3. **The boards of the design that draw something of the area,** in `design/export/`.
4. **The rows of the table of [the foundation](../architecture.md#the-foundation) that name the area's spec,** for what each row gives it, with what the architecture and [On the device](../plan.md#on-the-device) say of each.

DOC-14 says which behaviors a spec has from each list. Where no board draws a state or an answer of the area, the standards README says what the working session does ([A gap in the design](../standards/README.md#a-gap-in-the-design)).

An area that holds no operation and no frame has only the third and the fourth list, and what the plan says of it. An area that UI-06 gives a general refusal to answer writes its spec from that too (DOC-14).

## Sections

A spec has these sections, in this order:

1. **Purpose.** What the area is for, which may say what the spec covers of it.
2. **Contract.** Only in a spec whose area holds operations or frames of the contract. Each operation, by its method and path, and each frame, by its event's name, that the plan's row gave the area and a behavior of the spec names, with those behaviors (DOC-14). An operation or a frame of another area that a behavior uses is named in that behavior alone.
3. **Boards.** Each board that draws something of the area, by its file in `design/export/`, with the behaviors that state what it draws of the area, or, for what no window test can see, the Design that states it, and each general board from which a gap was filled, with the behaviors that were built from it (DOC-14).
4. **Behaviors.** One entry per behavior, each with:
   - an ID, using the area's prefix (for example `MEMBERS-005`)
   - one statement a test can prove
   - the IDs of the rules, or of the architecture decision records (ADRs), that it satisfies
   - the test prefix, such as `members_005_`, that every test proving it starts with (DOC-09)
5. **Design.** How the behaviors are met, where the code alone wouldn't make it clear, which the tests named in Behaviors verify, and what a board draws of the area that no window test can see, such as where a part stands, how it scrolls or how it moves, which review checks (DOC-07). If this section and the code disagree, the code and its tests win, and this section is corrected.
6. **Open design questions.** Questions only building will settle, each with what will settle it, such as a test or a measurement. When a question is settled, its answer moves into Design or Behaviors.

A section with nothing in it reads "None.", which a sentence that says why may follow.

## IDs

A behavior's ID is the area's name in capitals plus a three-digit number, such as `MEMBERS-004`, the next number after the highest the spec names. IDs are never reused: a deleted behavior's number is retired, in a line at the top of its spec's Behaviors, such as "IDs 014 and 015 are retired.", so no later behavior takes it. A spec covers the behaviors that are built, and grows as its area does.

## Specs

Each spec is linked from here in the change that writes it (DOC-08).

- [components](components.md): the components that the screens are built from, and the functions for dates and times and for words.
- [members](members.md): the page Members of the open workspace, with the list of its members, a page at a time, with a search and a filter by role, which changes as the stream's frames arrive.
- [navigation](navigation.md): the theme that the window shows on every screen, which the person chose on this device, or the system's light or dark, and the window's frame, with the pages that the window's composition file gives it: the sidebar, the page that is open, the folded sidebar, the account menu and the Account sidebar.
- [profile](profile.md): the person's own account, whose name, email address and picture the window's frame shows.
- [shell](shell.md): what the app does on the device that belongs to no screen.
- [sign_in](sign_in.md): signing in with a password, and the two-step code of an account with an authenticator app, the steps that an account owes before the app, Verify your email, Set up authenticator and Accept terms, and Confirm it's you, which proves who the person is where the API asks for a fresh proof.
- [startup](startup.md): the start of the window, the capabilities and the session that it reads, the answers to the general refusals that UI-06 gives the area, the refresh of the session's tokens before their access token expires, the answer to whether the person consents to the sending of their telemetry, and the stream, with the frames that an area asks for. It covers, too, the session, or none, that an area's answer gives the window, the reads again that an area asks for, and which screen the window's composition file shows by the session, with the start-up screen while the reads that the window's frame shows are under way.
- [workspaces](workspaces.md): the workspace that opens as the window's frame is drawn, which the area reads again where it changes and in whose place the next opens where it goes, the workspace's control that shows it with its picture, the switcher that it opens, whose list of the person's workspaces opens another, and No workspace.

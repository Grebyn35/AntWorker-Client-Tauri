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
2. **Contract.** Only in a spec whose area holds operations or frames of the contract. Each operation, by its method and path, and each frame, by its event's name, that the plan's row gave the area and a behavior of the spec names, with the behaviors that name it in code font and no other, in the order of their numbers, three or more numbers in a row as `MEMBERS-001 to MEMBERS-003` (DOC-14). An operation or a frame of another area that a behavior uses is named in that behavior alone.
3. **Boards.** Each board that draws something of the area, by its file in `design/export/`, with the behaviors that state what it draws of the area, or, for what no window test can see, the Design that states it, and each general board from which a gap was filled, with the behaviors that were built from it (DOC-14).
4. **Behaviors.** One entry per behavior, each with:
   - an ID, using the area's prefix (for example `MEMBERS-005`)
   - one statement a test can prove
   - the IDs of the rules, or of the architecture decision records (ADRs), that it satisfies
   - the test prefix, such as `members_005_`, that at least one test proving it starts with (DOC-09)
5. **Design.** How the behaviors are met, where the code alone wouldn't make it clear, which the tests named in Behaviors verify, and what a board draws of the area that no window test can see, such as where a part stands, how it scrolls or how it moves, which review checks (DOC-07). If this section and the code disagree, the code and its tests win, and this section is corrected.
6. **Open design questions.** Questions only building will settle, each with what will settle it, such as a test or a measurement. When a question is settled, its answer moves into Design or Behaviors.

A section with nothing in it reads "None.", which a sentence that says why may follow.

## IDs

A behavior's ID is the area's name in capitals plus a three-digit number, such as `MEMBERS-004`, the next number after the highest the spec names. IDs are never reused: a deleted behavior's number is retired, in a line at the top of its spec's Behaviors, such as "IDs 014 and 015 are retired.", so no later behavior takes it. A spec covers the behaviors that are built, and grows as its area does.

## Specs

Each spec is linked from here in the change that writes it (DOC-08).

- [components](components.md)
- [entry_list](entry_list.md)
- [file_list](file_list.md)
- [invitations](invitations.md)
- [members](members.md)
- [navigation](navigation.md)
- [profile](profile.md)
- [security](security.md)
- [shell](shell.md)
- [sign_in](sign_in.md)
- [startup](startup.md)
- [workspace_files](workspace_files.md)
- [workspaces](workspaces.md)
- [your_files](your_files.md)

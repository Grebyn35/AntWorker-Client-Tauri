# Area specs

One file per area. An area is a part of the client that has a spec of its own: a group of screens with the operations and the frames of the contract that they use, or a part with no screen of its own, such as what the app does on the device. [The plan](../plan.md#the-areas) lists the areas. A spec states what its area guarantees, and how it is built where that isn't obvious from the code. The [standards](../standards/README.md) state the rules every area follows. A spec never restates a rule; it cites the rule's ID.

A spec is written just before its area is built, and kept current with the code from then on (DOC-01). A behavior enters it in the change that brings its test (DOC-09).

## What a spec is written from

An area's spec is written from three lists, each read whole before the first behavior is written:

1. **The contract's operations and frames that the area uses.** [The plan](../plan.md#the-areas) gives each operation and each frame of the contract to one area.
2. **Every answer that those operations can give.** The contract documents each operation's statuses, and under each status of a refusal its error codes.
3. **The boards of the design that draw the area,** in `design/export/`: its screens and their other states, its dialogs, and the flows and the motion that pass through it.

The behaviors then say what a person sees, and what the app does, for each operation and each frame of the first list, for each answer of the second, and for each state that a board of the third draws, in the board's words (DOC-14). Where no board of the area draws a state or an answer, the standards README says what the working session does ([A gap in the design](../standards/README.md#a-gap-in-the-design)).

An area with no part of the contract has only the third list, and what the plan says of it.

## Sections

A spec has these sections, in this order:

1. **Purpose.** What the area is for, which may say what the spec covers of it.
2. **Contract.** Only in a spec whose area holds operations or frames of the contract. Each operation, by its method and path, and each frame, by its event's name, that the plan's row gave the area and a behavior of the spec names, with those behaviors (DOC-14). An operation of another area that a behavior uses is named in that behavior alone.
3. **Boards.** Each board that draws something of the area, by its file in `design/export/`, with the behaviors that state what it draws of the area, and each general board from which a gap was filled, with the behaviors that were built from it (DOC-14).
4. **Behaviors.** One entry per behavior, each with:
   - an ID, using the area's prefix (for example `MEMBERS-005`)
   - one statement a test can prove
   - the IDs of the rules, or of the architecture decision records (ADRs), that it satisfies
   - the test prefix, such as `members_005_`, that every test proving it starts with (DOC-09)
5. **Design.** How the behaviors are met, where the code alone wouldn't make it clear. The tests named in Behaviors verify it. If this section and the code disagree, the code and its tests win, and this section is corrected.
6. **Open design questions.** Questions only building will settle, each with what will settle it, such as a test or a measurement. When a question is settled, its answer moves into Design or Behaviors.

A section with nothing in it reads "None.", which a sentence that says why may follow.

## IDs

A behavior's ID is the area's name in capitals plus a three-digit number, such as `MEMBERS-004`, the next number after the highest the spec names. IDs are never reused: a deleted behavior's number is retired, in a line at the top of its spec's Behaviors, such as "IDs 014 and 015 are retired.", so no later behavior takes it. A spec covers the behaviors that are built, and grows as its area does.

## Specs

No area is built yet, so no spec exists. Each spec is linked from here in the change that writes it (DOC-08).

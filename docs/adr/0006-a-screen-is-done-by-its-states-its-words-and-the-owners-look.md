# ADR-0006: A screen is done by its states, its words and the owner's look

## Context

A screen has to be finished by a standard that a second reader reaches the same answer by (ADR-0001). The design draws each screen, and on a board of its own the screen's other states: for the list of a workspace's members, `App-02-Members-states.dc.html` draws the list as an admin sees it and as a member sees it, with a menu open, while it is searched, while it loads, and when it fails.

Whether a built screen looks like its board is a judgment of taste. A review that compares the two by eye has no end, since a reviewer can always see a difference.

The alternative was a program that compares each screen with its board, pixel by pixel. A board is a drawing at one size, with made-up names in it, and a running app never matches it exactly. Someone would have to choose how much difference is allowed, and that number would become the thing to argue about.

## Decision

A screen is done when three things hold:

- **Every state that a board draws for it exists in the app, and has a test.** Each such state is a behavior of the area's spec (DOC-14, DOC-09).
- **Its words are the board's words,** the board's made-up data apart, which the tests of those behaviors read (DOC-14).
- **The owner has accepted how it looks.** They look once at what a step or an area built: the slice when the plan's fifth step ends, and each area when it is built whole. What was built reaches the owner's installed app as an update. The owner looks at it beside its boards, in the light and the dark theme, what they point out is fixed, and their yes is written into the issue of that step or area.

A review judges no screen's look ([Reviews](../standards/README.md#reviews)).

This decision is about screens. While the plan runs, a test compares a component with the kit's preview of it (ADR-0003).

## Consequences

- A difference between a screen and its board that no behavior states is no finding of a review. It is the owner's to point out when they look.
- The owner needs an installed app that updates before the first area is built, which the plan's third step ends with (ADR-0004).
- A state that no board draws is no part of what done means, until it is built as [a gap in the design](../standards/README.md#a-gap-in-the-design).

## Status

Proposed.

# ADR-0003: The design is a reference, and every component is source in the repository

## Context

The client's screens are drawn. The design holds 134 boards: the screens before the app, of a workspace and of the account, the dialogs, the flows, the motion, the navigation, and what the desktop app itself does, 52 of them in the dark theme. Its inventory boards give each operation and each frame of the contract a screen or an action.

The boards are built from a kit of components. The kit exists as its tokens, a stylesheet, a file of every component's properties, and a README and a preview for each of 107 components. In the kit, the components' code exists only as one compiled script. The kit that this one was made from holds the source of the components that it gave, and no source exists of the 73 that were added. The boards mount 30 of the components by name, and draw more of them in plain markup.

A product that starts from the template has to read and change every component it ships, which a compiled script doesn't allow.

The alternatives were:
- to ship the kit's compiled script, which no fork could read or change;
- to take the source of the kit that this one was made from, and nothing more, which holds none of the 73 components that were added to it;
- another library of components, which the boards weren't drawn with.

## Decision

The design and the kit are a reference, and the client's code is source in the repository, its components included.

- **The design says what the client shows:** its screens and their states, its flows, its words and its motion. An area's spec is written from the boards that draw the area ([spec README](../spec/README.md#what-a-spec-is-written-from)).
- **The kit says how a component looks and which properties it has.** Each component that the boards use is source in the repository, and while the plan runs a test compares it with the kit's preview of it. The plan's last step deletes that comparison before the release candidate, and a product gets none. A component is written for the client, or, where the kit's README lists it as taken from the kit that this one was made from, it may be taken as source from that kit, whose license gives it. Which libraries a component is built on is chosen when it is built. A component that no board uses isn't built.
- **The kit's values are taken as they are:** the values of its tokens, and its two typefaces. Where the typefaces' files come from, a copy of the kit's or a package of the same typeface, is chosen when the components are built.
- **No file of the design's export or of the kit's compiled script is the client's code.**

## Consequences

- The components are a step of [the plan](../plan.md#the-steps) of their own, before the first screen.
- A fork changes a component by changing its source.
- From the release candidate on, no test holds a component to the kit's look, in the template or in a product.
- A board is the reference for a screen for as long as the design holds it, so a change to how a screen looks starts as a change of the design.

## Status

Accepted.

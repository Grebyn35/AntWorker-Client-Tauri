# ADR-0014: The look is in the tokens and the components, and a product may change it

## Context

The client ships with one design: the boards, built from a kit named Beautiful UI (ADR-0003, ADR-0011). The repository's owner decided what that design is to a product: the default that the client ships with, which a developer can change once the client is done.

How much of the client a product has to touch to change its look depends on where the look is written. A kit's look can be spread through every screen, as values in each screen's markup, or kept in a few places that the screens only name.

The alternatives were:

- a system of themes, in which a product supplies another design in a fixed form and the app may switch between designs while it runs, which promises that another design fits the screens without work, and needs each such design tested;
- no rule, which lets each screen carry values of its own, so that a product changes its look screen by screen.

## Decision

The design that ships is the default, and a product may change it.

- **The look is in two places: the tokens and the components' source.** No screen holds a value of the look. A screen uses a component, or names a token (UI-01), and is built from the components (UI-02).
- **The template promises no more than that.** It doesn't promise that another design fits the screens without work, and it has no way to switch designs while the app runs, beyond the light and the dark theme.
- **Nothing is built for a product to replace the kit.** While the plan runs, the comparison of the components with the kit's previews is the template's own, and the plan's last step deletes it (ADR-0003).

## Consequences

- A product changes a color, a radius or a typeface in the tokens, and how a control looks or behaves in that component's source, and every screen follows.
- A screen's layout, which is plain elements with the screen's own measures, is the screen's, and a product that changes it changes the screen.
- A review holds a screen's code to UI-01 and UI-02, and still judges no screen's look (ADR-0006).

## Status

Accepted.

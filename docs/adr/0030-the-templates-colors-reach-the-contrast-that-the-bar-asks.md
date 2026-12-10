# ADR-0030: The template's colors reach the contrast that the bar asks

## Context

This decision changes one point of ADR-0003, "The kit's values are taken as they are", for the values of some of the kit's tokens, and leaves the rest of ADR-0003 standing.

The accessibility bar is Level AA of the Web Content Accessibility Guidelines (WCAG), and a value of the kit's tokens that fails one of its criteria is a change of the design, and the owner's (ADR-0016). Computed from the kit's values, as `tokens.css` held them, words fall short of the contrast of 4.5:1 that success criterion 1.4.3 asks, and the edges that show a control fall short of the 3:1 that success criterion 1.4.11 asks:

- **Words.** In the light theme, words in `ink-3` stand at 2.72:1 on `surface`. White words stand at 3.62:1 on `accent`, 3.64:1 on `green` and 3.98:1 on `red`, and a status pill's words on their tints at 2.66:1 (orange) to 4.30:1 (accent). In the dark theme, `ink-3` stands at 3.08:1, and white words on the filled colors at 2.36:1 to 3.31:1. A status pill's words on their tints, which are see-through, fall under 4.5:1 over the background of a row under the pointer.
- **Edges.** The box of an unchecked checkbox or radio stands at 1.61:1 on `surface` in the light theme, a field's edge, in `line`, at 1.17:1, and the track of an off switch at 1.30:1; in the dark theme the box stands at 2.09:1 and the track at 1.41:1.
- **Marks of a state.** The raised segment of a chosen tab stands at 1.10:1 against its track in the light theme, and a chosen row of a table at 1.08:1 against the other rows. In the dark theme, the mark of a checked checkbox, the dash of an indeterminate one and the dot of a chosen radio, white on `accent`, stand at 2.89:1.

The alternatives were to keep the kit's values and list each pair that falls short as a gap of the bar, or to have the owner choose each value. The owner chose, on 2026-12-10, to darken just enough: each value the lightest of its hue and chroma that reaches the contrast that the bar asks, with a small margin; to give a chosen tab's segment, and the segmented control's chosen option's, the same edge as a checkbox; and to show a chosen row of a table by a line of `accent` at its start, of the alternatives of a stronger tint and of the kit's tint alone.

## Decision

- **The template's values are in `tokens.css`,** where every token's value is (UI-01, ADR-0014): the kit's, but for these. `ink-3` takes the value of `ink-2` in both themes. In the light theme, `accent`, `accent-ink`, `green`, `orange` and `red` take the lightest value of their hue and chroma at which white words on them, and their words on their tints, stand at 4.6:1. In the dark theme, `green`, `orange` and `red` take the lightest value of their hue and chroma at which a status pill's words stand at 4.6:1 on their tints over every background of a row.
- **Words and marks on a filled color take `canvas` in the dark theme,** where white on it stands under 4.5:1 or 3:1: the button's, in `button.tsx`, and, in `css/changes.css`, those of HeroUI's badge of a color, of an avatar that isn't soft and of HeroUI's button of the variant `danger`, and the mark of a checked checkbox, the dash of an indeterminate one and the dot of a chosen radio.
- **A token of the template's own, `edge`,** at 3.1:1 or more on every background of the page and of a row in each theme, is the edge of the box of a checkbox that is neither checked, indeterminate nor invalid, of a radio that is neither chosen nor invalid, and of the box of a field and of a code that isn't invalid, of an off switch's track, and of the raised segment of a chosen tab and of the segmented control's chosen option. While the system asks for more contrast, it is the color of the lines and the rings that the kit's tokens draw, but for `line-strong`, which a control fills behind its words.
- **A chosen row of a table shows a line of `accent`,** 2 pixels wide, at its start, beside the kit's tint.

## Consequences

- A product changes a color where ADR-0014 says, in `tokens.css`, the template's values among them.
- `just kit-check` gives the kit's page the client's `tokens.css`, so that the comparison holds the components' look to the kit's with the same values, and `tests/kit/as-the-clients.css` gives it what the client's own components draw in place of the kit's.
- The look of the step that holds these values is the owner's to accept (ADR-0006).

## Status

Accepted.

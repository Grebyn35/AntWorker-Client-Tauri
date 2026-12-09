# Components

## Purpose

The components that the screens are built from (UI-02), with the kit's tokens, and the two functions that the components and the screens share, for dates and times (UI-12) and for words (UI-03) ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the button.

## Boards

| Board | Behaviors |
|---|---|
| `Desk-02-Keyboard.dc.html` | COMPONENTS-001: Enter and Space on a button |

## Behaviors

### The button

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| COMPONENTS-001 | A button that is not disabled takes a press by a pointer, and, while it has focus, by Enter and by Space, and its action runs once for each press | UI-10 | `components_001_` |
| COMPONENTS-002 | A button that is disabled takes no press: none by a pointer, and no Enter or Space, also where it had focus when it was disabled | UI-05 | `components_002_` |

## Design

**The components** are React's, in `src/components/`, and the area's index file gives each to the other areas (ADR-0028). A component that the kit takes from Beautiful UI is written from that kit's source, at its commit `44a274e`: the button is Beautiful UI's look on React Aria Components' button, which gives it its presses and its keys, with the kit's variant `danger`.

**The look** is the components' stylesheet, `src/components/styles.css`, which Tailwind builds from the classes that the code uses. Its classes name the tokens of the kit, whose values are in `src/components/tokens.css`: `bg-ink` is the color of the token `ink`, in the theme that the page shows. A component joins its own classes with those that a screen gives it through `cn`, in which a class of the screen's takes the place of the component's that sets the same property. The stylesheet holds the kit's two typefaces, whose files are in `src/components/fonts/`, and the rules that the kit gives the page around its components, such as its text and the ring that keyboard focus shows.

**The license texts** of what the area holds of others, Beautiful UI's source and its tokens' values and the two typefaces, are in `src/components/licenses/`, and the installed app's notices of the window end with them, as `xtask/src/notices/own.rs` lists them (CODE-12).

## Open design questions

None.

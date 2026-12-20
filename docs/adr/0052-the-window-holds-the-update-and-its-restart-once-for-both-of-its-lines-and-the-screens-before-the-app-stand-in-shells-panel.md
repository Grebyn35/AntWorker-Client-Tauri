# ADR-0052: The window holds the update and its restart once, for both of its lines, and the screens before the app stand in shell's panel

## Context

`Desk-04-Update.dc.html` draws two lines that say an update is ready: the sidebar's, with `Restart`, and the line before the app, which "sits under the panel, on every screen before the app", with the link `Restart to update`. Once `Restart` is pressed, "The line waits in its place", and where installing fails, a toast says so and "The line stays too". Until the fifth step, a plain line of elements at the window's foot stood for the line before the app, which the window's composition file hid while it drew the window's frame.

ADR-0049 has the window's frame ask the shell itself for the update that is ready, and for the restart that installs it. The window's frame's line held its own restart, which the window's frame started and ended.

The screens before the app are `startup`'s start-up screen, its spinner and its panel `Can't reach the server`, which stand in the window's frame's place too, the spinner while the window's frame's reads are under way and the panel where one failed (STARTUP-032), and `sign_in`'s screens. Each area drew its own column and panel, of the same elements.

Two things were open:

- **Where the update and its restart are held,** once the window shows a line of the update on several screens and in the window's frame.
- **How each screen before the app gives the line its place** under its panel.

## Decision

- **The window holds the update that is ready and its restart once, in `shell`,** in `HeldUpdate`, which the window's composition file draws around every screen. It listens for the shell's message, asks the shell once it listens, and asks for the restart by `installUpdate`, and asks for no other restart while one is under way, whichever line asked for it (SHELL-080, SHELL-081). The line before the app and the sidebar's line read it through `shell`'s `useUpdate`, so the window's frame reads the update and the restart from `shell` where ADR-0049 had it ask the shell for them. The rest of ADR-0049 stands, the version among it.
- **`shell` holds the column and the panel of the screens before the app,** `BeforeTheApp` and `Panel`, which draw the line under what a screen gives them. `sign_in`'s screens stand in `Panel`, and the start-up screen's spinner in `BeforeTheApp` and its panel in `Panel`.
- **A screen, or the window's frame, drawn outside `HeldUpdate` shows no line of the update.** An area's window tests draw a screen alone, and the composition file's tests show the line under each screen.

The other designs:

- **Each line holds its own update and restart,** as the window's frame's line did. A restart pressed on `Can't reach the server`, followed by `Try again` while it is under way, would draw the window's frame with a `Restart` that takes a press while the first restart installs, and a press of it would ask the shell for a second restart, and the same after a sign-out from the window's frame. Each screen that shows would listen for the shell's message and ask the shell again.
- **The composition file draws the line under each screen.** It draws each area's screen whole, so it reaches no place under a panel that the screen draws, and the spinner of the window's frame's reads stands inside the window's frame's place, which `startup` draws.
- **Each area draws `shell`'s line under a panel of its own.** The column and the panel would be in two areas, of the same elements, and a third area's screen before the app would copy them again.
- **A screen drawn outside `HeldUpdate` fails,** as `useSession` does outside `Start`. Each area's window test of a screen before the app would draw the holder, with an empty status under the screen, which each test that reads the screen's one status would then tell apart.

## Consequences

- SHELL-015 and SHELL-016 state the line before the app and its link, and SHELL-080 and SHELL-081 the update that the window holds and its restart. NAVIGATION-010 and NAVIGATION-012 read what the window holds, and `navigation`'s behavior 014, which stated the window's frame's listening and asking that SHELL-080 states of the window, is retired.
- The installed app's test of an update presses the link `Restart to update`, through each system's interface, where it pressed a button.
- A product's screen before the app stands in `shell`'s `Panel`, or in `BeforeTheApp` where it draws no panel, and shows the line with no code of its own.

## Status

Proposed.

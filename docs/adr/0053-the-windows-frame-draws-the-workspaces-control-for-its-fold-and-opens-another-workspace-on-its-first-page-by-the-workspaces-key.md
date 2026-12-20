# ADR-0053: The window's frame draws the workspace's control for its fold, and opens another workspace on its first page by the workspace's key

## Context

ADR-0049 has the window's composition file give the window's frame the workspace's control, as it is drawn, and the open workspace's name, which `Back to` names. The control is `workspaces`', since its switcher reads the person's workspaces (`Nav-04-Menus.dc.html`), which the list of ARCH-11 doesn't let `navigation` use, so it reaches `navigation` through the window's composition file (ARCH-12).

Building the switcher showed two things that the window's frame doesn't give the control or take from it:

- **The fold.** `Nav-03-Sidebar.dc.html` draws the control on the rail as its tile alone, with "The workspace's mark still opens the switcher", and `Desk-02-Keyboard.dc.html` gives every icon-only control a tooltip. The components' `Sidebar.Workspace` reads the fold from the sidebar itself and shows the tooltip on the rail, but the switcher's control is HeroUI's trigger of a popover, which holds the label of the components' control, as the kit's README of the sidebar says. The screen gives such a trigger its name and its tooltip (the `components` spec's Design, The sidebar's footer and a screen's own triggers), and the window's frame gives the account's control the fold for the same reason.
- **Which workspace is open.** `Nav-03-Sidebar.dc.html` says that "a workspace opens on the first" page, and `Flow-03-Workspace.dc.html` that "The chosen workspace opens on Members", the first page of `Nav-05-Screens.dc.html`. The window's frame holds the page that is open, and is given the workspace's name, which another workspace can share, and which a rename changes.

## Decision

- **The composition file gives the window's frame the workspace's control as a function of the fold,** which the window's frame calls with whether its sidebar is folded to its rail, as it gives the account menu the fold. `workspaces`' control shows its tooltip on the rail alone (WORKSPACES-002).
- **The composition file gives the window's frame the open workspace's key,** the workspace's ID, or `null` where none is open. Where the window's frame is given another key, it opens the sidebar's first page, and so does the Account sidebar's way back, where the key changes while the Account sidebar shows. The same key with another name keeps the open page (NAVIGATION-018).

This changes one point of ADR-0049: the workspace's control is given as a function of the fold, where it was given as it is drawn, and the window's frame is given the workspace's key beside its name. The rest of ADR-0049 stands.

The other designs:

- **`components` gives a screen's own trigger the fold,** by a hook that reads the sidebar's context, as `Sidebar.Workspace` reads it. The components would hold a part for the screens' triggers alone, and the account's control, which the window's frame draws, would read the fold one way while the window's frame reads it another.
- **The composition file draws a new window's frame for each workspace,** by React's `key`. The window's frame would drop what it holds of its own, such as the Account sidebar where it shows, and focus would leave the workspace's control that the switcher gave it back to.
- **The window's frame opens its first page where the workspace's name changes.** Two workspaces of one name would keep the page, and a rename would open the first page.

## Consequences

- NAVIGATION-018 states the first page that another workspace opens on, and WORKSPACES-002 the control's tooltip on the rail.
- The window's frame opens a product's first page as another workspace opens, with no code of the product's.

## Status

Proposed.

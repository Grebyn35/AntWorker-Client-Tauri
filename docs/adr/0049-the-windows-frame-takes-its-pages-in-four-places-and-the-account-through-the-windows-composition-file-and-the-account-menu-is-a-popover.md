# ADR-0049: The window's frame takes its pages in four places, and the account, through the window's composition file, and the account menu is a popover

## Context

`navigation` holds the window's frame around every screen: the sidebar, what opens from it, and how the screens connect. ARCH-12 has what an area adds to the window's frame, such as a page and its entry in the sidebar, reach `navigation` through the window's composition file, so that `navigation` names no area whose pages it shows, and ARCH-11 lets `navigation` use `shell`, `startup` and `components` alone. The window's frame shows what other areas hold: the workspace's control with its switcher, which is `workspaces`', the person's name and address, which `profile` holds, and the sign-out, which is `sign_in`'s (SIGN_IN-022).

The boards fix where the pages stand. `Nav-03-Sidebar.dc.html` draws a fork's own pages in a section above `Workspace`, with no label and the name "The fork's own pages", the workspace's pages under `Workspace`, named "This workspace", `All workspaces` under `Superadmin`, named "Every workspace", below a spacer, and the Account sidebar, with `Back to Acme` and the section `Account`. `Nav-03-Sidebar.dc.html` and `Nav-05-Screens.dc.html` say that a workspace opens on its first page, and Account on Profile.

`Nav-04-Menus.dc.html` draws the account menu, which its control's `aria-haspopup` calls a menu, with a choice of three themes, the design's segmented control, among its rows, beside the person's name and address, `Account`, `Sign out`, and the running version as words that are no control.

Two things were open:

- **How a page reaches the window's frame,** and whose words the sections' labels and the entries are.
- **What the account menu is:** a menu, whose rows are items, or a popover that holds the controls that the board draws.

## Decision

- **The composition file gives the window's frame its pages, each in one of four places:** `own`, a product's own pages, `workspace`, the workspace's, `everyWorkspace`, those of every workspace, and `account`, the Account sidebar's. A page comes with a key that tells it from the others, the icon of its entry, the words of its entry, which are its area's words (UI-03), and the page itself, which draws its title. The composition file gives only the pages that the person may open (UI-04). The words of the four places' sections, of the Account sidebar and of the account menu are `navigation`'s, from the boards. The window's frame opens on the first page of the sidebar, and on the first of the Account sidebar each time it shows, and `Back to` shows the page that was open before, where the window's frame is given it then, and otherwise the first page.
- **The composition file gives the window's frame what other areas hold:** the workspace's control, as it is drawn, the workspace's name, which `Back to` names, the person's name and address, the sign-out, as a function that settles once the sign-out has ended, and the action beside the account's control, such as the bell, where there is one, as it is drawn. The window's frame asks the shell itself for the version that runs, and for the update that is ready, whose restart it asks the shell for, and keeps the theme and the folded sidebar through the shell, which `navigation` may use. It asks `startup` itself whether `startup` reconnects the stream (ADR-0050).
- **The account menu is a popover,** a dialog that holds the board's rows: the name and the address, `Account` and `Sign out` as buttons, the choice of the theme as the segmented control in a group named `Theme`, and the version as words. Focus starts on `Account`, as `Desk-02-Keyboard.dc.html` has a popover's focus start on its first row, and Tab walks its controls.

The other designs:

- **Each page names its place by a section that the composition file makes,** with the section's words. The composition file holds no words (UI-03), so each section's words would be an area's, and the label `Superadmin` would be `superadmin`'s. A product that takes `superadmin` out would leave the section's words with it, but the places that the boards draw would then be in no one area, and their order, which the boards fix, in the composition file.
- **The account menu as React Aria's menu,** with the theme as three items that choose one, as a menu's rows can. ↑ and ↓ would walk it, but its theme would be three rows in place of the board's segmented control, and the board's name and address, and its version, which are no items, would stand outside the menu in its popover.
- **The window's frame reads the version, the account and the sign-out from the areas,** through the composition file at the window's start, into state of `navigation`'s own. The composition file draws the window's frame from what the areas hold as they change, such as a name that the person changed, so it gives them as they are.
- **The composition file gives the window's frame the update that is ready,** as it gives it the account. `shell` alone holds the update, and ARCH-11 lets `navigation` use `shell`, so the composition file would only pass on a value that joins no two areas.

## Consequences

- `navigation`'s spec states the window's frame's sections, the page that is open, the folded sidebar, the account menu and the Account sidebar (NAVIGATION-003 to NAVIGATION-009), and the line of an update that is ready (NAVIGATION-010 to NAVIGATION-014), with the words of each.
- The shell answers the window the version that runs (SHELL-075), keeps a choice that the window sends it (SHELL-074), and gives the window the update that is ready, with the restart and the toast where it fails (SHELL-076).
- A product adds a page by giving it to the window's frame in its place through the composition file, with no change to `navigation`. A place that no board draws, such as a second section of a product's own, is a change of `navigation`.
- The account's control says that it opens a dialog, by `aria-haspopup`, where the board writes `menu`, which the window's frame gives it, since HeroUI's trigger of a popover gives none.

## Status

Accepted.

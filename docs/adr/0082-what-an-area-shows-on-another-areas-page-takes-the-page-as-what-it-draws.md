# ADR-0082: What an area shows on another area's page takes the page as what it draws

## Context

The boards draw parts of `invitations` on the pages of two other areas. The page Members, of `members`, has the tab Invitations, with a count that stands also while the other tab shows, and the button `Invite people`, whose dialog opens over either tab. No workspace, of `workspaces`, lists the person's invitations, and its line names them. Neither area may use `invitations` (ARCH-11), so each part reaches the page through the window's composition file (ARCH-12).

Each part holds something of the API's while the page shows, and no longer: how many invitations of the workspace wait, with the dialog and its request, and the person's own invitations, as a list. And each page follows what the part holds: it draws its tabs where there is a second one, and its line by whether an invitation waits.

What the window's composition file gave an area before is a page for the window's frame, which a hook gives, an element such as the workspace's control, or a dialog that the area opens. `Drawn`, in which the file calls the hooks of the pages, is drawn while any page shows.

## Decision

- **The area gives a component that takes the page as its `children`, a function of what the page needs:** `BesideMembers` gives the tab, with its words, its count and what it shows, and the button. `OnNoWorkspace` gives whether it reads, the line, and the list. The page's area draws itself inside the component that it is given.
- **The page's area declares the form of what it is given,** and the other area the same form of what it gives. The compiler holds the two to each other in the composition file, and neither names the other.
- **What outlives the page is held around the window's frame,** by `HeldInvitations`, which the composition file draws there: each change of an invitation's role, each sending of one again and each answer of the person's to one of their own that is under way, and what became of such an answer, since the page can go and come back before the API answers, and how many invitations the bell counts, which an answer on No workspace changes too. A cancellation is held by its confirmation, over which nothing else can be pressed. It reads nothing but that count, which the window's frame shows on every page.
- **A page that is given none is the page alone,** so a product that deletes `invitations` deletes its lines in `src/main.ts`, and of `members` and `workspaces` only what they hold for it alone, such as the opening of a workspace by its ID (WORKSPACES-057, CODE-13).

The other designs:

- **A hook of `invitations` that the composition file calls, and whose result it gives the page.** What the hook holds would be read while any page of the window's frame shows, since the file calls it there, and the count of a workspace's invitations would be asked for on every page.
- **A hook that the page's area is given, and calls.** React asks that a component call the same hooks at each drawing, which nothing would hold of a function that comes from outside.
- **Two elements, the tab's and the button's, each of which holds what it needs.** The count, the list and the dialog share what an answer says of an invitation, which the two would then pass to each other past the page.
- **All of the state in a part of the window around the frame,** as the open workspace is held. It would read the lists while no page shows them, as the first design does.

## Consequences

- What each part holds comes and goes with the page, and survives a change of the tab. The tab's list is held by what the tab shows, and is read again each time that the tab is chosen (INVITATIONS-004).
- A page that several areas add to would nest one such component in another, or take a list of them. No board draws one.

## Status

Accepted.

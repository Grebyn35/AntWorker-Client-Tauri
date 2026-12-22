# Members

## Purpose

Members ([the plan](../plan.md#the-areas)): who belongs to a workspace, and at which role. This spec covers what is built of the area: the page Members of the open workspace, with the list of its members, a page at a time, with a search and a filter by role. What the person may change of a member is not built yet, so the page is read only.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/workspaces/{workspace_id}/members` | MEMBERS-001, MEMBERS-002, MEMBERS-004 to MEMBERS-009 |

## Boards

| Board | Behaviors |
|---|---|
| `App-01-Members.dc.html` | MEMBERS-002: the title, the table `Members` with its columns `Name`, `Email`, `Role` and `Joined`, and a row of each member, with `You` beside the person's own name. MEMBERS-003: the initials. MEMBERS-005: `Load more`. MEMBERS-006: the search field `Search members`. MEMBERS-007: the role filter, `All`, `Owner`, `Admin` and `Member`. Its role menus, the rows' menus, the tabs and `Invite people` are not built yet |
| `App-02-Members-states.dc.html` | MEMBERS-002: "As a member", "The same list, read only: no role menus and no row menus". MEMBERS-004: "Loading" and "Could not load". MEMBERS-005: "More to load", "Loading more" and "Couldn't load more". MEMBERS-006: "Searching". MEMBERS-008: "Nothing matches the search". Its states "As an admin" and "The two menus, open" are not built yet |
| `App-04-Invitations-states.dc.html` | MEMBERS-002: "Fork without invitations", where "Members has no tabs at all, and no Invite people" |
| `App-08-Audit-log-states.dc.html` | MEMBERS-008: "Nothing matches the filters", from which the owner's words of a role that nobody has are taken, as the Design says |
| `Nav-05-Screens.dc.html` | MEMBERS-001: Members, in "This workspace", only with `members.read` |
| `Nav-01-Map.dc.html`, `Nav-03-Sidebar.dc.html` | MEMBERS-001: the entry `Members` of the section `Workspace`, with its icon |
| `Flow-04-Members.dc.html` | MEMBERS-002: "Who is in a workspace, and at which role", by `GET …/members`. Its changes of a member and its live rows are not built yet |
| `Inv-08-Members.dc.html` | MEMBERS-002: "Lists the members: name, email, role and the day they joined". MEMBERS-006 and MEMBERS-007: "Member list, with search and a role filter" |
| `Motion-02-Moments.dc.html` | Design: "Loading becomes content" |
| `Dlg-11-Pages-that-load.dc.html` | A general board, through UI-08: MEMBERS-004: the title and the bars while the page loads, when "nothing can be pressed" |

## Behaviors

### The page

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| MEMBERS-001 | The window's composition file gives the window's frame the page Members, whose entry `Members` stands in the section `Workspace` (NAVIGATION-003), while a workspace is open in which the person may send `GET /v1/workspaces/{workspace_id}/members` (WORKSPACES-024). Where they may not, and where they are in no workspace, it gives the window's frame no such page, and the area reads no member | ARCH-12, UI-04 | `members_001_` |
| MEMBERS-009 | Where another workspace opens, the page shows the members of that one, which it reads as MEMBERS-002 says, with the search field empty and `All` chosen, and the pictures of the members of the workspace that was open go, as SHELL-099 says | ARCH-13 | `members_009_` |

### The list

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| MEMBERS-002 | The page shows its title, `Members`, over the table `Members`, of the columns `Name`, `Email`, `Role` and `Joined`, of the open workspace's members, which it reads as SHELL-092 says: `GET /v1/workspaces/{workspace_id}/members` with `limit` 50. Each member of the answer of 200 is a row, in the answer's order, of their name, their email address, their role, as `Owner`, `Admin` or `Member`, and the day that they joined, as `formatDate` writes a date (COMPONENTS-003). `You` stands beside the name in the row of the session's user, and in no other | UI-02, UI-03, UI-12 | `members_002_` |
| MEMBERS-003 | A member's row shows the picture of their `avatar_url`, which `shell` asks for by its path, `GET /v1/public/avatars/{avatar_id}` (SHELL-086, SHELL-088), once the window holds it drawn, and the initials of their name (COMPONENTS-038) until then, where the window couldn't draw it, and where they have no `avatar_url` | UI-02, ADR-0057 | `members_003_` |
| MEMBERS-004 | While the list's place shows the bars of SHELL-092, it shows a table named `Members, loading`, of the same columns, of three rows of still bars, whose row headers a screen reader hears as `Loading`, and still bars stand in the place of the search field and of the role filter. Where a read of the first page ends with a failure (SHELL-092, SHELL-096), the list's place shows the note of SHELL-069, `Couldn't load the members`, under the search field and the role filter | UI-08, UI-11, ARCH-05 | `members_004_` |
| MEMBERS-005 | The list's foot, `Load more` and what SHELL-093 and SHELL-094 have it show, stands under the rows. Each next page is read with `limit` 50, the `cursor` of the page before it, and the `search` and the `role` that the first page was read with. Where the list has no next page, the table has no foot | UI-08 | `members_005_` |
| MEMBERS-006 | A change of the words of the search field, `Search members`, searches the list, as SHELL-095 says, with `search` of the field's words, or with no `search` where the field is empty. `Searching` stands beside the role filter | UI-08, UI-13 | `members_006_` |
| MEMBERS-007 | The role filter, a group named `Role` beside the search field, offers `All`, `Owner`, `Admin` and `Member`, of which `All` is chosen as the page shows. A choice of another than the one chosen filters the list, as SHELL-098 says, with `role` of the role, or with no `role` for `All`. A press of the one that is chosen reads nothing | UI-02, UI-08 | `members_007_` |
| MEMBERS-008 | Where the list was read to its last page and holds no member, its place shows what SHELL-097 has it show, with the title `No members match “zoe”`, where `zoe` stands for the words of the search that it was read with, whichever role is chosen. Where it was read with a role and no search, it shows `Nothing matches this filter`, with the line `Choose another role, or clear the filter.` and the button `Clear filter`, whose press chooses `All`. The press of `Clear search`, which empties the search field, and of `Clear filter` puts focus on the search field. Where the list was read with neither, or its last page read has a next one, the table shows no row, over its foot | UI-03, UI-08, UI-10 | `members_008_` |

## Design

**The page** is in `src/members/page.tsx`. `useMembersPage` gives the window's composition file the page and its entry, as `navigation`'s `Page`, or none, by the open workspace of `workspaces` and its answer to whether the person may read the members. The page is drawn anew for each workspace, by the workspace's ID as React's `key`, so that its list, its search and its role go with the workspace that they were of (ARCH-13), and stands in `shell`'s `PicturesWithin`, with which the pictures of its members go. The window's frame draws the page of its open entry alone, so the list is read again where the person comes back to the page from another.

**The list** is read by `shell`'s `useList` (the `shell` spec's Design, The pages of a list), whose filter is the role. The page of 50 is the contract's default for `limit`, which the page sends.

**The table** is in `src/members/table.tsx`: the components' `Table`, whose rows are 35 pixels high at least, with four columns: the role's and the day's at the boards' 150 and 130 pixels, or at 22% and 19% of the table where that is less, and the name's and the email address's, which share the rest. Where the page is so narrow that a name and an address would have less than 110 pixels each, the table scrolls sideways inside its card. The boards' fifth column holds the rows' menus, and comes with them. A name and an address that their column doesn't hold wrap, where the boards cut a name with an ellipsis, since the owner chose that a page that is narrower than the boards draw wraps its words (the `navigation` spec's Design). The words of a row are the kit's type for tables, with the email address and the day in `ink-2`. `You` is the components' chip, which stands under the name where the column holds no room beside it.

**The search field and the role filter** stand in one row over the table, which wraps where the page is narrow: the components' search field, 280 pixels wide, and the segmented control, whose options are the roles' words. Neither takes focus as the page opens, since focus stays on the sidebar's entry (`Desk-02-Keyboard.dc.html`). While the page loads, two bars of their sizes stand in their place, so that nothing on the page can be pressed (UI-08).

**A role that nobody has** is drawn by no board of the area. `App-08-Audit-log-states.dc.html` draws a list that its filters leave empty, with `Nothing matches these filters` and `Clear filters`, and the owner chose those words for the one filter of this list, with the line `Choose another role, or clear the filter.` (ADR-0007). Its icon is the page's, as the icon of the audit log's state is the audit log's.

**Loading becomes content** with the motion class `motion-fade-in`, on what takes the bars' place (`Motion-02-Moments.dc.html`, UI-09). A search and a choice of the filter change the rows at once, as the same board has it.

## Open design questions

None.

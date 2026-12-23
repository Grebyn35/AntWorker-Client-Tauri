# Members

## Purpose

Members ([the plan](../plan.md#the-areas)): who belongs to a workspace, and at which role. This spec covers what is built of the area: the page Members of the open workspace, with the list of its members, a page at a time, with a search and a filter by role, which changes as the stream's frames arrive. What the person may change of a member is not built yet, so the page is read only.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/workspaces/{workspace_id}/members` | MEMBERS-001, MEMBERS-002, MEMBERS-004 to MEMBERS-009, MEMBERS-014 to MEMBERS-016 |
| `GET /v1/workspaces/{workspace_id}/members/{user_id}` | MEMBERS-010, MEMBERS-012, MEMBERS-013, MEMBERS-014, MEMBERS-016 |

| Frame | Behaviors |
|---|---|
| `member.joined` | MEMBERS-010, MEMBERS-011, MEMBERS-013, MEMBERS-014, MEMBERS-016, MEMBERS-017 |
| `member.left` | MEMBERS-011, MEMBERS-013, MEMBERS-014, MEMBERS-016, MEMBERS-017 |
| `member.removed` | MEMBERS-011, MEMBERS-013, MEMBERS-014, MEMBERS-016, MEMBERS-017 |
| `member.role_changed` | MEMBERS-012, MEMBERS-013, MEMBERS-014, MEMBERS-016, MEMBERS-017 |
| `member.updated` | MEMBERS-013, MEMBERS-014, MEMBERS-016, MEMBERS-017 |

## Boards

| Board | Behaviors |
|---|---|
| `App-01-Members.dc.html` | MEMBERS-002: the title, the table `Members` with its columns `Name`, `Email`, `Role` and `Joined`, and a row of each member, with `You` beside the person's own name. MEMBERS-003: the initials. MEMBERS-005: `Load more`. MEMBERS-006: the search field `Search members`. MEMBERS-007: the role filter, `All`, `Owner`, `Admin` and `Member`. Its role menus, the rows' menus, the tabs and `Invite people` are not built yet |
| `App-02-Members-states.dc.html` | MEMBERS-002: "As a member", "The same list, read only: no role menus and no row menus". MEMBERS-004: "Loading" and "Could not load". MEMBERS-005: "More to load", "Loading more" and "Couldn't load more". MEMBERS-006: "Searching". MEMBERS-008: "Nothing matches the search". MEMBERS-010 and MEMBERS-014: "A row that arrives live shows only if it matches". Its states "As an admin" and "The two menus, open" are not built yet |
| `App-04-Invitations-states.dc.html` | MEMBERS-002: "Fork without invitations", where "Members has no tabs at all, and no Invite people" |
| `App-08-Audit-log-states.dc.html` | MEMBERS-008: "Nothing matches the filters", from which the owner's words of a role that nobody has are taken, as the Design says |
| `Nav-05-Screens.dc.html` | MEMBERS-001: Members, in "This workspace", only with `members.read` |
| `Nav-01-Map.dc.html`, `Nav-03-Sidebar.dc.html` | MEMBERS-001: the entry `Members` of the section `Workspace`, with its icon |
| `Flow-04-Members.dc.html` | MEMBERS-002: "Who is in a workspace, and at which role", by `GET …/members`. MEMBERS-010 to MEMBERS-013: "A row appears, changes or leaves as it happens. No reload and no banner", and "The list itself is the news". Its changes of a member by the person are not built yet |
| `Inv-08-Members.dc.html` | MEMBERS-002: "Lists the members: name, email, role and the day they joined". MEMBERS-006 and MEMBERS-007: "Member list, with search and a role filter". MEMBERS-010 to MEMBERS-013: the five frames, and `GET …/members/{user_id}`, which "Re-reads one row on its event" |
| `Desk-02-Keyboard.dc.html` | MEMBERS-004: "Focus comes back", to the `Try again` of a note that shows again, and otherwise "to the first control of its list", the search field. MEMBERS-008: the same, to the search field, once the button that cleared the search or the filter has gone |
| `Motion-02-Moments.dc.html` | MEMBERS-011: "A row leaves", which "fades, then the gap closes", and with reduced motion "is gone at once". Design: "A row arrives while you watch", "A value changes in place" and "Loading becomes content" |
| `Motion-03-Workspace-live.dc.html` | MEMBERS-010 and MEMBERS-011: "Someone joins", whose row comes, and a row that goes, with "Reduce motion" too. MEMBERS-007 and MEMBERS-009: "the role filter", with `All` chosen again as another workspace opens. Its rows' menus, `Remove` and the tabs are not built yet, and the search of the switcher is not this spec's |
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
| MEMBERS-004 | While the list's place shows the bars of SHELL-092, it shows a table named `Members, loading`, of the same columns, of three rows of still bars, whose row headers a screen reader hears as `Loading`, and still bars stand in the place of the search field and of the role filter. Where a read of the first page ends with a failure, the list's place shows the note of SHELL-069, `Couldn't load the members`, under the search field and the role filter, but where SHELL-096 keeps the rows that showed. The focus that its `Try again` held goes on as SHELL-102 and SHELL-103 say | UI-08, UI-10, UI-11, ARCH-05 | `members_004_` |
| MEMBERS-005 | The list's foot, `Load more` and what SHELL-093 and SHELL-094 have it show, stands under the rows. Each next page is read with `limit` 50, the `cursor` of the page before it, and the `search` and the `role` that the first page was read with. Where the list has no next page, the table has no foot, and the focus that the foot's button held goes on as SHELL-101 says, such as to the row of the first member that the last page added | UI-08, UI-10 | `members_005_` |
| MEMBERS-006 | A change of the words of the search field, `Search members`, searches the list, as SHELL-095 says, with `search` of the field's words, or with no `search` where the field is empty. `Searching` stands beside the role filter | UI-08, UI-13 | `members_006_` |
| MEMBERS-007 | The role filter, a group named `Role` beside the search field, offers `All`, `Owner`, `Admin` and `Member`, of which `All` is chosen as the page shows. A choice of another than the one chosen filters the list, as SHELL-098 says, with `role` of the role, or with no `role` for `All`. A press of the one that is chosen reads nothing | UI-02, UI-08 | `members_007_` |
| MEMBERS-008 | Where the list was read to its last page and holds no member, its place shows what SHELL-097 has it show, with the title `No members match “zoe”`, where `zoe` stands for the words of the search that it was read with, whichever role is chosen. Where it was read with a role and no search, it shows `Nothing matches this filter`, with the line `Choose another role, or clear the filter.` and the button `Clear filter`, whose press chooses `All`, and a screen reader hears the title and the line as they show, as a status. The press of `Clear search`, which empties the search field, and of `Clear filter` puts focus on the search field. Where the list was read with neither, the table shows no row, and where the last page that it read has a next one, it shows none over its foot, whatever the list was read with | UI-03, UI-08, UI-10 | `members_008_` |

### The live rows

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| MEMBERS-010 | Where a frame `member.joined` comes, the area reads the member that it names, `GET /v1/workspaces/{workspace_id}/members/{user_id}`, and the list shows a row of them, by when they joined, over the rows of those who joined before or at the same time. While the list has a next page, the row shows only where they joined no earlier than the last member that the pages read held, since the read of the next page gives the others. Where the filter chose a role, the row shows only where it is theirs. Where the read ends with a failure, of any kind that ARCH-05 names, nothing is said, and the rows stay as they were, but for a row that shows the member where it is refused with `workspaces.member_not_found`, which goes, as MEMBERS-013 says | ARCH-05, ARCH-13 | `members_010_` |
| MEMBERS-011 | Where a frame `member.left` or `member.removed` comes, the row of the member that it names goes, once it has faded for 400 milliseconds, or at once while the system's setting that reduces motion is on, with no request. A next page that comes meanwhile, and another frame that says the same, change nothing of that, and the answer of a first page takes the place of the row at once. Where the member joins again meanwhile, their new row shows, and stays | ARCH-13, UI-09 | `members_011_` |
| MEMBERS-012 | Where a frame `member.role_changed` comes, the row of the member that it names shows its role, and where a frame `workspace.transferred` comes, the row of the new owner `Owner` and of the one before `Admin`, with no request. Where the filter chose a role, the row of a member who holds another then goes, as MEMBERS-011 has a row go, and a member who comes to hold the chosen one, and whom no row shows, is read, and their row comes, as MEMBERS-010 says, and while a page of the list is read, as MEMBERS-016 says | ARCH-13 | `members_012_` |
| MEMBERS-013 | Where a frame `member.updated` comes, the area reads the member that it names again where a row shows them, and the row shows the name, the email address, the picture and the role that the answer of 200 holds, in its place, or, where the answer has them joined at another time, by when they joined, as MEMBERS-010 says. Where the read is refused with `workspaces.member_not_found`, the row goes, as MEMBERS-011 has a row go, and after any other failure it stays as it was. One read of a member is under way at a time: where a frame that names them comes during it and asks for one, whether a row shows them yet or not, its answer is dropped, and the member is read once more. A role that a frame gave the member during the read holds over its answer, and a member who left during it stays gone. Once the page went, no member is read | ARCH-05, ARCH-13 | `members_013_` |
| MEMBERS-014 | While the search field holds words, a frame that has a member read (MEMBERS-010, MEMBERS-012, MEMBERS-013), and one `member.updated` of a member whom no row shows, have the list read its first page again with them instead, as SHELL-096 says. A row that shows changes its role, or goes, with no request, as without a search. Where a read of a member that was sent before the search ends once the list was read with it, no row comes of a member whom the search didn't find | ARCH-13, UI-13 | `members_014_` |
| MEMBERS-015 | Where a frame `stream.opened` says that the stream's replay was cut short, as its `truncated` is `true`, the list reads its first page again, as SHELL-096 says. One whose `truncated` is `false` has it read nothing | ARCH-13 | `members_015_` |
| MEMBERS-016 | Where frames come while a page of the list is read, its answer shows with what they say: without a member who left, with the role that a member was given, with a member who joined, also again after they left, or came to hold the role of the filter, by when they joined, and with a member whose record changed as the read of them answers, whether a row showed them or not. An answer to a read of a page that was sent after a frame came holds over what the frame said, and over what a read of the member that was sent before it answers, whichever of the two answers comes first, and also once a later frame gives the member a role. The list shows one row of each member, of what the later page holds where two pages hold them. Where the note shows and no page is read, a frame that names a member has the area read nothing | ARCH-13, ADR-0061 | `members_016_` |
| MEMBERS-017 | A frame that names another workspace than the open one changes nothing, and has the area read nothing. The IDs of a workspace and of a member are the same whatever the case of their letters | ARCH-13 | `members_017_` |

## Design

**The page** is in `src/members/page.tsx`. `useMembersPage` gives the window's composition file the page and its entry, as `navigation`'s `Page`, or none, by the open workspace of `workspaces` and its answer to whether the person may read the members. The page is drawn anew for each workspace, by the workspace's ID as React's `key`, so that its list, its search and its role go with the workspace that they were of (ARCH-13), and stands in `shell`'s `PicturesWithin`, with which the pictures of its members go. The window's frame draws the page of its open entry alone, so the list is read again where the person comes back to the page from another.

**The list** is read by `shell`'s `useList` (the `shell` spec's Design, The pages of a list), whose filter is the role. The page of 50 is the contract's default for `limit`, which the page sends.

**The table** is in `src/members/table.tsx`: the components' `Table`, whose rows are 35 pixels high at least, with four columns: the role's and the day's at the boards' 150 and 130 pixels, or at 22% and 19% of the table where that is less, and the name's and the email address's, which share the rest. Where the page is so narrow that a name and an address would have less than 110 pixels each, the table scrolls sideways inside its card. The boards' fifth column holds the rows' menus, and comes with them. A name and an address that their column doesn't hold wrap, where the boards cut a name with an ellipsis, since the owner chose that a page that is narrower than the boards draw wraps its words (the `navigation` spec's Design). The words of a row are the kit's type for tables, with the email address and the day in `ink-2`. `You` is the components' chip, which stands under the name where the column holds no room beside it.

**The search field and the role filter** stand in one row over the table, which wraps where the page is narrow: the components' search field, 280 pixels wide, and the segmented control, whose options are the roles' words. Neither takes focus as the page opens, since focus stays on the sidebar's entry (`Desk-02-Keyboard.dc.html`). While the page loads, two bars of their sizes stand in their place, so that nothing on the page can be pressed (UI-08).

**The live rows** (ADR-0061) are in `src/members/live.ts`. `Live` reads the pages of the list and the members that the frames ask for, and gives each frame that says that a member left, or that gives a member a role, a number as it comes, and each read one as it is sent, since its answer may be older than each such frame that comes after that. A frame that says that a member joined or changed has no number of its own, but the one of the read that it asks for. What a row shows is what the answer of the highest number holds, a page's or a read of the member, with the role and the leaving that a frame of a higher number gave, whatever the order in which the answers come (`shell`'s `useList` has the area make the rows as a page comes, SHELL-100). It holds, too, down to which time of joining the pages read go, which says whether a member who comes stands on one of them, also once the last row went. `workspace.transferred` changes two roles, which its two IDs give, whichever frames of a role come with it. What is held so of a member is kept while the page is drawn, one entry for each member whom a page held, whom the area read, or of whom a frame said that they left or gave them a role.

**How the rows move** is `Motion-02-Moments.dc.html`'s, through the kit's motion classes (UI-09). A row that comes takes `motion-row-in`, and one that goes `motion-row-out`, each for the 400 milliseconds that the kit's README of the table gives a row to go, also where more is said of a member whose row is coming. A name, an address and a role that change fade in, by `motion-fade-in`, and not as the row is first drawn. A row of an answer of the list's, as after a search, comes and goes at once.

**A role that nobody has** is drawn by no board of the area. `App-08-Audit-log-states.dc.html` draws a list that its filters leave empty, with `Nothing matches these filters` and `Clear filters`, and the owner chose those words for the one filter of this list, with the line `Choose another role, or clear the filter.` (ADR-0007). Its icon is the page's, as the icon of the audit log's state is the audit log's.

**Loading becomes content** with the motion class `motion-fade-in`, on what takes the bars' place (`Motion-02-Moments.dc.html`, UI-09). A search and a choice of the filter change the rows at once, as the same board has it.

## Open design questions

None.

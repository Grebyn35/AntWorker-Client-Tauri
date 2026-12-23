# ADR-0060: The pages of every list are read by one hook of shell, to which an area gives its operation

## Context

`App-02-Members-states.dc.html` says that "Every list in the app loads, fails and comes up empty the same way", which UI-08 holds every list to, and `Desk-03-Built-from.dc.html` names nine lists. The copy of the contract gives a page of a list in one form, its items with a `next_cursor`, takes `limit` and `cursor` for each, and takes `search` on 8 of them.

What held before this decision:

- `workspaces`' switcher, the first list that the client built, read its pages by itself, in 245 lines of its own directory. Most of them say which answer counts: the answer of an older search, and of a next page that follows one, is dropped, a frame's read that fails keeps the rows that showed, and `Load more` waits after a refusal that asks it to. The `workspaces` spec stated each of these of the switcher.
- UI-13 has every list wait 300 milliseconds after a change of its search field, and the switcher held that wait by itself.
- The list of a workspace's members, the second list, needs each of those again, and so does each list that the seventh step builds.

Open was whether each area reads the pages of its lists by itself, or through one part that they share, and where that part lives.

## Decision

- **One hook of `shell`'s part of the window, `useList`, reads the pages of every list.** An area gives it a function that reads a page, which names the area's operation, so the hook names none. It holds what the list shows, which answers count, the wait of the search, and the wait of `Load more`.
- **The parts that every list draws alike are `shell`'s too,** with their words: the foot, with `Load more` and `Couldn't load more.`, the status `Searching`, and what stands in the list's place where a search finds nothing, but for its title.
- **The `shell` spec states how the pages are read, once** (SHELL-092 to SHELL-098 and SHELL-100), and `shell`'s window tests prove it on a list of their own. An area's spec cites those behaviors.
- **What a list shows stays its area's:** its rows, its bars, the titles of its note and of its search that finds nothing, and when a frame has it read again. The area's spec states them, and the area's tests prove them.

`shell` holds them, and not `components`, since they stand on the bridge's failures, the wait after a refusal and its line, which are `shell`'s, and `components` may use no area (ARCH-11).

The other designs:

- **Each area reads its lists' pages by itself,** with the wait of the search alone shared. Each of the lists would hold the numbering of its reads again, and a defect of it would be fixed in each, in the template and in every product.
- **A component of `components` that draws a whole list,** its table with it. The switcher's list is a list box in a popover and the members' a table in a page, so the component would take most of what differs as properties.

## Consequences

- An area that builds a list writes its rows, its words and its function that reads a page.
- A change of how a list's pages are read, such as of the wait, changes every list, in one place, with one set of tests.
- WORKSPACES-006, WORKSPACES-007, WORKSPACES-009, WORKSPACES-010 and WORKSPACES-019 cite `shell`'s behaviors, and the `workspaces` spec's own behavior of the failures of `Load more` is retired, since SHELL-094 states them.
- The foundation's table in the architecture names the part.

## Status

Accepted.

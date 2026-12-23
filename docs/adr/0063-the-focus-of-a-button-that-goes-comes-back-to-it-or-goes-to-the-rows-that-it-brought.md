# ADR-0063: The focus of a button that goes comes back to it, or goes to the rows that it brought

## Context

UI-10 has focus be where the person acts next. Two buttons that every list draws go at their own press: `Load more`, once the last page came, and the `Try again` of the note of what couldn't be read, which the still bars take the place of. So do the `Try again` of a page's note and that of the start-up screen's panel. Nothing took the focus that such a button held, so the page's body did.

`Desk-02-Keyboard.dc.html` answers for what opens over the page: "Closing a dialog, menu or popover returns focus to what opened it. When that has gone, as a removed row has, focus goes to the first control of its list." It says nothing of a button that brings what the person asked for.

The first control of a list is its search field. `Desk-01-Window.dc.html` has a page scroll "as one inside the white panel: title, filters and list together", and a list that has a next page shows at least a page of rows. In Chromium, on the page Members with 62 members in a window of 1280 by 800, the page was scrolled by 1,221 pixels where `Load more` was in sight. Focus on the search field brought it back to its top, with the 12 rows that the press had brought out of sight.

## Decision

- **Where `Load more` goes, focus goes to the first row that the page added.** The owner chose so. The list stays where it is, and the arrow keys go on from the row.
- **Where a `Try again` goes and shows again, focus comes back to it,** and where a note takes the place of another button that was pressed, such as `Accept and continue`, its `Try again` takes the focus of that button, but for a list's note that takes the place of `Load more`, whose focus goes to the list's search field. Where the `Try again` that goes is a list's, and doesn't show again, or the list shows its search field while it reads, focus goes to the search field: a list whose first page couldn't be read has no rows, so the field is in sight.
- **While a page or a list reads, and shows no control that takes focus, focus waits,** and is given to the first of these that shows. Focus that the person has put elsewhere meanwhile stays there, and a dialog that opened over the page or the list meanwhile, such as Confirm it's you, leaves it waiting as it closes.

The mechanism is one of `shell`'s, which the areas that draw the buttons use.

The other designs:

- **The search field for `Load more` too,** by the board's words on a menu that closes. It takes the person away from the rows that they asked for, as measured above.
- **The search field with no scroll of the page.** The person's focus would stand out of sight, and the next Tab would take the page to its top.
- **`Load more` left in its place, as a button that takes no press.** Every list would end with a button that does nothing.

## Consequences

- An area that draws a list gives `useListFocus` its search field, and draws the ref that it gets on the row that `useList` names. An area that draws the note on a page gives it what `useLostFocus` holds. The type checker asks each for what the note and the foot take. That the row has the ref, each list's own test shows.
- While Accept terms or Set up authenticator reads again after a press of its note's `Try again`, no control of the screen holds focus: the page's body does, or Confirm it's you where the API asks for the proof.
- A `Try again` that shows again and waits after a refusal of `request.rate_limited` takes the focus back, since a button that waits holds focus (ADR-0066).

## Status

Accepted.

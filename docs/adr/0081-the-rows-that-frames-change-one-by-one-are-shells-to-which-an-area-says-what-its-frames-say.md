# ADR-0081: The rows that frames change one by one are shell's, to which an area says what its frames say

## Context

A list whose rows change one by one, as the stream's frames arrive, has to settle which of several answers and frames is the newest (ADR-0061). `members` was the first area with such a list, and held that in a class of 283 lines. Two passes of the review of that code found four defects of it one at a time, each an order of answers and frames that no test had, and a program that plays random orders against a small model found the same four.

`invitations` is the second such list: the frames of a workspace's invitations name one by its ID, and the API reads one by itself, as it does a member. Its items change too, by a new role, a new inviter and a later end. What differs from the members' is the operations, the frames, the time that orders the list, and that the person changes an item from its row, whose answer then holds something of it too.

A person's own invitations are a third list, with frames that name one by its ID, but no operation that reads one.

Two areas hold live rows by simpler code of their own. A file, of `file_list`, never changes, and a session, of `security`, neither changes nor can be read by itself. None of either comes back once it is gone. So neither needs to settle which of two answers is the newer.

Open was where the code stands that the members and the invitations need alike, and whether the two simpler lists take it too.

## Decision

- **`shell` holds the rows that change one by one,** as `useLiveList` and `LiveRows`, beside `useList`, which reads the pages (ADR-0060). An area gives the read of a page, the read of one item where the API has one, the code that says that there is none, the time that orders the list, and what its filter holds.
- **The area reads its own frames, and says what each says of an item:** that it came, that it changed, that it is gone, or what it is now. So the code of the rows names no frame, each of which reaches an area through `startup`, which `shell` may not use, and each area's code reads as the list of its frames.
- **The answer to the person's own change counts from when its request was sent,** as an answer to a read does. Each change has a frame of its own, which has the item read again, so an answer that is older than another's change doesn't stay.
- **Where no operation reads one item, the list reads its first page again** for one that came or changed, as it does while a search holds.
- **`file_list` and `security` keep their own rows.** A file's row takes the place of its upload's, and a session's tells whether the account is signed in elsewhere, which the shared code would have to hold for one list each.

The other designs:

- **Each area holds a copy.** A defect of the one would be there to find in the other, in an order of events that took two reviews and a model to see.
- **The area gives `shell` the names of its frames, with what reads one,** as `file_list` takes its two. A frame of `members` changes two members at once, and another gives a role that decides whether the member is read, so the names would need a language of their own.
- **Every list whose rows come and go on one code,** those of `file_list` and `security` too. It would take cases that one list has alone, and a file's list and a session's gain nothing from the numbers.

## Consequences

- The behaviors of the rows are `shell`'s, SHELL-154 to SHELL-159, which the specs of `members` and `invitations` cite. The tests of `members` prove most parts of them, through its list.
- The model in random orders is run over one piece of code, for each list that stands on it.
- A product's own list whose rows change gives `useLiveList` its operations, says what each of its frames says of an item, and settles nothing itself.

## Status

Proposed.

# ADR-0078: The page of a log's entries is an area of its own, to which the areas that draw one give their reads and their words

## Context

Two areas show a person the entries of an audit log: `workspaces`, those of a workspace (`App-07-Audit-log.dc.html`), and `your_data`, those of the person's own, the page Activity (`Acct-11-Activity.dc.html`), of which `Acct-12-Activity-states.dc.html` says that "It works like a workspace's audit log." ADR-0073 has the working session of the first of them weigh whether the page goes the way of the list of files, which is an area of its own, `file_list`. `workspaces` is the first, and ARCH-11 lets neither of the two use the other.

What the copy of the contract and the boards give the two:

- **Alike:** `GET /v1/workspaces/{workspace_id}/audit-entries` and `GET /v1/users/me/audit-entries` take the same query, and answer the same `LoggedEntry`. The boards draw the same table, with the columns of when, of what happened and of the client, the same row that opens on everything that the entry holds, the same filters of what happened and of when, and the same words where the filters match nothing.
- **Apart:** a workspace's log has a column and a filter of who did it, for whom the area reads the workspace's members. Each log holds actions of its own, 18 of the contract's 65 in a workspace's and 50 in a person's, of which 3 are recorded in both, and says what happened in words of its own: `Changed Mia Member's role from member to admin` in the one, beside who did it, and `Changed the password` in the other, of the person alone.

No frame of the contract says that an entry was recorded, so neither page follows the stream.

## Decision

- **The page of a log's entries is an area of its own, `entry_list`,** with its directory, its words and its spec. It may use `shell`, `startup` and `components`, as `file_list` may, and `workspaces` and `your_data` may use it.
- **It holds the page:** the title, the filters of what happened and of when, the table with the row that opens, the foot, and what stands in the list's place where the filters match nothing.
- **An area gives it what differs:** the function that reads a page of its log, the page's title and icon with the words of its loading and its failure, its words of each action that its log holds, which of them the filter offers, the sentence of an entry, the column and the filter of who did it, where it has them, and the lines that it adds to what an entry holds. So `entry_list` names no operation, no action and no permission. It passes over an entry of an action that the area has no words for (ARCH-07).
- **It gives the parts of a filter of choices,** the button with its popover, the search field, the box and the foot, with which `workspaces` draws the filter of who did it, so that the filters look and work alike.
- **Its spec states what the page does, once,** and its window tests prove it on a page of their own, which reads the person's own log. The spec of each area whose log it is states its read, its words, and who did what, and cites it.
- **It holds no operation and no frame, and has no issue of its own in the plan's seventh step.** It is built and reviewed with `workspaces`.

The other designs:

- **`shell` holds the page,** beside the reading of a list's pages. The page is one page, which two areas draw, and not a part of any screen, and what ADR-0073 says of a list of files holds of it.
- **`your_data` may use `workspaces`.** The account would depend on an area of a workspace, which a product can be without.
- **Each area draws a page of its own,** of parts that they share. The filters, the moments of a span, the row that opens, and where the focus goes meet in the page, so each would hold a copy of what joins them.
- **The words of every action stand in `entry_list`.** The two logs say an action in other words, and a product that deletes one of the two areas would keep its words.

## Consequences

- `your_data` draws Activity by giving `entry_list` its read and its words, and moves nothing.
- A change of how a log is read or filtered changes both pages, in one place, with one set of tests.
- A product without audit logs deletes `entry_list`, with the page of each area that draws one.
- An action that a newer copy of the contract adds to a workspace's log fails a test of `workspaces` until the area has words for it.

## Status

Accepted.

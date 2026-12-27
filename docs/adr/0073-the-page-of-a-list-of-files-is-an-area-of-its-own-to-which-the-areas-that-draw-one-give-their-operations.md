# ADR-0073: The page of a list of files is an area of its own, to which the areas that draw one give their operations

## Context

Two areas show a person a list of files: `workspace_files`, those of the open workspace, and `your_files`, those of the person's own. `Acct-08-Your-files-states.dc.html` calls the second "The same list as a workspace's Files, without the Added by column: every file here is yours." The copy of the contract gives each its own operations and its own frames, whose answers hold the same of a file but for whose it is.

What held before this decision:

- `workspace_files` was built whole, before `your_files`. Six files of its code, of 1241 lines, held the page: the list with its search, its live rows, its table, and the upload, the download and the deletion of a file. Of those lines, 46 of code name the workspace, as the paths of its operations do, or ask what the person may do there. What else in them depends on whose the files are is the frames that name one, the column `Added by`, which a workspace's files alone have, and the words that name the files, such as the page's title.
- The review of the area and of `members` read both in one group. It took six passes there, and made 47 findings, 35 of them `must-fix`.
- ARCH-11 lets neither of the two areas use the other.
- `shell` holds what every list draws alike (ADR-0060), and the transfers of files, with the dialog of an upload and what a list draws of a transfer (ADR-0070).

Open was where the list stands that both draw, and how much of it the two share.

## Decision

- **The page of a list of files is an area of its own, `file_list`,** with its directory, its words and its spec. It may use `shell`, `startup` and `components`, and `workspace_files` and `your_files` may use it.
- **It holds all of the page:** the title, the search, the table with its live rows, the upload, the download, the public link and the deletion of a file, and where focus goes.
- **An area gives it what differs:** functions that send its operations, and one that gives the request of a file's bytes, `null` in the place of one that the person may not send, the uploads to the place of its files, the names of its two frames and which file of the list one names, its words, and a column of its own, where it has one. So `file_list` names no operation, no permission and no frame but the stream's own `stream.opened`.
- **Its spec states what the page does, once,** and the specs of the two areas state their operations, their frames, their permissions and their words, and cite it. Its window tests prove it on a page of their own.
- **It holds no operation and no frame of the contract, and has no issue of its own in the plan's seventh step.** It is built and reviewed with `your_files`.

The other designs:

- **`shell` holds the page.** The list of files would stand beside the list's reading and the transfers, on which it stands. But what `shell` holds of the window is for any screen, and this is one page, which only two areas draw. `shell`'s spec holds 139 behaviors and more words than the specs of `sign_in`, `navigation`, `members` and `workspace_files` together, and each review of a change of a list of files would read it. `shell` may not use `startup` either, which gives the frames that the list follows.
- **`your_files` may use `workspace_files`.** The account would then depend on an area of a workspace, and a product that has no files of a workspace would keep that area for the account's.
- **Each area holds a list of its own.** A defect of the one would be there to find, and to fix, in the other too, in the template and in every product.
- **The two share the parts, and each writes its page of them.** The live rows, the table and the dialogs would be `file_list`'s, and each page would join them. What joins them is where the focus, the uploads, the search and the note of a failed read meet, which each page would then hold a copy of.

## Consequences

- The behaviors of the list that `workspace_files` stated are `file_list`'s, under its own IDs. In the `workspace_files` spec, the numbers of those that moved whole are retired, and the others keep theirs, for what is left of them there.
- A change of how a list of files works changes both pages, in one place, with one set of tests.
- A product that offers no files deletes three directories of the window's code in place of two.
- Where two later areas draw one page alike, such as the entries of an audit log that `App-07-Audit-log.dc.html` and `Acct-11-Activity.dc.html` draw, the working session of the first of them weighs an area of its own in the same way.

## Status

Proposed.

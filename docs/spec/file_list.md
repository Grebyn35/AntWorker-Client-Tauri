# File list

## Purpose

The page of a list of files ([the plan](../plan.md#the-areas)), which `workspace_files` draws of a workspace's files and `your_files` of the person's own (ADR-0073): its title, a search, and the files, a page at a time, which change as the stream's frames arrive, with the upload and the download of a file, the public link of one, and the deletion of one. The area names no operation, no workspace and no frame but the stream's own `stream.opened`. The area whose files they are, which this spec calls the files' area, gives it how the files are read, uploaded, downloaded and deleted, which frames name them, and the words that are its own, and its spec says which. Where the person may not upload, download or delete the files, the files' area gives it nothing to do so with.

## Boards

| Board | Behaviors |
|---|---|
| `App-05-Files.dc.html`, `Acct-07-Your-files.dc.html` | FILE_LIST-001: the title, the columns `Name`, `Size`, `Added` and `Visibility`, and a row of each file, `Private` or `Public`. FILE_LIST-003: `Load more`. FILE_LIST-004: the search field. FILE_LIST-012: `Upload file`. FILE_LIST-017: each row's download. FILE_LIST-019: the menu of a row |
| `App-06-Files-states.dc.html`, `Acct-08-Your-files-states.dc.html` | FILE_LIST-005: "No files yet", whose button is FILE_LIST-012's, and "Nothing matches the search". FILE_LIST-013: "Uploading", whose "row waits at the top". FILE_LIST-015: "Upload refused". FILE_LIST-017: "Downloading" and "Download stopped". FILE_LIST-018: `Copy public link`, which "shows on a public file only". FILE_LIST-019: "Row menu, open", whose `Delete` is in red |
| `Nav-05-Screens.dc.html` | FILE_LIST-012: the dialog "Upload file", from the "Button on Files, and on Your files" |
| `Dlg-06-Confirmations.dc.html` | FILE_LIST-020: "Delete a file" and "Delete a public file", where "The one extra consequence is named". FILE_LIST-021: "Afterwards", with the toast `File deleted` |
| `Desk-02-Keyboard.dc.html` | FILE_LIST-016: "Focus comes back", from the dialog of an upload. FILE_LIST-019: "A row's menu", among the controls with no words, which each carry a tooltip. FILE_LIST-020: "A confirmation", whose focus starts on "The button that backs out", and "Focus comes back". FILE_LIST-021: "When that has gone, as a removed row has, focus goes to the first control of its list" |
| `Dlg-12-Failures-and-answers.dc.html` | FILE_LIST-022: "Inside a dialog", the line above the buttons, with a title that names what was tried as the board's titles do |
| `Motion-02-Moments.dc.html` | FILE_LIST-006, FILE_LIST-007 and FILE_LIST-013: "A row arrives while you watch", as where "an upload began", and "A row leaves". FILE_LIST-014: "A value changes in place", as where "an upload becomes a file". Design: "Loading becomes content" |
| `App-02-Members-states.dc.html` | A general board, through UI-08: FILE_LIST-002: "Loading" and "Could not load". FILE_LIST-003: "More to load". FILE_LIST-004: "Searching". FILE_LIST-005: "Nothing matches the search" |
| `Dlg-11-Pages-that-load.dc.html` | A general board, through UI-08: FILE_LIST-002: the title and the bars while the page loads, when "nothing can be pressed" |

## Behaviors

### The list

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| FILE_LIST-001 | The page shows the title that the files' area gives, over a table of the same name, of the columns `Name`, `Size`, `Added`, `Visibility` and, for a screen reader alone, `Actions`, with the column that the files' area adds, where it adds one, between `Size` and `Added`. The files are read as SHELL-092 says, by the read that the files' area gives, with `limit` 50. Each file of the answer of 200 is a row, in the answer's order, of its name, its size, as `formatSize` writes one (COMPONENTS-046), what the area's column says of it, the day of its upload, as `formatDate` writes a date (COMPONENTS-003), and `Private` or `Public` | UI-02, UI-03, UI-12 | `file_list_001_` |
| FILE_LIST-002 | While the list's place shows the bars of SHELL-092, it shows a table, under the name that the files' area gives it, of the same columns, of three rows of still bars, whose row headers a screen reader hears as `Loading`, and a still bar stands in the place of the search field. Where a read of the first page ends with a failure, the list's place shows the note of SHELL-069, with the title that the files' area gives, under the search field, but where SHELL-096 keeps the rows that showed. The focus that its `Try again` held goes on as SHELL-102 and SHELL-103 say | UI-08, UI-10, UI-11, ARCH-05 | `file_list_002_` |
| FILE_LIST-003 | The list's foot, `Load more` and what SHELL-093 and SHELL-094 have it show, stands under the rows. Each next page is read with `limit` 50, the `cursor` of the page before it, and the `search` that the first page was read with. Where the list has no next page, the table has no foot, and the focus that the foot's button held goes on as SHELL-101 says, such as to the row of the first file that the last page added | UI-08, UI-10 | `file_list_003_` |
| FILE_LIST-004 | A change of the words of the search field, which has the name that the files' area gives it, searches the list, as SHELL-095 says, with `search` of the field's words, or with no `search` where the field is empty. `Searching` stands beside the field | UI-08, UI-13 | `file_list_004_` |
| FILE_LIST-005 | Where the list was read to its last page and holds no file, its place shows, where it was read with a search, what SHELL-097 has it show, with the title `No files match “invoice”`, where `invoice` stands for the words of the search, and otherwise `No files yet`, with the line that the files' area gives, which a screen reader hears as a status, but while a file is on its way there (FILE_LIST-013). The press of `Clear search`, which empties the search field, puts focus on it. Where the last page that the list read has a next one, the table shows no row, over its foot | UI-03, UI-08, UI-10 | `file_list_005_` |

### The live rows

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| FILE_LIST-006 | Where the frame comes by which the files' area hears that a file was uploaded, the file that it names is read, by the read of one file that the area gives, and the list shows a row of it, by when it was uploaded, over the rows of those uploaded before or at the same time, which comes as SHELL-109 says. While the list has a next page, the row shows only where the file was uploaded no earlier than the last that the pages read held, since the read of the next page gives the others. A file that a row shows, and one whose read is under way, isn't read again. Where the read is refused with `files.not_found`, the row of the file goes, where a page brought one meanwhile, as FILE_LIST-007 says. After another failure, of any kind that ARCH-05 names, the rows stay as they were. Nothing is said of either | ARCH-05, ARCH-13, UI-06 | `file_list_006_` |
| FILE_LIST-007 | Where the frame comes by which the files' area hears that a file was deleted, the row of the file that it names goes, as SHELL-109 says, with no request. A next page that comes meanwhile changes nothing of that. The focus that a button of the row held goes to a cell of the row beside it, as the table gives it, or, where no row is left, to the search field | ARCH-13, UI-09, UI-10 | `file_list_007_` |
| FILE_LIST-008 | While the search field holds words, the frame of an upload of a file that no row shows has the list read its first page again with them, as SHELL-096 says, and no file read by its ID. Where a read of a file that was sent before the search ends once the list was read with it, no row comes of the file. A row that shows goes with no request, as without a search | ARCH-13, UI-13 | `file_list_008_` |
| FILE_LIST-009 | Where a frame `stream.opened` says that the stream's replay was cut short, as its `truncated` is `true`, the list reads its first page again, as SHELL-096 says, and shows of the files that frames had it read before, also of one whose read was still under way, no row but what that page holds. One whose `truncated` is `false` has it read nothing | ARCH-13 | `file_list_009_` |
| FILE_LIST-010 | Where frames come while a page of the list is read, its answer shows with what they say: without a file that was deleted, and with one that was uploaded, by when it was, once, whether the page holds it too or not. A file that was deleted while it was read comes no more. Where the note shows and no page is read, a frame that names a file has nothing read | ARCH-13 | `file_list_010_` |
| FILE_LIST-011 | A frame of which the files' area says that it names no file of the list changes nothing, and has nothing read. The IDs of a file are the same whatever the case of their letters | ARCH-13 | `file_list_011_` |

### The upload of a file

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| FILE_LIST-012 | While the person may upload a file, the button `Upload file` stands beside the page's title, but while the list's place shows bars, and another in the place of a list that has no file, under its words (FILE_LIST-005). Each opens the dialog of SHELL-121, with the title and, of a private file, the words of who can download it that the files' area gives. Where the person may not, no such button shows, and where they may no more while the dialog is open, the dialog goes, sends nothing, and doesn't come back once they may again | UI-04, UI-08 | `file_list_012_` |
| FILE_LIST-013 | The dialog's `Upload` has the files' area upload the file, with the choice of who can download it as `visibility` (SHELL-112). While the upload is under way, a row stands over the files, in SHELL-117's order, with its file's name and how far it is, as SHELL-118 says, and the file's size, with nothing in its other cells, and comes as SHELL-109 says. Where the list's place shows that there is no file, the table takes its place, and where it shows that the search finds none, or that the list couldn't be read, the table of the uploads stands over it | UI-09, ARCH-13 | `file_list_013_` |
| FILE_LIST-014 | Where the upload succeeded, its row goes, and the file of the answer shows in the list, by when it was uploaded, as FILE_LIST-006 says of one that a frame names, but with no read of it, and fading in as SHELL-109 says of a row that takes another's place. The frame of the file's upload changes nothing then, and where it came first, the file shows once. While the search field holds words, the list reads its first page again with them, as SHELL-096 says, in place of all this | ARCH-13, UI-13 | `file_list_014_` |
| FILE_LIST-015 | The notices of the uploads whose files were at fault (SHELL-119) stand between the search field and the list's place. The focus that `Dismiss` held goes to the search field. An upload that ends with another failure shows what SHELL-120 says | UI-05, UI-10 | `file_list_015_` |
| FILE_LIST-016 | As the dialog closes, focus goes back to the button that opened it, or, where that has gone meanwhile, as where the upload's row took the place with no file, or where the person may upload no file any more, to the search field. The button of the place with no file gives the search field its focus, too, where it goes while it holds it | UI-10 | `file_list_016_` |

### The download of a file

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| FILE_LIST-017 | While the person may download the files, each row has the button of its file's download before the menu of its actions, at which Tab stops (COMPONENTS-047), and where they may not, none has. The row's name and that button show the download as SHELL-133 says, and it goes, ends and is held as SHELL-132 and SHELL-134 say, with the file's name and its size. A file whose row goes while it is downloaded, since it was deleted, is saved all the same where the API gives it whole: the frame of its deletion has the window's downloads hear that the file is gone (SHELL-138). Where the API refuses a download with `files.not_found`, the file's row goes, too, as FILE_LIST-007 says, also where the page was left and opened again meanwhile | UI-04, UI-06, UI-10, ADR-0070 | `file_list_017_` |

### The public link of a file

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| FILE_LIST-018 | The menu of a public file (FILE_LIST-019) has the row `Copy public link` first, over a line and `Delete`, where the person may delete it. A press copies the file's public link, as SHELL-136 says, by the `content_url` that the API gave the file, and closes the menu, with focus back on its button. The menu of a private file has no such row | UI-04, UI-05, UI-10 | `file_list_018_` |

### The deletion of a file

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| FILE_LIST-019 | While the person may delete the files, each row has a button named `Actions for Q3 report.pdf`, after the file's name, with the tooltip `Actions`, at which Tab stops (COMPONENTS-047), and which opens a menu with the row `Delete`. Where they may not, no menu has that row, and a private file's row has no such button (FILE_LIST-018), and where they may no more while the confirmation of FILE_LIST-020 is open, the confirmation goes too, and doesn't come back once they may again. Where the row goes while its menu is open, the search field takes the focus | UI-04, UI-10 | `file_list_019_` |
| FILE_LIST-020 | A press of `Delete` asks first, in a confirmation with the title `Delete Q3 report.pdf?` and the line that the files' area gives, of a private file, or `Its public link stops working. This can't be undone.`, of a public one. Focus starts on its `Cancel`, whose press closes it, as Esc does, with nothing sent, and with focus back on the button of the row's menu, or, where that has gone meanwhile, on the search field | UI-07, UI-10 | `file_list_020_` |
| FILE_LIST-021 | A press of the confirmation's `Delete file` has the files' area delete the file. While that is under way, the button works, `Cancel` is disabled, and Esc closes nothing. Once it is answered with 204, or refused with `files.not_found`, since it was deleted meanwhile, the confirmation closes, whose button sends nothing more as it fades out, the toast `File deleted` shows (SHELL-065), the file's row goes, as FILE_LIST-007 has a row go, and focus is on the search field once it has | UI-05, UI-06, UI-07, UI-10 | `file_list_021_` |
| FILE_LIST-022 | Where the deletion ends with another refusal, or with an answer that the copy of the contract doesn't document, the confirmation stays open, with the line of SHELL-066 above its buttons, which starts `Couldn't delete Q3 report.pdf`, until the next press of `Delete file` or the confirmation's end, and the row stays. Where it ends with a refusal of `request.rate_limited` that holds a `Retry-After`, a line there says when the person can try again, in the words `Too many tries. You can try again in 12 minutes.`, and `Delete file` waits until then (COMPONENTS-040). Where it ends with no answer, SHELL-060's toast shows | UI-05, UI-06, ARCH-05 | `file_list_022_` |

### A page that has gone

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| FILE_LIST-023 | Where the page has gone before a read of a file, an upload or a deletion that it began is answered, as where the person opened another page, the answer has nothing more read, and no error comes of it (SHELL-010). The toast `File deleted` of such a deletion shows all the same (FILE_LIST-021) | ARCH-13, UI-05 | `file_list_023_` |

## Design

**What the files' area gives** is what `FilesPage`, in `src/file_list/page.tsx`, and `useFileList`, in `src/file_list/live.ts`, take: functions that send its operations, `null` in the place of one that the person may not send, the names of its two frames with a function that says which file of the list one names, its words, and, where it adds a column, that column's title and what a cell of it draws. So the types hold each operation to the copy of the contract where the area names it (ARCH-04). What the page reads of a file is what the contract gives of a workspace's file and of a person's own alike.

**The list** is read by `shell`'s `useList` (the `shell` spec's Design, The pages of a list), with the page of 50 that is the contract's default for `limit`. The page goes, with its list and its search, as the files' area draws another in its place, by React's `key`.

**The live rows** are in `src/file_list/live.ts`. A file never changes, and one that was deleted never comes back, so `Live` holds of a file only that a read of it answered, or that it is gone, and needs none of the numbers by which `members` tells which of two answers is the newer (ADR-0061). It holds, too, down to which time of upload the pages read go, which says whether a file that comes stands on one of them. A frame that says that the replay was cut short has it drop the files that it read, since one may have been deleted by a frame that was lost. What is held of the files that are gone is kept while the page is drawn.

**Focus** that a dialog or a menu held whose opener has gone goes to the search field by `shell`'s `useGivesFocusOn`: React Aria's table gives it to a cell of its own otherwise, that of the next row, since the row that went held the table's focus.

**The table** is in `src/file_list/table.tsx`: the components' `Table`, whose rows are 35 pixels high at least, with the boards' columns. With no column of the area's, the size's, the day's and the visibility's stand at 100, 140 and 120 pixels, or at 12%, 16% and 14% of the table where that is less, but never under 68, 72 and 96, the last of which its pill takes, the actions' at 96, and the name's has the rest. With the area's column, they stand at 90, 120 and 110 pixels, or at 11%, 14% and 13%, with the same least widths, and the name's and the area's share the rest, eight parts to five. Where the page is so narrow that the columns would have less than 452 pixels together, or 562 with the area's, the table scrolls sideways inside its card. A name that its column doesn't hold wraps, where the boards cut it with an ellipsis, as in the list of `members` (the `members` spec's Design). The words of a row are the kit's type for tables, with all but the name of the file in `ink-2`, and the area's cell as the area draws it. The icon of a page stands before the file's name, and a pill of its visibility, in the accent's tint for a public one.

**What has no words on the boards** takes them from the general ones: the tooltip of the button of a row's menu, which `Desk-02-Keyboard.dc.html` asks for as "a word or two", and the name of the column of these buttons, which a screen reader hears, are the first word of the name that `App-05-Files.dc.html` gives the button.

**The upload** is `src/file_list/upload_file.tsx`'s, over `shell`'s dialog and the uploads that the files' area holds by `shell`'s `useUploads` (the `shell` spec's Design, The transfers that the window holds). `Live` takes the answer of an upload as it takes the read of a file that a frame names. Where the page was left and opened again while the file went, the answer finds the list that began the upload gone, and the frame of the upload brings the file's row, or the page's first read does.

**The download** is `src/file_list/download_file.tsx`'s, over `shell`'s downloads. The files' area asks for the file's bytes by its ID, and not by the `content_url` that the API gave it, since the sender carries the session's access token (ADR-0070). `useDeletionsOfDownloads`, which the files' area calls in the hook of its page, which the window's composition file runs whichever page shows, hears each frame of a deletion for the downloads. Of a deletion whose frame the replay of the stream lost, nothing tells them: where the connection of such a download breaks, its row has gone and no toast says so, and the window's frame drops it as it goes.

**The confirmation** is in `src/file_list/delete_file.tsx`, the components' `AlertDialog`, and is the page's own, not the row's: it stays open where the row goes meanwhile, since the file was deleted elsewhere. The button that acts is red (UI-07).

**Loading becomes content** with the motion class `motion-fade-in`, on what takes the bars' place (`Motion-02-Moments.dc.html`, UI-09).

## Open design questions

None.

# Workspace files

## Purpose

Workspace files ([the plan](../plan.md#the-areas)): the files that a workspace's members share. This spec covers what is built of the area: the page Files of the open workspace, with the list of its files, a page at a time, with a search, which changes as the stream's frames arrive, the upload and the download of a file, the public link of one, and the deletion of one.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/public/workspace-files/{file_id}` | WORKSPACE_FILES-026 |
| `GET /v1/workspaces/{workspace_id}/files` | WORKSPACE_FILES-001, WORKSPACE_FILES-002 |
| `POST /v1/workspaces/{workspace_id}/files` | WORKSPACE_FILES-020, WORKSPACE_FILES-021 |
| `GET /v1/workspaces/{workspace_id}/files/{file_id}` | WORKSPACE_FILES-008 |
| `GET /v1/workspaces/{workspace_id}/files/{file_id}/content` | WORKSPACE_FILES-025 |
| `DELETE /v1/workspaces/{workspace_id}/files/{file_id}` | WORKSPACE_FILES-014, WORKSPACE_FILES-016 |

| Frame | Behaviors |
|---|---|
| `file.deleted` | WORKSPACE_FILES-009, WORKSPACE_FILES-025 |
| `file.uploaded` | WORKSPACE_FILES-008, WORKSPACE_FILES-010, WORKSPACE_FILES-022 |

## Boards

| Board | Behaviors |
|---|---|
| `App-05-Files.dc.html` | WORKSPACE_FILES-002: the title, the table `Files` with its columns `Name`, `Size`, `Added by`, `Added` and `Visibility`, and a row of each file, `Private` or `Public`. WORKSPACE_FILES-003: who added a file, with their picture, and `Someone who left`. WORKSPACE_FILES-005: `Load more`. WORKSPACE_FILES-006: the search field `Search files`. WORKSPACE_FILES-014: the menu of a row. WORKSPACE_FILES-020: `Upload file`. WORKSPACE_FILES-025: each row's download |
| `App-06-Files-states.dc.html` | WORKSPACE_FILES-007: "No files yet", whose button is WORKSPACE_FILES-020's, and "Nothing matches the search". WORKSPACE_FILES-014: "As a member", who may not delete, and "Row menu, open", whose `Delete` is in red. WORKSPACE_FILES-021: "Uploading", whose "row waits at the top". WORKSPACE_FILES-023: "Upload refused". WORKSPACE_FILES-025: "Downloading", "Download stopped", and "As a member", who may download. WORKSPACE_FILES-026: `Copy public link`, and "Only a public file keeps its menu, for its link" |
| `Dlg-08-Upload.dc.html` | WORKSPACE_FILES-020: "From Upload file", with the title and the words of who can download a private file. The rest of the board is `shell`'s |
| `Dlg-06-Confirmations.dc.html` | WORKSPACE_FILES-015: "Delete a file", "From a file's menu, in a workspace's Files", and "Delete a public file", where "The one extra consequence is named". WORKSPACE_FILES-016: "Afterwards", with the toast `File deleted` |
| `Inv-10-Workspace-files.dc.html` | WORKSPACE_FILES-001: "This page exists only in a fork that keeps the files part", with the permission `files.read`. WORKSPACE_FILES-002 and WORKSPACE_FILES-006: "File list, with search by name". WORKSPACE_FILES-008: `file.uploaded`, after which "The file appears in the list". WORKSPACE_FILES-009: `file.deleted`, after which "The file leaves the list". WORKSPACE_FILES-016: "Delete, in the row's menu". WORKSPACE_FILES-020 and WORKSPACE_FILES-021: "Upload file button, with a private or public choice". WORKSPACE_FILES-025: "Download, on a file's row". WORKSPACE_FILES-026: "Copy public link, on a public file's row" |
| `Nav-05-Screens.dc.html` | WORKSPACE_FILES-001: Files, in "This workspace", with the capability `files` and the permission `files.read` |
| `Nav-01-Map.dc.html`, `Nav-03-Sidebar.dc.html` | WORKSPACE_FILES-001: the entry `Files` of the section `Workspace`, with its icon |
| `Desk-02-Keyboard.dc.html` | WORKSPACE_FILES-014: "A row's menu", among the controls with no words, which each carry a tooltip. WORKSPACE_FILES-015: "A confirmation", whose focus starts on "The button that backs out", and "Focus comes back". WORKSPACE_FILES-016: "When that has gone, as a removed row has, focus goes to the first control of its list". WORKSPACE_FILES-024: "Focus comes back", from the dialog of an upload |
| `Dlg-12-Failures-and-answers.dc.html` | WORKSPACE_FILES-017: "Inside a dialog", the line above the buttons, with a title that names what was tried as the board's titles do |
| `Motion-02-Moments.dc.html` | WORKSPACE_FILES-008, WORKSPACE_FILES-009 and WORKSPACE_FILES-021: "A row arrives while you watch", as where "an upload began", and "A row leaves". WORKSPACE_FILES-022: "A value changes in place", as where "an upload becomes a file". Design: "Loading becomes content" |
| `App-02-Members-states.dc.html` | A general board, through UI-08: WORKSPACE_FILES-004: "Loading" and "Could not load". WORKSPACE_FILES-005: "More to load". WORKSPACE_FILES-006: "Searching". WORKSPACE_FILES-007: "Nothing matches the search" |
| `Dlg-11-Pages-that-load.dc.html` | A general board, through UI-08: WORKSPACE_FILES-004: the title and the bars while the page loads, when "nothing can be pressed" |

## Behaviors

### The page

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACE_FILES-001 | The window's composition file gives the window's frame the page Files, whose entry `Files` stands in the section `Workspace` (NAVIGATION-003), while the capabilities have the feature `files` on and a workspace is open in which the person may send `GET /v1/workspaces/{workspace_id}/files` (WORKSPACES-024). Where the feature is off, or the capabilities don't name it, where the person may not, and where they are in no workspace, it gives the window's frame no such page, and the area reads no file | ARCH-12, UI-04, ADR-0010 | `workspace_files_001_` |
| WORKSPACE_FILES-013 | Where another workspace opens, the page shows the files of that one, which it reads as WORKSPACE_FILES-002 says, with the search field empty, and the pictures that the rows of the workspace that was open showed go, as SHELL-099 says. The uploads that show are those to that one (WORKSPACE_FILES-021) | ARCH-13 | `workspace_files_013_` |

### The list

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACE_FILES-002 | The page shows its title, `Files`, over the table `Files`, of the columns `Name`, `Size`, `Added by`, `Added`, `Visibility` and, for a screen reader alone, `Actions`, of the open workspace's files, which it reads as SHELL-092 says: `GET /v1/workspaces/{workspace_id}/files` with `limit` 50. Each file of the answer of 200 is a row, in the answer's order, of its name, its size, as `formatSize` writes one (COMPONENTS-046), who added it (WORKSPACE_FILES-003), the day of its upload, as `formatDate` writes a date (COMPONENTS-003), and `Private` or `Public` | UI-02, UI-03, UI-12 | `workspace_files_002_` |
| WORKSPACE_FILES-003 | A row's cell `Added by` shows the name of the member whom the file's `uploader_id` names, with their picture (SHELL-110), whom the area reads, `GET /v1/workspaces/{workspace_id}/members/{user_id}`, once for all the files that they added, whatever the case of the ID's letters. It shows a still bar while they are read, `Someone who left` where the file names nobody and where the read is refused with `workspaces.member_not_found`, and nothing after a first read that ended with another failure, of any kind that ARCH-05 names, after which they are read again as the rows change. Where the person may not read a member, it reads nobody, and shows `Someone who left` where the file names nobody, and otherwise nothing, also once that permission went, and reads them anew once it comes back | UI-02, UI-04, ARCH-05, ARCH-13 | `workspace_files_003_` |
| WORKSPACE_FILES-019 | Where a frame `member.updated`, `member.joined`, `member.left` or `member.removed` of the open workspace names someone whom the area read for the list, they are read again, and so is each such person where a frame `stream.opened` says that the stream's replay was cut short, as its `truncated` is `true`. One read of a person is under way at a time: where a frame asks for one during it, its answer is dropped, and they are read once more. After a failure of a read again, of any kind that ARCH-05 names, but a refusal of `workspaces.member_not_found` (WORKSPACE_FILES-003), what showed stays, and where no read had given anything of them, nothing shows | ARCH-05, ARCH-13 | `workspace_files_019_` |
| WORKSPACE_FILES-004 | While the list's place shows the bars of SHELL-092, it shows a table named `Files, loading`, of the same columns, of three rows of still bars, whose row headers a screen reader hears as `Loading`, and a still bar stands in the place of the search field. Where a read of the first page ends with a failure, the list's place shows the note of SHELL-069, `Couldn't load the files`, under the search field, but where SHELL-096 keeps the rows that showed. The focus that its `Try again` held goes on as SHELL-102 and SHELL-103 say | UI-08, UI-10, UI-11, ARCH-05 | `workspace_files_004_` |
| WORKSPACE_FILES-005 | The list's foot, `Load more` and what SHELL-093 and SHELL-094 have it show, stands under the rows. Each next page is read with `limit` 50, the `cursor` of the page before it, and the `search` that the first page was read with. Where the list has no next page, the table has no foot, and the focus that the foot's button held goes on as SHELL-101 says, such as to the row of the first file that the last page added | UI-08, UI-10 | `workspace_files_005_` |
| WORKSPACE_FILES-006 | A change of the words of the search field, `Search files`, searches the list, as SHELL-095 says, with `search` of the field's words, or with no `search` where the field is empty. `Searching` stands beside the field | UI-08, UI-13 | `workspace_files_006_` |
| WORKSPACE_FILES-007 | Where the list was read to its last page and holds no file, its place shows, where it was read with a search, what SHELL-097 has it show, with the title `No files match “invoice”`, where `invoice` stands for the words of the search, and otherwise `No files yet`, with the line `Files that members upload show up here.`, which a screen reader hears as a status, but while a file is on its way there (WORKSPACE_FILES-021). The press of `Clear search`, which empties the search field, puts focus on it. Where the last page that the list read has a next one, the table shows no row, over its foot | UI-03, UI-08, UI-10 | `workspace_files_007_` |

### The live rows

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACE_FILES-008 | Where a frame `file.uploaded` comes, the area reads the file that it names, `GET /v1/workspaces/{workspace_id}/files/{file_id}`, and the list shows a row of it, by when it was uploaded, over the rows of those uploaded before or at the same time, which comes as SHELL-109 says. While the list has a next page, the row shows only where the file was uploaded no earlier than the last that the pages read held, since the read of the next page gives the others. A file that a row shows, and one whose read is under way, isn't read again. Where the read is refused with `files.not_found`, the row of the file goes, where a page brought one meanwhile, as WORKSPACE_FILES-009 says. After another failure, of any kind that ARCH-05 names, the rows stay as they were. Nothing is said of either | ARCH-05, ARCH-13, UI-06 | `workspace_files_008_` |
| WORKSPACE_FILES-009 | Where a frame `file.deleted` comes, the row of the file that it names goes, as SHELL-109 says, with no request. A next page that comes meanwhile changes nothing of that. The focus that a button of the row held goes to a cell of the row beside it, as the table gives it, or, where no row is left, to the search field | ARCH-13, UI-09, UI-10 | `workspace_files_009_` |
| WORKSPACE_FILES-010 | While the search field holds words, a frame `file.uploaded` of a file that no row shows has the list read its first page again with them, as SHELL-096 says, and no file read by its ID. Where a read of a file that was sent before the search ends once the list was read with it, no row comes of the file. A row that shows goes with no request, as without a search | ARCH-13, UI-13 | `workspace_files_010_` |
| WORKSPACE_FILES-011 | Where a frame `stream.opened` says that the stream's replay was cut short, as its `truncated` is `true`, the list reads its first page again, as SHELL-096 says, and shows of the files that frames had it read before, also of one whose read was still under way, no row but what that page holds. One whose `truncated` is `false` has it read nothing | ARCH-13 | `workspace_files_011_` |
| WORKSPACE_FILES-012 | Where frames come while a page of the list is read, its answer shows with what they say: without a file that was deleted, and with one that was uploaded, by when it was, once, whether the page holds it too or not. A file that was deleted while it was read comes no more. Where the note shows and no page is read, a frame that names a file has the area read nothing | ARCH-13 | `workspace_files_012_` |
| WORKSPACE_FILES-018 | A frame that names another workspace than the open one changes nothing, and has the area read nothing. The IDs of a workspace, of a file and of a member are the same whatever the case of their letters | ARCH-13 | `workspace_files_018_` |

### The upload of a file

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACE_FILES-020 | While the person may send `POST /v1/workspaces/{workspace_id}/files` in the open workspace (WORKSPACES-024), the button `Upload file` stands beside the page's title, but while the list's place shows bars, and another in the place of a workspace that has no file, under its words (WORKSPACE_FILES-007). Each opens the dialog of SHELL-121, with the title `Upload a file to Acme` and, of a private file, `Only members of Acme can download it.`, after the workspace's name. Where the person may not, no such button shows, and where the permission goes while the dialog is open, the dialog goes, and doesn't come back with it | UI-04, UI-08 | `workspace_files_020_` |
| WORKSPACE_FILES-021 | The dialog's `Upload` sends `POST /v1/workspaces/{workspace_id}/files` with the file, and with the choice of who can download it as `visibility` (SHELL-112). While the upload is under way, a row stands over the files, in SHELL-117's order, with its file's name and how far it is, as SHELL-118 says, and the file's size, and comes as SHELL-109 says. The uploads of the open workspace alone show. Where the list's place shows that there is no file, the table takes its place, and where it shows that the search finds none, or that the list couldn't be read, the table of the uploads stands over it | UI-09, ARCH-13 | `workspace_files_021_` |
| WORKSPACE_FILES-022 | Where the upload succeeded, its row goes, and the file of the answer shows in the list, by when it was uploaded, as WORKSPACE_FILES-008 says of one that a frame names, but with no read of it, and fading in as SHELL-109 says of a row that takes another's place. A frame `file.uploaded` of the file changes nothing then, and where it came first, the file shows once. While the search field holds words, the list reads its first page again with them, as SHELL-096 says, in place of all this | ARCH-13, UI-13 | `workspace_files_022_` |
| WORKSPACE_FILES-023 | The notices of the uploads to the open workspace whose files were at fault (SHELL-119) stand between the search field and the list's place. The focus that `Dismiss` held goes to the search field. An upload that ends with another failure shows what SHELL-120 says | UI-05, UI-10 | `workspace_files_023_` |
| WORKSPACE_FILES-024 | As the dialog closes, focus goes back to the button that opened it, or, where that has gone meanwhile, as where the upload's row took the place with no file, or where the permission went, to the search field. The button of the place with no file gives the search field its focus, too, where it goes while it holds it | UI-10 | `workspace_files_024_` |

### The download of a file

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACE_FILES-025 | While the person may send `GET /v1/workspaces/{workspace_id}/files/{file_id}/content` in the open workspace (WORKSPACES-024), each row has the button of its file's download before the menu of its actions, at which Tab stops (COMPONENTS-047). The row's name and that button show the download as SHELL-133 says, and it goes, ends and is held as SHELL-132 and SHELL-134 say, with the file's name and its size. A file whose row goes while it is downloaded, since someone deleted it, is saved all the same where the API gives it whole: a frame `file.deleted` that comes while the window's frame is drawn, whichever page shows, has the window's downloads hear that the file is gone (SHELL-138). Where the API refuses a download with `files.not_found`, the file's row goes, too, as WORKSPACE_FILES-009 says, also where the page was left and opened again meanwhile | UI-04, UI-06, UI-10, ADR-0070 | `workspace_files_025_` |

### The public link of a file

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACE_FILES-026 | The menu of a public file (WORKSPACE_FILES-014) has the row `Copy public link` first, for whoever may read the files, over a line and `Delete`, where the person may delete it. A press copies the file's public link, as SHELL-136 says, by the `content_url` that the API gave the file, whose address answers whoever opens it with the file, `GET /v1/public/workspace-files/{file_id}`, which the app itself never sends, and closes the menu, with focus back on its button. The menu of a private file has no such row | UI-04, UI-05, UI-10 | `workspace_files_026_` |

### The deletion of a file

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACE_FILES-014 | While the person may send `DELETE /v1/workspaces/{workspace_id}/files/{file_id}` in the open workspace (WORKSPACES-024), each row has a button named `Actions for Q3 report.pdf`, after the file's name, with the tooltip `Actions`, at which Tab stops (COMPONENTS-047), and which opens a menu with the row `Delete`. Where they may not, no menu has that row, and a private file's row has no such button (WORKSPACE_FILES-026), and where the permission goes while the confirmation of WORKSPACE_FILES-015 is open, the confirmation goes too, and doesn't come back with the permission. Where the row goes while its menu is open, the search field takes the focus | UI-04, UI-10 | `workspace_files_014_` |
| WORKSPACE_FILES-015 | A press of `Delete` asks first, in a confirmation with the title `Delete Q3 report.pdf?` and the line `It is deleted for everyone in Acme. This can't be undone.`, of a private file, where `Acme` stands for the workspace's name, or `Its public link stops working. This can't be undone.`, of a public one. Focus starts on its `Cancel`, whose press closes it, as Esc does, with nothing sent, and with focus back on the button of the row's menu, or, where that has gone meanwhile, on the search field | UI-07, UI-10 | `workspace_files_015_` |
| WORKSPACE_FILES-016 | A press of the confirmation's `Delete file` sends `DELETE /v1/workspaces/{workspace_id}/files/{file_id}`. While that is under way, the button works, `Cancel` is disabled, and Esc closes nothing. Once it is answered with 204, or refused with `files.not_found`, since someone else deleted the file meanwhile, the confirmation closes, whose button sends nothing more as it fades out, the toast `File deleted` shows (SHELL-065), the file's row goes, as WORKSPACE_FILES-009 has a row go, and focus is on the search field once it has | UI-05, UI-06, UI-07, UI-10 | `workspace_files_016_` |
| WORKSPACE_FILES-017 | Where the deletion ends with another refusal, or with an answer that the copy of the contract doesn't document, the confirmation stays open, with the line of SHELL-066 above its buttons, which starts `Couldn't delete Q3 report.pdf`, until the next press of `Delete file` or the confirmation's end, and the row stays. Where it ends with a refusal of `request.rate_limited` that holds a `Retry-After`, a line there says when the person can try again, in the words `Too many tries. You can try again in 12 minutes.`, and `Delete file` waits until then (COMPONENTS-040). Where it ends with no answer, SHELL-060's toast shows | UI-05, UI-06, ARCH-05 | `workspace_files_017_` |

## Design

**The page** is in `src/workspace_files/page.tsx`. `useWorkspaceFilesPage` gives the window's composition file the page and its entry, as `navigation`'s `Page`, or none, by the capabilities of `startup`, the open workspace of `workspaces` and its answer to whether the person may read the files. The page is drawn anew for each workspace, by the workspace's ID as React's `key`, so that its list and its search go with the workspace that they were of (ARCH-13), and stands in `shell`'s `PicturesWithin`, with which the pictures of its uploaders go.

**The list** is read by `shell`'s `useList` (the `shell` spec's Design, The pages of a list), with the page of 50 that is the contract's default for `limit`.

**The live rows** are in `src/workspace_files/live.ts`. A file never changes, and one that was deleted never comes back, so `Live` holds of a file only that a read of it answered, or that it is gone, and needs none of the numbers by which `members` tells which of two answers is the newer (ADR-0061). It holds, too, down to which time of upload the pages read go, which says whether a file that comes stands on one of them. A frame that says that the replay was cut short has it drop the files that it read, since one may have been deleted by a frame that was lost. What is held of the files that are gone is kept while the page is drawn.

**Who added a file** is in `src/workspace_files/uploaders.ts`. The contract names a file's uploader by their ID alone, so the page reads each uploader of the rows that it shows as a member of the workspace, one request for each person and not for each file, and holds them while it shows, since `members`' list may hold none of them and isn't this area's to use (ARCH-11, ARCH-13).

**Focus** that a dialog or a menu held whose opener has gone goes to the search field by `shell`'s `useGivesFocusOn`: React Aria's table gives it to a cell of its own otherwise, that of the next row, since the row that went held the table's focus.

**The table** is in `src/workspace_files/table.tsx`: the components' `Table`, whose rows are 35 pixels high at least, with the boards' six columns: the size's, the day's and the visibility's at 90, 120 and 110 pixels, or at 11%, 14% and 13% of the table where that is less, but never under 68, 72 and 96, the last of which its pill takes, the actions' at 96, and the name's and the uploader's, which share the rest, eight parts to five. Where the page is so narrow that the columns would have less than 562 pixels together, the table scrolls sideways inside its card. A name that its column doesn't hold wraps, where the boards cut it with an ellipsis, as in the list of `members` (the `members` spec's Design). The words of a row are the kit's type for tables, with all but the name of the file and of its uploader in `ink-2`. The icon of a page stands before the file's name, and a pill of its visibility, in the accent's tint for a public one.

**What has no words on the boards** takes them from the general ones: the table's name while it loads, and the note's title, are `App-02-Members-states.dc.html`'s with the files in the members' place. The tooltip of the button of a row's menu, which `Desk-02-Keyboard.dc.html` asks for as "a word or two", and the name of the column of these buttons, which a screen reader hears, are the first word of the name that `App-05-Files.dc.html` gives the button.

**The upload** is `src/workspace_files/upload_file.tsx`'s, over `shell`'s uploads and dialog (the `shell` spec's Design, The transfers that the window holds). `Live` takes the answer of an upload as it takes the read of a file that a frame names. Where the page was left and opened again while the file went, the answer finds the list that began the upload gone, and the frame `file.uploaded` brings the file's row, or the page's first read does.

**The download** is `src/workspace_files/download_file.tsx`'s, over `shell`'s downloads. The area asks for the file's bytes by its ID, and not by the `content_url` that the API gave it, since the sender carries the session's access token (ADR-0070). `useDeletionsOfDownloads`, which the window's composition file has run with the page's hook, whichever page shows, hears each frame `file.deleted` for the downloads. Of a deletion whose frame the replay of the stream lost, nothing tells them: where the connection of such a download breaks, its row has gone and no toast says so, and the window's frame drops it as it goes.

**The confirmation** is in `src/workspace_files/delete_file.tsx`, the components' `AlertDialog`, and is the page's own, not the row's: it stays open where the row goes meanwhile, since someone else deleted the file. The button that acts is red (UI-07).

**Loading becomes content** with the motion class `motion-fade-in`, on what takes the bars' place (`Motion-02-Moments.dc.html`, UI-09).

## Open design questions

None.

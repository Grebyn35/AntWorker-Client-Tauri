# Your files

## Purpose

Account: your files ([the plan](../plan.md#the-areas)): the files that belong to one person, and to no workspace. This spec covers the area whole: the page Your files of the account, the list of the person's own files, which `file_list` draws, with the upload and the download of a file, the public link of one, and the deletion of one.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/public/user-files/{file_id}` | YOUR_FILES-009 |
| `GET /v1/users/me/files` | YOUR_FILES-001, YOUR_FILES-002 |
| `POST /v1/users/me/files` | YOUR_FILES-006 |
| `DELETE /v1/users/me/files/{file_id}` | YOUR_FILES-010 |
| `GET /v1/users/me/files/{file_id}` | YOUR_FILES-004 |
| `GET /v1/users/me/files/{file_id}/content` | YOUR_FILES-008 |

| Frame | Behaviors |
|---|---|
| `user_file.deleted` | YOUR_FILES-005, YOUR_FILES-008 |
| `user_file.uploaded` | YOUR_FILES-004 |

## Boards

| Board | Behaviors |
|---|---|
| `Acct-07-Your-files.dc.html` | YOUR_FILES-002: the title and the table `Your files`, with the columns `Name`, `Size`, `Added` and `Visibility`. YOUR_FILES-003: the search field `Search your files`. The rest of the board is `file_list`'s |
| `Acct-08-Your-files-states.dc.html` | YOUR_FILES-001: "Only in a fork that keeps the files part". YOUR_FILES-002: "The same list as a workspace's Files, without the Added by column". YOUR_FILES-003: "No files yet", with its line. The states "Row menu, open" and "Upload refused" are `file_list`'s |
| `Inv-06-Your-files.dc.html` | YOUR_FILES-001: "This whole page exists only in a fork that keeps the files part", with the capability `files`. YOUR_FILES-002 and YOUR_FILES-003: "File list with search by name". YOUR_FILES-004: `user_file.uploaded`, "on any device", after which "The file appears in the list". YOUR_FILES-005: `user_file.deleted`, after which "The file leaves the list". YOUR_FILES-006: "Upload file button, with a private or public choice". YOUR_FILES-008: "Download, on a file's row". YOUR_FILES-009: "Copy public link, on a public file's row". YOUR_FILES-010: "Delete, in the row's menu" |
| `Dlg-08-Upload.dc.html` | YOUR_FILES-006: "To your own files", "The same dialog from Your files. Private then means only you", with its title and its words |
| `Dlg-06-Confirmations.dc.html` | YOUR_FILES-010: "Delete a file", "From a file's menu, in a workspace's Files and in Your files", whose line the board draws of a workspace's file alone (Design) |
| `Nav-05-Screens.dc.html` | YOUR_FILES-001: Your files, in "Account sidebar", with the capability `files` |
| `Nav-01-Map.dc.html`, `Nav-03-Sidebar.dc.html` | YOUR_FILES-001: the entry `Your files` of the section `Account`, with its icon |

## Behaviors

### The page

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| YOUR_FILES-001 | The window's composition file gives the window's frame the page Your files, whose entry `Your files` stands in the section `Account` of the Account sidebar (NAVIGATION-009), while the capabilities have the feature `files` on, also where the person is in no workspace. Where the feature is off, or the capabilities don't name it, it gives the window's frame no such page, and the area sends no `GET /v1/users/me/files` | ARCH-12, UI-04, ADR-0010 | `your_files_001_` |

### The list

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| YOUR_FILES-002 | The page shows the list of FILE_LIST-001 under the title `Your files`, of the person's own files, which it reads with `GET /v1/users/me/files` and the `limit`, the `search` and the `cursor` that the list asks for (FILE_LIST-003, FILE_LIST-004), and adds no column to it | UI-02, UI-03 | `your_files_002_` |
| YOUR_FILES-003 | The table of the still bars is named `Your files, loading`, and the title of the note of a first read that failed is `Couldn't load your files` (FILE_LIST-002). The search field is named `Search your files`, the words that stand in it while it is empty (FILE_LIST-004). Where there is no file yet, the line is `Files you upload here belong to you, not to a workspace.` (FILE_LIST-005) | UI-03 | `your_files_003_` |
| YOUR_FILES-004 | A frame `user_file.uploaded` has the list read the file that it names, `GET /v1/users/me/files/{file_id}`, and show it, as FILE_LIST-006 says | ARCH-13 | `your_files_004_` |
| YOUR_FILES-005 | A frame `user_file.deleted` has the row of the file that it names go, as FILE_LIST-007 says | ARCH-13 | `your_files_005_` |

### What the person does with a file

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| YOUR_FILES-006 | The dialog of FILE_LIST-012 has the title `Upload to your files` and, of a private file, `Only you can download it.` Its `Upload` sends `POST /v1/users/me/files`, as FILE_LIST-013 says, and the file of the answer shows, as FILE_LIST-014 says | UI-03 | `your_files_006_` |
| YOUR_FILES-007 | The page shows the uploads to the person's own files alone (FILE_LIST-013, FILE_LIST-015), which go on while another page shows, whose own list shows none of them (SHELL-117) | ARCH-13 | `your_files_007_` |
| YOUR_FILES-008 | The button of a file's download has the window download the file's bytes with `GET /v1/users/me/files/{file_id}/content` (FILE_LIST-017). A frame `user_file.deleted` that comes while the window's frame is drawn, whichever page shows, has the window's downloads hear that the file is gone (SHELL-138) | ADR-0070 | `your_files_008_` |
| YOUR_FILES-009 | The public link that the menu of a public file copies (FILE_LIST-018) is the address that answers whoever opens it with the file, `GET /v1/public/user-files/{file_id}`, which the app itself never sends | UI-05 | `your_files_009_` |
| YOUR_FILES-010 | The confirmation of FILE_LIST-020 says of a private file `It is deleted from your files. This can't be undone.`, and its `Delete file` sends `DELETE /v1/users/me/files/{file_id}`, as FILE_LIST-021 says | UI-07 | `your_files_010_` |

## Design

**The page** is in `src/your_files/page.tsx`. `useYourFilesPage` gives the window's composition file the page and its entry, as `navigation`'s `Page`, or none, by the capabilities of `startup`. The person may do everything with their own files, whose operations name no permission, so it gives `file_list` each of them.

**Every frame of the two names is of the person's own files:** the contract sends each to its user's streams alone.

**What has no words on the boards** takes them from what they draw elsewhere: the table's name while it loads, and the note's title, are `App-02-Members-states.dc.html`'s with the person's files in the members' place. The line of the confirmation of a private file, which `Dlg-06-Confirmations.dc.html` draws of a workspace's file as "It is deleted for everyone in Acme.", says where a file of the person's own goes from in the words of the dialog that uploaded it, `Upload to your files`.

## Open design questions

None.

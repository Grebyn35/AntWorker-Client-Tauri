# Workspace files

## Purpose

Workspace files ([the plan](../plan.md#the-areas)): the files that a workspace's members share. This spec covers the area whole: the page Files of the open workspace, the list of its files, which `file_list` draws, with who added each, the upload and the download of a file, the public link of one, and the deletion of one.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/public/workspace-files/{file_id}` | WORKSPACE_FILES-026 |
| `GET /v1/workspaces/{workspace_id}/files` | WORKSPACE_FILES-001, WORKSPACE_FILES-002 |
| `POST /v1/workspaces/{workspace_id}/files` | WORKSPACE_FILES-020 |
| `GET /v1/workspaces/{workspace_id}/files/{file_id}` | WORKSPACE_FILES-008 |
| `GET /v1/workspaces/{workspace_id}/files/{file_id}/content` | WORKSPACE_FILES-025 |
| `DELETE /v1/workspaces/{workspace_id}/files/{file_id}` | WORKSPACE_FILES-014, WORKSPACE_FILES-015 |

| Frame | Behaviors |
|---|---|
| `file.deleted` | WORKSPACE_FILES-009, WORKSPACE_FILES-025 |
| `file.uploaded` | WORKSPACE_FILES-008 |

## Boards

| Board | Behaviors |
|---|---|
| `App-05-Files.dc.html` | WORKSPACE_FILES-002: the title and the table `Files`, with the column `Added by`. WORKSPACE_FILES-003: who added a file, with their picture, and `Someone who left`. WORKSPACE_FILES-004: the search field `Search files`. The rest of the board is `file_list`'s |
| `App-06-Files-states.dc.html` | WORKSPACE_FILES-004: "No files yet", with its line. WORKSPACE_FILES-014 and WORKSPACE_FILES-025: "As a member", who may not delete and may download. WORKSPACE_FILES-026: "Only a public file keeps its menu, for its link". The other states are `file_list`'s |
| `Dlg-08-Upload.dc.html` | WORKSPACE_FILES-020: "From Upload file", with the title and the words of who can download a private file. The rest of the board is `shell`'s, but for "To your own files", which is `your_files`' |
| `Dlg-06-Confirmations.dc.html` | WORKSPACE_FILES-015: "Delete a file", "From a file's menu, in a workspace's Files" |
| `Inv-10-Workspace-files.dc.html` | WORKSPACE_FILES-001: "This page exists only in a fork that keeps the files part", with the permission `files.read`. WORKSPACE_FILES-002 and WORKSPACE_FILES-004: "File list, with search by name". WORKSPACE_FILES-008: `file.uploaded`, after which "The file appears in the list". WORKSPACE_FILES-009: `file.deleted`, after which "The file leaves the list". WORKSPACE_FILES-015: "Delete, in the row's menu". WORKSPACE_FILES-020: "Upload file button, with a private or public choice". WORKSPACE_FILES-025: "Download, on a file's row". WORKSPACE_FILES-026: "Copy public link, on a public file's row" |
| `Nav-05-Screens.dc.html` | WORKSPACE_FILES-001: Files, in "This workspace", with the capability `files` and the permission `files.read` |
| `Nav-01-Map.dc.html`, `Nav-03-Sidebar.dc.html` | WORKSPACE_FILES-001: the entry `Files` of the section `Workspace`, with its icon |

## Behaviors

IDs 005, 006, 007, 010, 011, 012, 016, 017, 022, 023 and 024 are retired.

### The page

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACE_FILES-001 | The window's composition file gives the window's frame the page Files, whose entry `Files` stands in the section `Workspace` (NAVIGATION-003), while the capabilities have the feature `files` on and a workspace is open in which the person may send `GET /v1/workspaces/{workspace_id}/files` (WORKSPACES-024). Where the feature is off, or the capabilities don't name it, where the person may not, and where they are in no workspace, it gives the window's frame no such page, and the area reads no file | ARCH-12, UI-04, ADR-0010 | `workspace_files_001_` |
| WORKSPACE_FILES-013 | Where another workspace opens, the page shows the files of that one, which it reads as WORKSPACE_FILES-002 says, with the search field empty, and the pictures that the rows of the workspace that was open showed go, as SHELL-099 says. The uploads that show are those to that one (WORKSPACE_FILES-021) | ARCH-13 | `workspace_files_013_` |

### The list

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACE_FILES-002 | The page shows the list of FILE_LIST-001 under the title `Files`, of the open workspace's files, which it reads with `GET /v1/workspaces/{workspace_id}/files` and the `limit`, the `search` and the `cursor` that the list asks for (FILE_LIST-003, FILE_LIST-004), and adds the column `Added by` to it, of who added each file (WORKSPACE_FILES-003) | UI-02, UI-03 | `workspace_files_002_` |
| WORKSPACE_FILES-003 | A row's cell `Added by` shows the name of the member whom the file's `uploader_id` names, with their picture (SHELL-110), whom the area reads, `GET /v1/workspaces/{workspace_id}/members/{user_id}`, once for all the files that they added, whatever the case of the ID's letters. It shows a still bar while they are read, `Someone who left` where the file names nobody and where the read is refused with `workspaces.member_not_found`, and nothing after a first read that ended with another failure, of any kind that ARCH-05 names, after which they are read again as the rows change. Where the person may not read a member, it reads nobody, and shows `Someone who left` where the file names nobody, and otherwise nothing, also once that permission went, and reads them anew once it comes back | UI-02, UI-04, ARCH-05, ARCH-13 | `workspace_files_003_` |
| WORKSPACE_FILES-019 | Where a frame `member.updated`, `member.joined`, `member.left` or `member.removed` of the open workspace names someone whom the area read for the list, they are read again, and so is each such person where a frame `stream.opened` says that the stream's replay was cut short, as its `truncated` is `true`. One read of a person is under way at a time: where a frame asks for one during it, its answer is dropped, and they are read once more. After a failure of a read again, of any kind that ARCH-05 names, but a refusal of `workspaces.member_not_found` (WORKSPACE_FILES-003), what showed stays, and where no read had given anything of them, nothing shows | ARCH-05, ARCH-13 | `workspace_files_019_` |
| WORKSPACE_FILES-004 | The table of the still bars is named `Files, loading`, and the title of the note of a first read that failed is `Couldn't load the files` (FILE_LIST-002). The search field is named `Search files`, the words that stand in it while it is empty (FILE_LIST-004). Where there is no file yet, the line is `Files that members upload show up here.` (FILE_LIST-005) | UI-03 | `workspace_files_004_` |
| WORKSPACE_FILES-008 | A frame `file.uploaded` of the open workspace has the list read the file that it names, `GET /v1/workspaces/{workspace_id}/files/{file_id}`, and show it, as FILE_LIST-006 says | ARCH-13 | `workspace_files_008_` |
| WORKSPACE_FILES-009 | A frame `file.deleted` of the open workspace has the row of the file that it names go, as FILE_LIST-007 says | ARCH-13 | `workspace_files_009_` |
| WORKSPACE_FILES-018 | A frame that names another workspace than the open one changes nothing of the list, and has the area read nothing. The IDs of a workspace and of a member are the same whatever the case of their letters | ARCH-13 | `workspace_files_018_` |

### What the person does with a file

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| WORKSPACE_FILES-020 | The person may upload a file (FILE_LIST-012) while they may send `POST /v1/workspaces/{workspace_id}/files` in the open workspace (WORKSPACES-024), which the dialog's `Upload` sends, as FILE_LIST-013 says, and the file of whose answer shows, as FILE_LIST-014 says. The dialog has the title `Upload a file to Acme` and, of a private file, `Only members of Acme can download it.`, after the workspace's name | UI-03, UI-04 | `workspace_files_020_` |
| WORKSPACE_FILES-021 | The page shows the uploads to the open workspace alone (FILE_LIST-013, FILE_LIST-015), which go on while another is open, whose page shows none of them (SHELL-117) | ARCH-13 | `workspace_files_021_` |
| WORKSPACE_FILES-025 | The person may download the files (FILE_LIST-017) while they may send `GET /v1/workspaces/{workspace_id}/files/{file_id}/content` in the open workspace (WORKSPACES-024), with which the window downloads a file's bytes. A frame `file.deleted` that comes while the window's frame is drawn, whichever page shows, has the window's downloads hear that the file is gone (SHELL-138) | UI-04, ADR-0070 | `workspace_files_025_` |
| WORKSPACE_FILES-026 | The menu of a public file has the row `Copy public link` (FILE_LIST-018) for whoever may read the files. The link that it copies is the address that answers whoever opens it with the file, `GET /v1/public/workspace-files/{file_id}`, which the app itself never sends | UI-04, UI-05 | `workspace_files_026_` |
| WORKSPACE_FILES-014 | The person may delete the files (FILE_LIST-019) while they may send `DELETE /v1/workspaces/{workspace_id}/files/{file_id}` in the open workspace (WORKSPACES-024) | UI-04 | `workspace_files_014_` |
| WORKSPACE_FILES-015 | The confirmation of FILE_LIST-020 says of a private file `It is deleted for everyone in Acme. This can't be undone.`, where `Acme` stands for the workspace's name, and its `Delete file` sends `DELETE /v1/workspaces/{workspace_id}/files/{file_id}`, as FILE_LIST-021 says | UI-07 | `workspace_files_015_` |

## Design

**The page** is in `src/workspace_files/page.tsx`. `useWorkspaceFilesPage` gives the window's composition file the page and its entry, as `navigation`'s `Page`, or none, by the capabilities of `startup`, the open workspace of `workspaces` and its answer to whether the person may read the files. The page is drawn anew for each workspace, by the workspace's ID as React's `key`, so that its list and its search go with the workspace that they were of (ARCH-13), and stands in `shell`'s `PicturesWithin`, with which the pictures of its uploaders go.

**Who added a file** is read by `workspaces`' `usePeople`, in `src/workspaces/people.ts`. The contract names a file's uploader by their ID alone, so the page has each uploader of the rows that it shows read as a member of the workspace, one request for each person and not for each file, and held while it shows, since `members`' list may hold none of them and isn't this area's to use (ARCH-11, ARCH-13). Their name stands in `ink`, as the file's does, and `Someone who left` in `ink-2`.

**What has no words on the boards** takes them from the general ones: the table's name while it loads, and the note's title, are `App-02-Members-states.dc.html`'s with the files in the members' place.

## Open design questions

None.

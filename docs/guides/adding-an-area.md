# Adding an area

How a developer adds a part of their own to the client, such as the notes of a project: how the area starts, where each of its pieces goes, and in which order the work goes. An area is a part of the client that has a spec of its own and a directory of its own in each half that holds code of it ([the glossary](../architecture.md#glossary)).

An ID in parentheses names what a sentence follows. A rule, such as ARCH-12, is in the file of [the standards](../standards/README.md#files) that its prefix names, a behavior, such as NAVIGATION-003, in the spec of its area, and an architecture decision record (ADR), such as ADR-0010, in [docs/adr/](../adr/).

The guide is enough to start from: another document is read where a sentence here names it.

## Start it

Look first for what the area is to do in [the plan's areas](../plan.md#the-areas), such as the operation that it asks for: where a row there has it, the area is started by that row's name.

```
just new-area project_notes "Project notes"
```

The page goes among the product's own pages. A third word gives it another place in the window's frame (NAVIGATION-003), as in `just new-area project_notes "Project notes" account`:

| Place | The page's entry stands |
|---|---|
| `own` | At the top of an open workspace's sidebar. A workspace opens on the first of these pages (NAVIGATION-004) |
| `workspace` | In the section `Workspace` of an open workspace's sidebar |
| `account` | In the Account sidebar, which `Account` in the account menu opens (NAVIGATION-009) |

The window's frame has a fourth place, `everyWorkspace`, for the pages that only a superadmin has. A page is moved there by hand, in `pages` of `src/main.ts`.

The task writes what each area starts with (OPS-09). The spec, `project_notes.md` in `docs/spec/`, says what the area guarantees, each behavior with an ID such as `PROJECT_NOTES-001`. The area's directory, `src/project_notes/`, holds these files:

| File | Holds |
|---|---|
| `index.ts` | What the area offers the rest of the window (ARCH-10) |
| `words.ts` | The words that a person reads (UI-03) |
| `page.tsx` | The page, which shows its title, and the hook that gives it to the window's frame |
| `page.test.ts` | The test of the first behavior, whose name starts with `project_notes_001_` (DOC-09) |

It adds the page to its place in `pages` of `src/main.ts`, links the spec from the spec README, and gives the area its row in the plan, where it has none. `just checks` passes from here on, and `just dev` shows the page, once a person is signed in to an API that runs on the machine ([Running the app against an API](../operations/ci.md#running-the-app-against-an-api)).

## The order of the work

1. **The behaviors.** Write what the area is to guarantee into the spec's Behaviors, a row for each thing: one statement that a test can prove, with the IDs of the rules that it follows. [Sections](../spec/README.md#sections) of the spec README says what the spec's other sections hold, and [What a spec is written from](../spec/README.md#what-a-spec-is-written-from) what a page's rows come from: its operations, each answer that they can give, and the boards.
2. **The test.** Write the test that fails, named with the behavior's test prefix. TEST-01 says what a test holds for each kind of part of a statement.
3. **The code,** until the test passes.
4. **The look.** Add the screen to `tests/app/look/photographs/`, in a file of the area that `photographs.rs` beside it names, as `members.rs` is one. Run `just look project_notes`, and read the photographs in `target/look/`.
5. **The changelog.** Add the line of what the area gives a person to `CHANGELOG.md` (DOC-11).
6. **The checks.** `just fmt`, and then `just checks`, which names each rule that it finds broken.

`members` is the area to read beside this guide: a page with a list, a search, a filter and rows that change as the API's stream says. `profile` is one with no list: one thing that the API gives, read and held, whose page changes it with a field, with a file and in a dialog of two steps.

## Where each piece goes

**A page that not everyone has.** The page's hook gives `null` where the person may not open the page, and the page and its entry go (UI-04). `useMaySend` of `workspaces` says whether the open workspace's permissions let the person send an operation, and `useCapabilities` of `startup` which features the deployment has on. `useMembersPage` in `src/members/page.tsx` asks the first.

**What the API gives.** Code asks for an operation by its name, with `send` of `shell`, whose types hold the path, the query and the body, and give the answer's (ARCH-04):

```ts
send({ operation: 'GET /v1/users/me' }).then(
  ({ body }) => show(body),
  (failure: SendFailure) => fail(failure),
);
```

What an operation takes and answers is in `src/contract/requests.ts`, with the types of the bodies in `src/contract/schemas.ts`. Its refusals are in the contract itself, `contract/openapi.json`.

A screen holds what it read once, in its area, and reads it again where a frame says that it changed, and where `stream.opened` says that frames were lost, by its field `truncated`, with `useFrames` of `startup` (ARCH-13). `useHeldRead` of `shell` holds one thing so, as `src/profile/account.tsx` holds the account, and `follow` in `src/workspaces/switcher.tsx` for a list. An operation that the contract's copy doesn't hold comes with a newer copy ([The copy of the contract](../operations/ci.md#the-copy-of-the-contract)). Each operation of the copy stands in one place: the Contract section of the spec whose behavior names it, the plan's row of its area until then, which gives it up to the Contract, or the list of what the client leaves unused, `contract/unused.json` (DOC-14).

**A list** is read a page at a time by `useList` of `shell`, with its search, its filter, its foot and its note, which the area gives its operation and its words. It has a search field where its operation takes `search` (UI-13). `src/workspaces/switcher.tsx` draws a small one, and `src/file_list/page.tsx` one in a table. Where the rows are to come, change and go one by one as frames say, the list is read by `useLiveList` of `shell` instead, to which the area says what each frame says of an item, as `src/members/live.ts` does: a list that reads itself again needs none of that. Where the person does something with an item from its row, the row's menus are `RowMenu` and `RowValue` of `shell`, and a change of the item goes by `changeRow`, as in `src/members/changes.tsx`.

**A failure** has one surface for each kind (UI-05), and `shell` holds each: `toastFailure` for an action of which the person can fix nothing, `FailureLine` for the same in an open dialog, `FailureNote` for what couldn't be read, and `useWait` with `WaitLine` for a button that has to wait. An action that the person can't undo in one step asks first, by `Confirmation` of `shell` (UI-07), as `src/file_list/delete_file.tsx` does. What the person can fix is said beside the field, by the area. The general refusals are answered before the area learns of them, or as UI-06 says.

**The look** comes from the components, in `src/components/`, and from classes that name a token, such as `text-ink-2` and `type-title` (UI-01, UI-02). The boards in `design/export/` draw the template's own pages, with their states and their words: a page that one draws follows it, but for what the product's owner chose otherwise.

**A use of another area.** An area uses another only by its index file, and only where the list in [The code, by area](../architecture.md#the-code-by-area) lets it (ARCH-10, ARCH-11). A new area is one of "Each other area" there. One that needs the open workspace, such as its ID, or `useMaySend`, joins the row of `members`, which may use `workspaces`. What one area does for another that may not use it goes through `src/main.ts` (ARCH-12).

**A state of one workspace** goes as another workspace opens (ARCH-13): the page takes the workspace's ID as React's `key`, as `useMembersPage` does.

## The tests

A window test draws the window's code on a stand-in for the shell, which answers with what the copy of the contract documents (TEST-03, TEST-04). What it needs is in `tests/window/`:

| For | Is in |
|---|---|
| The whole window, as `src/main.ts` starts it, signed in and in the workspace Acme | `window.ts`: `shellOfTheWindow` and `startTheWindow` |
| One component of the area | `draw.ts`: `draw`, on `shellTakingLines` of `shell.ts`, whose `replies` give an operation's answers. `drawInStart` of `window_frame_reads.ts` draws one that takes frames |
| A failure of each kind, one after the other | `answers.ts`: `failuresOfEachKind` |
| Pressing a control, and reading that it works, waits or is disabled | `controls.ts` |
| Opening the account menu or the Account sidebar, and reading the title of the page that shows | `window_frame.tsx` |
| Changing a list's search, and the cursor of its next page | `list.tsx` |
| The page of the open workspace that an area gives, drawn on its own | `workspace_page.tsx` |
| Sending frames to a page that shows a list in a table, and reading the table's rows and the names of its columns | `table.ts` |
| Reading that still bars show, that one part stands under or beside another, or that a state in the middle of a test passes the accessibility check | `page.ts` |
| Choosing from a menu of a row, and reading what one offers | `row_menus.ts` |
| Time that passes | `clock.ts` |

A test of the whole window picks the entries that it means among those of the sidebar's section, and doesn't say by a page's name which one stands first: a product has pages of its own beside them, as the copy of `just check-rename` has.

As a test ends, the support takes away what the test drew, and fails it where the page breaks the accessibility check (UI-11). A behavior that takes the built app, such as what the webview does with a key, has an app test in `tests/app/app/project_notes/` (TEST-02).

## A part of the shell

Most areas have none: the shell sends every operation as it is. An area that does something on the device, or decides something before the window learns of it, has one, and `startup` is the area to read:

1. Its directory, `src-tauri/src/project_notes/`, whose `mod.rs` gives a Tauri plugin named for the area, with its commands (ARCH-17).
2. Its line in `src-tauri/src/lib.rs`, the shell's composition file, which joins the plugin.
3. Its commands in three more places, which a check holds to each other (SEC-04): a list `PROJECT_NOTES_COMMANDS` in `src-tauri/build.rs`, a grant of each in `src-tauri/capabilities/main.json`, and the function in `src/shell/bridge.ts` that sends it (ARCH-01).
4. Its shell tests, in `src-tauri/tests/project_notes/`, with the module in `src-tauri/tests/main.rs`.
5. What it reaches of the system is behind the trait `Device`, so that a test can stand in for it (TEST-03, ARCH-16).

## Taking an area away

An area is taken out by hand: its directories in `src/`, `src-tauri/src/` and the tests, its spec with the link in the spec README, its row in the plan, or its operations moved to `contract/unused.json` with the reason, and its lines in `src/main.ts` and `src-tauri/src/lib.rs`. A search for the area's name then finds what still speaks of it, such as an app test that opens its page, and `just ci` shows whether the rest holds (ADR-0010).

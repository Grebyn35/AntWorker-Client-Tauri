// What the window tests of a list of files share (TEST-07): how a test reads the rows of the table that
// shows, finds the search field, opens the menu of a file, the confirmation of its deletion and the
// dialog that uploads one, whichever area's files they are; the operations of a person's own files, five
// of them, and the frames that name one; and a page of them, as an area draws one of what `file_list`
// gives, which `file_list`'s own tests draw, on a stand-in whose reads of the list the test gives. This
// file uses `file_list` and the areas that it may use alone, so that the tests of `file_list` reach no
// other area through it.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, type ReactNode, useState } from 'react';
import { expect } from 'vitest';
import type { Capabilities, File, Frame, UserFile } from '../../src/contract';
import { type FileFrames, FilesPage, useDeletionsOfDownloads, useFileList } from '../../src/file_list';
import { type ChosenFile, HeldTransfers, send, Toasts, useUploads } from '../../src/shell';
import { INTERNAL_ERROR } from './answers';
import { downloadsOf, holdsDownloads, PLACE, type SentDownload } from './downloads';
import { changeTheSearch, SECOND } from './list';
import { type Reply, type StandInShell, shellTakingLines } from './shell';
import { capabilities, read, signedIn, startedOn, USER } from './start';
import { giveSystemTheme } from './system';
import { rowsIn, wordsIn, wordsShownIn } from './table';
import { chooses, dialogsButton, picks } from './uploads';

export { SECOND, THIRD } from './list';
export { sends } from './table';

/** The operation that lists a person's own files. */
export const OWN_FILES = 'GET /v1/users/me/files';

/** The operation that reads one of them. */
export const OWN_FILE = 'GET /v1/users/me/files/{file_id}';

/** The operation that reads the bytes of one. */
export const OWN_CONTENT = 'GET /v1/users/me/files/{file_id}/content';

/** The operation that uploads one. */
export const UPLOAD_OWN = 'POST /v1/users/me/files';

/** The operation that deletes one. */
export const DELETE_OWN = 'DELETE /v1/users/me/files/{file_id}';

/** Capabilities of a deployment that offers files. */
export const WITH_FILES: Capabilities = { ...capabilities, features: { email: true, files: true } };

/** Olivia's private report, uploaded last, as the copy of the contract documents a file of a person's own. */
export const OWN_REPORT: UserFile = {
  id: '3f2e1d0c-9b8a-4765-8432-1f0e9d8c7b6a',
  user_id: USER,
  name: 'Q3 report.pdf',
  media_type: 'application/pdf',
  size_bytes: 1_200_000,
  visibility: 'private',
  content_url: '/v1/users/me/files/f/content?expires=1',
  content_url_expires_at: '2026-12-25T11:00:00Z',
  created_at: '2026-12-02T10:00:00Z',
};

/** Her public logo. */
export const OWN_LOGO: UserFile = {
  ...OWN_REPORT,
  id: '6a5b4c3d-2e1f-4098-a7b6-c5d4e3f2a1b0',
  name: 'logo.png',
  media_type: 'image/png',
  size_bytes: 48_000,
  visibility: 'public',
  content_url: '/v1/public/user-files/6a5b4c3d-2e1f-4098-a7b6-c5d4e3f2a1b0',
  content_url_expires_at: null,
  created_at: '2026-11-28T10:00:00Z',
};

/** Her notes. */
export const OWN_NOTES: UserFile = {
  ...OWN_REPORT,
  id: '9d8c7b6a-5f4e-4d3c-8b2a-190807f6e5d4',
  name: 'notes.txt',
  media_type: 'text/plain',
  size_bytes: 2_000,
  created_at: '2026-11-20T10:00:00Z',
};

/** Her handbook, the oldest. */
export const OWN_HANDBOOK: UserFile = {
  ...OWN_REPORT,
  id: 'c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f',
  name: 'handbook.pdf',
  size_bytes: 3_400_000,
  created_at: '2026-06-14T10:00:00Z',
};

/** Her plan, which no list holds until it is uploaded, after the report. */
export const OWN_PLAN: UserFile = {
  ...OWN_REPORT,
  id: 'e5f60718-293a-4b4c-9d5e-6f708192a3b4',
  name: 'plan.pdf',
  size_bytes: 210_000,
  created_at: '2026-12-22T10:00:00Z',
};

/** A file of which the area of the list that the tests draw says that it is none of the list's, though a frame names it. */
export const ANOTHERS: UserFile = {
  ...OWN_REPORT,
  id: '7b8c9d0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e',
  name: 'report of another.pdf',
};

/** The read of a page of the person's own files, with `asked` in its query. */
export function ownAsked(asked: { readonly search?: string; readonly cursor?: string } = {}) {
  return { operation: OWN_FILES, query: { limit: 50, ...asked } };
}

/** The answer of 200 to {@link OWN_FILES} with `items`, and `nextCursor`, its `next_cursor`. */
export function ownPage(nextCursor: string | null, ...items: UserFile[]) {
  return { kind: 'success', status: 200, body: { items, next_cursor: nextCursor } } as const;
}

/** The answer of 200 to {@link OWN_FILES} with `items`, on its last page. */
export function ownRead(...items: UserFile[]) {
  return ownPage(null, ...items);
}

/** The request of `operation` of `file`, as the stand-in takes it. */
export function askedOfOwn(operation: typeof OWN_FILE | typeof DELETE_OWN, { id }: UserFile) {
  return { operation, path: { file_id: id } };
}

/** The ID of each frame of an event that the tests give. */
const FRAME_ID = '5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e8f';

/** The frame `event` that names `file`. */
export function ownFrame(
  event: 'user_file.uploaded' | 'user_file.deleted',
  { id }: Pick<UserFile, 'id'>,
): Frame {
  return { event, id: FRAME_ID, data: { file_id: id }, trace_id: null };
}

/**
 * Draws `page`, a page of the person's own files, as the window's composition file draws one, beside the
 * region of the toasts, in a deployment that offers files, on a system whose settings are light and full
 * motion, on a stand-in whose reads of the list give `replies`, in turn, once the first is sent, and
 * gives the stand-in.
 */
export async function ownFilesDrawn(page: ReactNode, ...replies: Reply[]): Promise<StandInShell> {
  giveSystemTheme(window, false);
  const shell = shellTakingLines();
  shell.replies(OWN_FILES, ...replies);
  startedOn(
    shell,
    [read(WITH_FILES)],
    [signedIn],
    <>
      <HeldTransfers>
        <main>{page}</main>
      </HeldTransfers>
      <Toasts />
    </>,
  );
  await waitFor(() => expect(shell.requestsOf(OWN_FILES)).toHaveLength(1));
  return shell;
}

/** What the person may do with the files of the page of a test. */
interface May {
  readonly upload: boolean;
  readonly download: boolean;
  readonly delete: boolean;
}

/** What they may do where a test says nothing. */
const EVERYTHING: May = { upload: true, download: true, delete: true };

/** What changes what the person may do on the page that is drawn. */
let change: (may: May) => void = () => undefined;

/** Has the person be let do everything with the files of the page that is drawn, but what `may` says. */
export function letsThem(may: Partial<May>): void {
  act(() => change({ ...EVERYTHING, ...may }));
}

/** What a test says of its page: what the person may not do on it, and whether the area adds a column. */
interface OfThePage {
  readonly may?: Partial<May>;
  /** Whether the page has the area's column `Kind`, which says a file's media type. */
  readonly column?: boolean;
}

/** The frames that name the files of the page, which are none that name {@link ANOTHERS}. */
const FRAMES: FileFrames = {
  uploaded: 'user_file.uploaded',
  deleted: 'user_file.deleted',
  names: ({ data }) => ('file_id' in data && data.file_id !== ANOTHERS.id ? data.file_id : null),
};

/** The page of a list of files, as an area draws one of the person's own files by what `file_list` gives. */
function Files({ may: first = {}, column = false }: OfThePage) {
  const [may, setMay] = useState<May>({ ...EVERYTHING, ...first });
  change = setMay;
  useDeletionsOfDownloads(FRAMES);
  const files = useFileList<UserFile>(
    {
      page: (query) => send({ operation: OWN_FILES, query }),
      file: (id) => send({ operation: OWN_FILE, path: { file_id: id } }),
    },
    FRAMES,
  );
  const { begin, ...uploads } = useUploads('files');
  return (
    <FilesPage
      files={files}
      words={{
        title: 'Files',
        loading: 'Files, loading',
        search: 'Search files',
        couldntLoad: "Couldn't load the files",
        showUpHere: 'The files show up here.',
        uploadTo: 'Upload a file to Acme',
        whoDownloads: 'Only some can download it.',
        whatIsLost: 'It is lost.',
      }}
      column={column ? { title: 'Kind', cell: ({ media_type: kind }) => kind } : null}
      uploads={uploads}
      uploadFile={
        may.upload
          ? (chosen, visibility, done) =>
              begin({ operation: UPLOAD_OWN, query: { visibility } }, chosen, ({ body }) => done(body))
          : null
      }
      bytesOf={may.download ? (id) => ({ operation: OWN_CONTENT, path: { file_id: id } }) : null}
      deleteFile={may.delete ? (id) => send({ operation: DELETE_OWN, path: { file_id: id } }) : null}
    />
  );
}

/** What has the page that is drawn go, or come back. */
let show: (page: 'files' | 'another') => void = () => undefined;

/** Has the person leave the page of the list of files, as for another page of the window's frame. */
export function leavesThePage(): void {
  act(() => show('another'));
}

/** Has the person come back to the page of the list of files, which they left ({@link leavesThePage}). */
export function comesBackToThePage(): void {
  act(() => show('files'));
}

/** The page of a list of files, or another page while the person has left it ({@link leavesThePage}). */
function Pages(of: OfThePage) {
  const [page, setPage] = useState<'files' | 'another'>('files');
  show = setPage;
  return page === 'files' ? <Files {...of} /> : <h1>Another page</h1>;
}

/** Draws the page of the list of files that `of` says, as {@link ownFilesDrawn} draws one. */
export function filesDrawnFor(of: OfThePage, ...replies: Reply[]): Promise<StandInShell> {
  return ownFilesDrawn(<Pages {...of} />, ...replies);
}

/** Draws the page of a list of files, on which the person may do everything. */
export function filesDrawn(...replies: Reply[]): Promise<StandInShell> {
  return filesDrawnFor({}, ...replies);
}

/**
 * Draws the page of a list of files, as {@link filesDrawn} does, whose first read answers `first`, with no
 * next page, and whose reads after it give `replies`, in turn, once it shows a row of each of `first`.
 */
export async function filesOf(first: readonly UserFile[], ...replies: Reply[]): Promise<StandInShell> {
  const shell = await filesDrawn(ownRead(...first), ...replies);
  await filesShown(first.length);
  return shell;
}

/** Draws the list of the report and the logo, as {@link filesOf} does, whose reads after the first give `replies`, in turn. */
export function filesOfTwo(...replies: Reply[]): Promise<StandInShell> {
  return filesOf([OWN_REPORT, OWN_LOGO], ...replies);
}

/**
 * Draws the page of a list of files, as {@link filesOf} does, where the first read's answer holds the
 * cursor of the next page, {@link SECOND}.
 */
export async function filesWithNextPage(
  first: readonly UserFile[],
  ...replies: Reply[]
): Promise<StandInShell> {
  const shell = await filesDrawn(ownPage(SECOND, ...first), ...replies);
  await filesShown(first.length);
  return shell;
}

/** What the tests read of a file by which they find its row. */
type Named = Pick<UserFile, 'name'>;

/** The name of the table of the files, whichever area's they are, which the table of the still bars, `Files, loading`, hasn't. */
const TABLE = /files$/i;

/** The rows of the table of the files, but its header's. */
export function fileRows(): HTMLElement[] {
  return rowsIn(TABLE);
}

/** The words of the cells of each row, as `wordsIn` of `table.ts` gives them, once the table shows `count` rows. */
export function rowsShown(count: number): Promise<string[][]> {
  return wordsShownIn(TABLE, count);
}

/** The names of the files that the rows show now, in their order. */
export function filesNow(): (string | undefined)[] {
  return wordsIn(TABLE).map(([name]) => name);
}

/** The names of the files that the rows show, as {@link filesNow} gives them, once the table shows `count` rows. */
export async function filesShown(count: number): Promise<(string | undefined)[]> {
  await rowsShown(count);
  return filesNow();
}

/** The row of the table that shows `file`, by its name, or `undefined` where none does. */
export function rowOf({ name }: Named): HTMLElement | undefined {
  return fileRows().find((row) => within(row).queryByText(name) !== null);
}

/** The search field of the page. */
export function field(): HTMLInputElement {
  return screen.getByRole('searchbox') as HTMLInputElement;
}

/** Has a person type `words` in the search field, as `changeTheSearch` of `list.tsx` changes it. */
export function searchFor(words: string): Promise<void> {
  return changeTheSearch((person) => person.type(field(), words));
}

/** Has a person search the list for `words`, whose first page then has a next one, and presses `Load more` once that shows. */
export async function searchesForMore(words: string): Promise<void> {
  await searchFor(words);
  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
}

/**
 * The words that are the area's own of a list whose first read of `list` waits on `shell`, in turn as that
 * read goes on, as it fails, and as the next one gives `none`, no file: the name of the table of the still
 * bars, the title of the note, the name of the search field, what stands in the field, and what the place
 * of no file says.
 */
export async function wordsOfTheList(
  shell: StandInShell,
  list: Parameters<StandInShell['replies']>[0],
  none: Reply,
): Promise<(string | null)[]> {
  const loading = screen.getByRole('grid').getAttribute('aria-label');
  shell.replies(list, none);
  await act(async () => shell.answerWaiting(list, INTERNAL_ERROR));
  const note = (await screen.findByRole('alert')).firstElementChild?.textContent ?? null;
  const search = [field().getAttribute('aria-label'), field().placeholder];
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  const empty = await screen.findByText('No files yet');
  return [loading, note, ...search, empty.nextElementSibling?.textContent ?? null];
}

/** The answer of 200 to a read of `file`. */
export function fileRead(file: UserFile | File) {
  return { kind: 'success', status: 200, body: file } as const;
}

/** The answer to a read of a file, to its deletion or to its download, that says that there is no such file. */
export const NO_SUCH_FILE = { kind: 'refusal', status: 404, code: 'files.not_found' } as const;

/** The answer of 201 to an upload, which made `file`. */
export function fileUploaded(file: UserFile | File) {
  return { kind: 'success', status: 201, body: file } as const;
}

/** The answer of 204 to the deletion of a file. */
export const DELETED = { kind: 'success', status: 204, body: null } as const;

/** `file` by its ID in capitals. */
export function inCapitals<F extends Pick<UserFile, 'id'>>(file: F): F {
  return { ...file, id: file.id.toUpperCase() };
}

/** The buttons `Upload file` that show: the page's, and that of the place with no file yet, in that order. */
export function uploadButtons(): HTMLElement[] {
  return screen.queryAllByRole('button', { name: 'Upload file' });
}

/** Olivia's plan, as they pick it in the system's file picker. */
export const PLAN_PICKED: ChosenFile = { file: 7, name: OWN_PLAN.name, size: OWN_PLAN.size_bytes };

/** Chooses `picked` in the dialog that the button `Upload file` at `at` of those that show opens, on `shell`. */
export async function choosesToUpload(shell: StandInShell, at: number, picked: ChosenFile): Promise<void> {
  picks(shell, picked);
  await userEvent.click(uploadButtons()[at] as HTMLElement);
  await screen.findByRole('dialog', { name: /^Upload (a file )?to / });
  await chooses(picked);
}

/** Uploads `picked` by the button `Upload file` at `at` of those that show, once chosen as {@link choosesToUpload} says. */
export async function uploads(shell: StandInShell, at: number, picked: ChosenFile): Promise<void> {
  await choosesToUpload(shell, at, picked);
  await userEvent.click(dialogsButton('Upload'));
}

/** Downloads `file` to {@link PLACE} by the button of its row, and gives the downloads that the window sent to `shell`. */
export async function downloads(shell: StandInShell, { name }: Named): Promise<SentDownload[]> {
  holdsDownloads(shell, PLACE);
  await userEvent.click(screen.getByRole('button', { name: `Download ${name}` }));
  return downloadsOf(shell);
}

/** Copies the public link of `file` by its menu, and gives what the window asked `shell` to copy. */
export async function copiesTheLinkOf(shell: StandInShell, file: Named): Promise<unknown[]> {
  shell.answer('copy_public_link', () => null);
  await userEvent.click(within(await openMenuOf(file)).getByRole('menuitem', { name: 'Copy public link' }));
  return shell.inputsOf('copy_public_link');
}

/** The button that opens the menu of `file`, or `null` where its row has none. */
export function menuButtonOf({ name }: Named): HTMLElement | null {
  return screen.queryByRole('button', { name: `Actions for ${name}` });
}

/** Opens the menu of `file` with a press of its button, and gives the menu. */
export async function openMenuOf(file: Named): Promise<HTMLElement> {
  await userEvent.click(menuButtonOf(file) as HTMLElement);
  return screen.findByRole('menu', { name: `Actions for ${file.name}` });
}

/** The words of each row of `menu`, and `line` for the line between two, in their order. */
export function rowsOfMenu(menu: HTMLElement): (string | null)[] {
  return [...menu.children].map((row) =>
    row.getAttribute('role') === 'separator' ? 'line' : row.textContent,
  );
}

/** The confirmation of a deletion that is open, or `null` where none is: a toast has the role of one too. */
export function confirmation(): HTMLElement | null {
  return screen.queryByRole('alertdialog', { name: /^Delete .*\?$/ });
}

/** The button named `name` of the confirmation that is open. */
export function confirmationsButton(name: string): HTMLElement {
  return within(confirmation() as HTMLElement).getByRole('button', { name });
}

/** Opens the confirmation of the deletion of `file` by its menu, and gives the confirmation. */
export async function askToDelete(file: Named): Promise<HTMLElement> {
  await userEvent.click(within(await openMenuOf(file)).getByRole('menuitem', { name: 'Delete' }));
  return screen.findByRole('alertdialog', { name: `Delete ${file.name}?` });
}

/** Presses `Delete file` in the confirmation that is open. */
export async function confirmTheDeletion(): Promise<void> {
  await userEvent.click(confirmationsButton('Delete file'));
}

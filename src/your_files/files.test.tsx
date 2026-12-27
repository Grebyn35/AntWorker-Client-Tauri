import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import {
  askedOfOwn,
  askToDelete,
  choosesToUpload,
  confirmation,
  confirmTheDeletion,
  copiesTheLinkOf,
  DELETE_OWN,
  DELETED,
  downloads,
  fileRead,
  filesNow,
  filesShown,
  fileUploaded,
  OWN_CONTENT,
  OWN_FILE,
  OWN_FILES,
  OWN_LOGO,
  OWN_PLAN,
  OWN_REPORT,
  ownAsked,
  ownFilesDrawn,
  ownFrame,
  ownPage,
  ownRead,
  PLAN_PICKED,
  rowsShown,
  SECOND,
  searchesForMore,
  UPLOAD_OWN,
  uploadButtons,
  uploads,
  wordsOfTheList,
} from '../../tests/window/file_list';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { reduceMotion } from '../../tests/window/system';
import { columnsOf, sends } from '../../tests/window/table';
import { dialogsButton, uploadDialog, uploadsOf } from '../../tests/window/uploads';
import { followRegion } from '../components';
import { useYourFilesPage } from '.';

/** The page that the area gives, as the window's frame shows it. */
function Page() {
  return useYourFilesPage()?.page;
}

/** Draws the page Your files, whose list's reads give `replies`, in turn. */
function drawn(...replies: Reply[]): Promise<StandInShell> {
  return ownFilesDrawn(<Page />, ...replies);
}

/** Draws the page of the report and the logo, whose rows go at once. */
async function drawnOfTwo(): Promise<StandInShell> {
  const shell = await drawn(ownRead(OWN_REPORT, OWN_LOGO));
  reduceMotion();
  await filesShown(2);
  return shell;
}

test('your_files_002_the_page_shows_a_row_of_each_file_of_the_persons_own_with_no_column_of_who_added_it', async () => {
  followRegion('SE');
  const shell = await drawnOfTwo();

  const rows = await rowsShown(2);

  expect(rows.map((row) => row.slice(0, 4))).toEqual([
    ['Q3 report.pdf', '1,2 MB', '2 Dec 2026', 'Private'],
    ['logo.png', '48 KB', '28 Nov 2026', 'Public'],
  ]);
  const table = screen.getByRole('grid', { name: 'Your files' });
  expect(columnsOf(table)).toEqual(['Name', 'Size', 'Added', 'Visibility', 'Actions']);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Your files');
  expect(shell.requestsOf(OWN_FILES)).toEqual([ownAsked()]);
});

test('your_files_002_the_files_are_read_with_the_search_and_with_the_cursor_of_the_next_page', async () => {
  const shell = await drawn(ownRead(OWN_REPORT), ownPage(SECOND, OWN_REPORT), ownRead(OWN_LOGO));
  await filesShown(1);

  await searchesForMore('o');

  expect(await filesShown(2)).toEqual(['Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(OWN_FILES).slice(1)).toEqual([
    ownAsked({ search: 'o' }),
    ownAsked({ search: 'o', cursor: SECOND }),
  ]);
});

test('your_files_003_the_list_loads_fails_searches_and_comes_up_empty_in_the_words_of_the_persons_own_files', async () => {
  const shell = await drawn({ kind: 'waits' });

  const words = await wordsOfTheList(shell, OWN_FILES, ownRead());

  expect(words).toEqual([
    'Your files, loading',
    "Couldn't load your files",
    'Search your files',
    'Search your files',
    'Files you upload here belong to you, not to a workspace.',
  ]);
});

test('your_files_004_a_file_that_was_uploaded_on_any_device_is_read_and_its_row_comes', async () => {
  const shell = await drawnOfTwo();
  shell.replies(OWN_FILE, fileRead(OWN_PLAN));

  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN));

  expect(await filesShown(3)).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(OWN_FILE)).toEqual([askedOfOwn(OWN_FILE, OWN_PLAN)]);
});

test('your_files_005_the_row_of_a_file_that_was_deleted_on_any_device_goes', async () => {
  const shell = await drawnOfTwo();

  await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));

  expect(filesNow()).toEqual(['logo.png']);
});

test('your_files_006_a_file_is_uploaded_to_the_persons_own_files_in_their_words', async () => {
  const shell = await drawnOfTwo();
  shell.replies(UPLOAD_OWN, { kind: 'waits' });

  await userEvent.click(uploadButtons()[0] as HTMLElement);

  const dialog = await screen.findByRole('dialog', { name: 'Upload to your files' });
  expect(within(dialog).getByText('Only you can download it.')).toBeDefined();
  await userEvent.click(dialogsButton('Cancel'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await uploads(shell, 0, PLAN_PICKED);
  expect(uploadsOf(shell)).toMatchObject([
    { request: { operation: UPLOAD_OWN, query: { visibility: 'private' } }, file: PLAN_PICKED.file },
  ]);
  expect(await filesShown(3)).toEqual(['plan.pdf0%', 'Q3 report.pdf', 'logo.png']);
  await act(async () => shell.answerWaiting(UPLOAD_OWN, fileUploaded(OWN_PLAN)));
  expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(OWN_FILE)).toEqual([]);
});

test('your_files_006_a_file_that_the_person_makes_public_is_uploaded_as_a_public_one', async () => {
  const shell = await drawnOfTwo();
  shell.replies(UPLOAD_OWN, { kind: 'waits' });
  await choosesToUpload(shell, 0, PLAN_PICKED);
  await userEvent.click(within(uploadDialog()).getByRole('radio', { name: /^Public/ }));

  await userEvent.click(dialogsButton('Upload'));

  expect(uploadsOf(shell)[0]?.request).toEqual({ operation: UPLOAD_OWN, query: { visibility: 'public' } });
});

test('your_files_008_a_press_downloads_a_file_of_the_persons_own', async () => {
  const shell = await drawnOfTwo();

  const [sent] = await downloads(shell, OWN_REPORT);

  expect(sent?.request).toEqual({ operation: OWN_CONTENT, path: { file_id: OWN_REPORT.id } });
});

test('your_files_009_the_menu_of_a_public_file_copies_the_link_that_the_api_gave_it', async () => {
  const shell = await drawnOfTwo();

  expect(await copiesTheLinkOf(shell, OWN_LOGO)).toEqual([{ file: OWN_LOGO.content_url }]);
});

test('your_files_010_the_confirmation_says_what_is_lost_of_a_private_file_and_delete_file_deletes_it', async () => {
  const shell = await drawnOfTwo();
  shell.replies(DELETE_OWN, DELETED);
  const asked = await askToDelete(OWN_REPORT);
  expect(within(asked).getByText("It is deleted from your files. This can't be undone.")).toBeDefined();

  await confirmTheDeletion();

  await waitFor(() => expect(confirmation()).toBeNull());
  expect(filesNow()).toEqual(['logo.png']);
  expect(shell.requestsOf(DELETE_OWN)).toEqual([askedOfOwn(DELETE_OWN, OWN_REPORT)]);
});

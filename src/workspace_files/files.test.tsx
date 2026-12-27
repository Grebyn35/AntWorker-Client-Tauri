import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { GONE } from '../../tests/window/answers';
import { holdsDownloads, PLACE } from '../../tests/window/downloads';
import { settled } from '../../tests/window/draw';
import {
  askToDelete,
  confirmation,
  confirmTheDeletion,
  copiesTheLinkOf,
  DELETED,
  downloads,
  fileRead,
  filesNow,
  filesShown,
  fileUploaded,
  menuButtonOf,
  openMenuOf,
  PLAN_PICKED,
  rowsOfMenu,
  rowsShown,
  SECOND,
  searchesForMore,
  uploadButtons,
  uploads,
  wordsOfTheList,
} from '../../tests/window/file_list';
import {
  ACME_AS_A_MEMBER,
  ACME_WITH_FILES,
  ADAM,
  askedOf,
  DELETE_FILE,
  FILE,
  FILES,
  fileFrame,
  filesAsked,
  filesDrawn,
  filesDrawnFor,
  filesOf,
  filesOfTwo,
  filesRead,
  HANDBOOK,
  LOGO,
  MEMBER,
  MIA,
  memberRead,
  NOTES,
  OLIVIA,
  PLAN,
  REPORT,
  UPLOAD_FILE,
} from '../../tests/window/files';
import { reduceMotion } from '../../tests/window/system';
import { columnsOf, sends } from '../../tests/window/table';
import { dialogsButton, uploadsOf } from '../../tests/window/uploads';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME, filesPage, SIDE_PROJECT } from '../../tests/window/workspaces';
import { followRegion } from '../components';
import type { WorkspaceItem } from '../contract';

/** Acme, whose person may read its files and its members, and upload none. */
const ACME_WITH_NO_UPLOAD: WorkspaceItem = {
  ...ACME_WITH_FILES,
  permissions: ACME_WITH_FILES.permissions.filter((permission) => permission !== 'files.upload'),
};

test('workspace_files_002_the_page_shows_a_row_of_each_file_with_who_added_it_beside_its_size', async () => {
  followRegion('SE');
  const shell = await filesDrawn({ kind: 'waits' });
  shell.replies(MEMBER, memberRead(OLIVIA), memberRead(ADAM), memberRead(MIA));

  await act(async () => shell.answerWaiting(FILES, filesRead(REPORT, LOGO, NOTES, HANDBOOK)));

  await waitFor(async () =>
    expect((await rowsShown(4)).map((row) => row.slice(0, 5))).toEqual([
      ['Q3 report.pdf', '1,2 MB', 'Olivia Owner', '2 Dec 2026', 'Private'],
      ['logo.png', '48 KB', 'Adam Admin', '28 Nov 2026', 'Public'],
      ['notes.txt', '2 KB', 'Mia Member', '20 Nov 2026', 'Private'],
      ['handbook.pdf', '3,4 MB', 'Someone who left', '14 Jun 2026', 'Private'],
    ]),
  );
  const table = screen.getByRole('grid', { name: 'Files' });
  expect(columnsOf(table)).toEqual(['Name', 'Size', 'Added by', 'Added', 'Visibility', 'Actions']);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Files');
  expect(shell.requestsOf(FILES)).toEqual([filesAsked()]);
});

test('workspace_files_002_the_files_are_read_with_the_search_and_with_the_cursor_of_the_next_page', async () => {
  const shell = await filesOf([REPORT], filesPage(SECOND, REPORT), filesRead(LOGO));

  await searchesForMore('o');

  expect(await filesShown(2)).toEqual(['Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(FILES).slice(1)).toEqual([
    filesAsked({ search: 'o' }),
    filesAsked({ search: 'o', cursor: SECOND }),
  ]);
});

test('workspace_files_004_the_list_loads_fails_searches_and_comes_up_empty_in_the_words_of_a_workspaces_files', async () => {
  const shell = await filesDrawn({ kind: 'waits' });

  const words = await wordsOfTheList(shell, FILES, filesRead());

  expect(words).toEqual([
    'Files, loading',
    "Couldn't load the files",
    'Search files',
    'Search files',
    'Files that members upload show up here.',
  ]);
});

test('workspace_files_008_a_file_that_was_uploaded_to_the_workspace_is_read_and_its_row_comes', async () => {
  const shell = await filesOf([REPORT]);
  shell.replies(FILE, fileRead(PLAN));

  await sends(shell, fileFrame('file.uploaded', PLAN, ACME.id.toUpperCase()));

  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
  expect(shell.requestsOf(FILE)).toEqual([askedOf(FILE, PLAN)]);
});

test('workspace_files_009_the_row_of_a_file_that_was_deleted_from_the_workspace_goes', async () => {
  const shell = await filesOfTwo();
  reduceMotion();

  await sends(shell, fileFrame('file.deleted', REPORT, ACME.id.toUpperCase()));

  expect(filesNow()).toEqual(['logo.png']);
});

test('workspace_files_018_a_frame_of_another_workspace_changes_nothing', async () => {
  const shell = await filesOfTwo();
  reduceMotion();

  await sends(
    shell,
    fileFrame('file.uploaded', PLAN, SIDE_PROJECT.id),
    fileFrame('file.deleted', REPORT, SIDE_PROJECT.id),
  );
  await settled();

  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(FILE)).toEqual([]);
});

test('workspace_files_020_a_file_is_uploaded_to_the_workspace_in_the_words_of_its_name', async () => {
  const shell = await filesOfTwo();
  shell.replies(UPLOAD_FILE, { kind: 'waits' });

  await userEvent.click(uploadButtons()[0] as HTMLElement);

  const dialog = await screen.findByRole('dialog', { name: 'Upload a file to Acme' });
  expect(within(dialog).getByText('Only members of Acme can download it.')).toBeDefined();
  await userEvent.click(dialogsButton('Cancel'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await uploads(shell, 0, PLAN_PICKED);
  expect(uploadsOf(shell)).toMatchObject([
    {
      request: { operation: UPLOAD_FILE, path: { workspace_id: ACME.id }, query: { visibility: 'private' } },
      file: PLAN_PICKED.file,
    },
  ]);
});

test('workspace_files_020_the_file_that_the_api_made_of_the_upload_shows_with_no_read_of_it', async () => {
  const shell = await filesOfTwo();
  shell.replies(UPLOAD_FILE, { kind: 'waits' });
  await uploads(shell, 0, PLAN_PICKED);
  expect(await filesShown(3)).toEqual(['plan.pdf0%', 'Q3 report.pdf', 'logo.png']);

  await act(async () => shell.answerWaiting(UPLOAD_FILE, fileUploaded(PLAN)));

  expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(FILE)).toEqual([]);
});

test('workspace_files_020_the_buttons_that_upload_a_file_show_while_the_person_may_upload_one', async () => {
  const shell = await filesDrawnFor({ workspace: ACME_WITH_NO_UPLOAD }, filesRead());
  await screen.findByText('No files yet');
  expect(uploadButtons()).toEqual([]);
  shell.replies(BY_ID, workspaceRead(ACME_WITH_FILES));

  await sends(shell, workspaceUpdated(ACME.id));

  await waitFor(() => expect(uploadButtons()).toHaveLength(2));
});

test('workspace_files_025_a_member_downloads_a_file_of_the_workspace', async () => {
  const shell = await filesDrawnFor({ workspace: ACME_AS_A_MEMBER }, filesRead(REPORT));
  await filesShown(1);

  const [sent] = await downloads(shell, REPORT);

  expect(sent?.request).toEqual({
    operation: 'GET /v1/workspaces/{workspace_id}/files/{file_id}/content',
    path: { workspace_id: ACME.id, file_id: REPORT.id },
  });
});

test('workspace_files_025_a_download_that_is_refused_with_a_general_not_found_leaves_the_files_row', async () => {
  const shell = await filesOfTwo();
  reduceMotion();
  shell.replies(BY_ID, workspaceRead(ACME_WITH_FILES));
  const ends = holdsDownloads(shell, PLACE);
  await userEvent.click(screen.getByRole('button', { name: 'Download Q3 report.pdf' }));

  await ends.failed(0, { ...GONE, errors: [], trace_id: '0'.repeat(32) });

  expect(await screen.findByText("Couldn't download Q3 report.pdf")).toBeDefined();
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
});

test('workspace_files_026_the_menu_of_a_public_file_copies_the_link_that_the_api_gave_it_for_a_member_too', async () => {
  const shell = await filesDrawnFor({ workspace: ACME_AS_A_MEMBER }, filesRead(LOGO));
  await filesShown(1);

  expect(await copiesTheLinkOf(shell, LOGO)).toEqual([{ file: LOGO.content_url }]);
});

test('workspace_files_014_the_menus_of_the_files_have_the_row_delete_only_while_the_person_may_delete_them', async () => {
  const shell = await filesDrawnFor({ workspace: ACME_AS_A_MEMBER }, filesRead(REPORT, LOGO));
  await filesShown(2);
  expect(menuButtonOf(REPORT)).toBeNull();
  expect(rowsOfMenu(await openMenuOf(LOGO))).toEqual(['Copy public link']);
  await userEvent.keyboard('{Escape}');
  shell.replies(BY_ID, workspaceRead(ACME_WITH_FILES));

  await sends(shell, workspaceUpdated(ACME.id));

  await waitFor(() => expect(menuButtonOf(REPORT)).not.toBeNull());
  expect(rowsOfMenu(await openMenuOf(REPORT))).toEqual(['Delete']);
});

test('workspace_files_015_the_confirmation_says_for_whom_a_private_file_is_deleted_and_delete_file_deletes_it', async () => {
  const shell = await filesOfTwo();
  reduceMotion();
  shell.replies(DELETE_FILE, DELETED);
  const asked = await askToDelete(REPORT);
  expect(within(asked).getByText("It is deleted for everyone in Acme. This can't be undone.")).toBeDefined();

  await confirmTheDeletion();

  await waitFor(() => expect(confirmation()).toBeNull());
  expect(filesNow()).toEqual(['logo.png']);
  expect(shell.requestsOf(DELETE_FILE)).toEqual([askedOf(DELETE_FILE, REPORT)]);
});

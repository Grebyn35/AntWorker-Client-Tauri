import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { type Ends, holdsDownloads, PLACE } from '../../tests/window/downloads';
import { field, fileRows, filesShown, searchFor, WITH_FILES } from '../../tests/window/file_list';
import {
  ACME_WITH_FILES,
  FILES,
  fileFrame,
  filesAsked,
  filesRead,
  LOGO,
  MEMBER,
  memberRead,
  OLIVIA,
  REPORT,
} from '../../tests/window/files';
import {
  filesEntry,
  openFiles,
  shellWithFiles,
  startOnFiles,
  uploadsTheBudget,
} from '../../tests/window/files_window';
import { toastOf } from '../../tests/window/page';
import { AVATAR_PATH, pictureShownIn, picturesOfPaths } from '../../tests/window/pictures';
import type { StandInShell } from '../../tests/window/shell';
import { chooseInTheSwitcher } from '../../tests/window/switcher';
import { startTheWindow } from '../../tests/window/window';
import { accountControlShown, openTitle } from '../../tests/window/window_frame';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME, LIST, SIDE_PROJECT, workspacesRead } from '../../tests/window/workspaces';
import type { File, WorkspaceItem } from '../contract';

/** Side Project, whose person may do there what they may in {@link ACME_WITH_FILES}. */
const SIDE_PROJECT_WITH_FILES: WorkspaceItem = {
  ...SIDE_PROJECT,
  permissions: ACME_WITH_FILES.permissions,
};

/** The logo of Side Project. */
const ITS_LOGO: File = { ...LOGO, workspace_id: SIDE_PROJECT.id };

test('workspace_files_001_the_open_workspaces_page_files_shows_with_its_entry_in_the_section_workspace', async () => {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES);
  await startTheWindow();

  await openFiles();

  expect(await filesShown(1)).toEqual(['Q3 report.pdf']);
  expect(openTitle()).toBe('Files');
  expect(filesEntry()?.getAttribute('aria-current')).toBe('page');
  expect(shell.requestsOf(FILES)).toEqual([filesAsked()]);
});

test('workspace_files_001_the_page_goes_with_its_entry_where_the_permission_to_read_the_files_goes_and_comes_back_with_it', async () => {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES);
  shell.replies(BY_ID, workspaceRead(ACME), workspaceRead(ACME_WITH_FILES));
  await startOnFiles();

  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  await waitFor(() => expect(filesEntry()).toBeNull());
  expect(screen.queryByRole('heading', { level: 1, name: 'Files' })).toBeNull();
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await openFiles();
  expect(openTitle()).toBe('Files');
});

test('workspace_files_001_where_the_deployment_offers_no_files_the_permission_is_missing_or_no_workspace_is_open_there_is_no_page_and_no_file_is_read', async () => {
  const without: [typeof WITH_FILES, WorkspaceItem[]][] = [
    [{ ...WITH_FILES, features: { email: true, files: false } }, [ACME_WITH_FILES]],
    [{ ...WITH_FILES, features: { email: true } }, [ACME_WITH_FILES]],
    [WITH_FILES, [ACME]],
    [WITH_FILES, []],
  ];
  for (const [offered, workspaces] of without) {
    const shell = shellWithFiles(offered, ...workspaces);

    await startTheWindow();

    await accountControlShown();
    expect(filesEntry()).toBeNull();
    expect(shell.requestsOf(FILES)).toEqual([]);
  }
});

test('workspace_files_013_another_workspace_opens_on_its_own_files_with_no_search', async () => {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES, SIDE_PROJECT_WITH_FILES);
  shell.replies(FILES, filesRead(REPORT), filesRead(REPORT), { kind: 'waits' });
  await startOnFiles();
  await searchFor('q3');

  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await openFiles();

  await waitFor(() => expect(shell.requestsOf(FILES).at(-1)).toEqual(filesAsked({}, SIDE_PROJECT.id)));
  expect(screen.queryByText('Q3 report.pdf')).toBeNull();
  await act(async () => shell.answerWaiting(FILES, filesRead()));
  expect(await screen.findByText('No files yet')).toBeDefined();
  expect(field().value).toBe('');
});

test('workspace_files_021_an_upload_goes_on_while_another_workspace_is_open_whose_page_shows_none_of_it', async () => {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES, SIDE_PROJECT_WITH_FILES);
  shell.replies(FILES, filesRead(REPORT), filesRead(ITS_LOGO), filesRead(REPORT));
  await startOnFiles();
  await uploadsTheBudget(shell, { kind: 'waits' });
  expect(await filesShown(2)).toEqual(['budget.xlsx0%', 'Q3 report.pdf']);

  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await openFiles();
  const elsewhere = await filesShown(1);
  await chooseInTheSwitcher(ACME.name, SIDE_PROJECT.name);
  await openFiles();

  expect(elsewhere).toEqual(['logo.png']);
  expect(await filesShown(2)).toEqual(['budget.xlsx0%', 'Q3 report.pdf']);
});

test('workspace_files_021_the_notice_of_a_refused_file_shows_on_the_page_of_its_workspace_alone', async () => {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES, SIDE_PROJECT_WITH_FILES);
  shell.replies(FILES, filesRead(REPORT), filesRead(ITS_LOGO), filesRead(REPORT));
  await startTheWindow();
  await openFiles();
  await uploadsTheBudget(shell, { kind: 'refusal', status: 422, code: 'files.unsupported_type' });
  await screen.findByText('budget.xlsx was not added');

  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await openFiles();
  await filesShown(1);
  expect(screen.queryByText('budget.xlsx was not added')).toBeNull();
  await chooseInTheSwitcher(ACME.name, SIDE_PROJECT.name);
  await openFiles();

  expect(await screen.findByText('budget.xlsx was not added')).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText('budget.xlsx was not added')).toBeNull();
});

test('workspace_files_018_an_upload_shows_again_on_the_page_of_its_workspace_where_the_api_then_gives_the_id_in_capitals', async () => {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES, SIDE_PROJECT_WITH_FILES);
  const inCapitals = { ...ACME_WITH_FILES, id: ACME.id.toUpperCase() };
  shell.replies(FILES, filesRead(REPORT), filesRead(REPORT));
  await startOnFiles();
  await uploadsTheBudget(shell, { kind: 'waits' });
  await chooseInTheSwitcher(SIDE_PROJECT.name);

  shell.replies(LIST, workspacesRead(inCapitals, SIDE_PROJECT_WITH_FILES));
  await chooseInTheSwitcher(ACME.name, SIDE_PROJECT.name);
  await openFiles();

  await waitFor(() => expect(shell.requestsOf(FILES).at(-1)).toEqual(filesAsked({}, inCapitals.id)));
  expect(await filesShown(2)).toEqual(['budget.xlsx0%', 'Q3 report.pdf']);
});

test('workspace_files_013_the_pictures_that_the_rows_of_the_workspace_before_showed_go_as_another_opens', async () => {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES, SIDE_PROJECT_WITH_FILES);
  shell.replies(FILES, filesRead(REPORT), filesRead(), filesRead(REPORT));
  shell.replies(MEMBER, memberRead(OLIVIA, { avatar_url: AVATAR_PATH }));
  picturesOfPaths(shell);
  const pictureShows = () => waitFor(() => expect(pictureShownIn(fileRows()[0])).toMatch(/^blob:/));
  await startTheWindow();
  await openFiles();
  await pictureShows();

  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await openFiles();
  await screen.findByText('No files yet');
  await chooseInTheSwitcher(ACME.name, SIDE_PROJECT.name);
  await openFiles();
  await pictureShows();

  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: AVATAR_PATH }]);
});

/** The window on the page Files of Acme, beside Side Project, as the download of the report is under way. */
async function downloadingInAcme(): Promise<{ readonly shell: StandInShell; readonly ends: Ends }> {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES, SIDE_PROJECT_WITH_FILES);
  const ends = holdsDownloads(shell, PLACE);
  await startOnFiles();
  await userEvent.click(screen.getByRole('button', { name: 'Download Q3 report.pdf' }));
  await screen.findByRole('button', { name: 'Stop downloading Q3 report.pdf' });
  return { shell, ends };
}

test('workspace_files_025_the_downloads_hear_of_a_deleted_file_while_another_workspace_is_open', async () => {
  const { shell, ends } = await downloadingInAcme();
  await chooseInTheSwitcher(SIDE_PROJECT.name);
  await screen.findByRole('button', { name: new RegExp(SIDE_PROJECT.name) });

  await act(() => shell.frame(fileFrame('file.deleted', REPORT)));
  await ends.failed(0, { kind: 'broke' });

  expect(toastOf("Couldn't download Q3 report.pdf")).toBeDefined();
});

test('workspace_files_025_the_downloads_hear_of_a_deleted_file_while_another_page_shows', async () => {
  const { shell, ends } = await downloadingInAcme();
  await userEvent.click(screen.getByRole('button', { name: 'Members' }));
  await waitFor(() => expect(openTitle()).toBe('Members'));

  await act(() => shell.frame(fileFrame('file.deleted', REPORT)));
  await ends.failed(0, { kind: 'broke' });

  expect(toastOf("Couldn't download Q3 report.pdf")).toBeDefined();
});

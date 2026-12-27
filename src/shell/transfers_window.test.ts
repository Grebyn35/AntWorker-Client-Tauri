import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { downloadsOf, holdsDownloads, PLACE } from '../../tests/window/downloads';
import { filesShown, WITH_FILES } from '../../tests/window/file_list';
import { ACME_WITH_FILES } from '../../tests/window/files';
import { shellWithFiles, startOnFiles, uploadsTheBudget } from '../../tests/window/files_window';
import type { StandInShell } from '../../tests/window/shell';
import { signOutOfTheWindow } from '../../tests/window/sign_out';
import { reduceMotion } from '../../tests/window/system';
import { uploadsOf } from '../../tests/window/uploads';

/** Starts the window, on whose page Files the report shows, and gives its stand-in, which takes the stop of a transfer. */
async function onThePageFiles(): Promise<StandInShell> {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES);
  shell.answer('stop_transfer', () => null);
  await startOnFiles();
  return shell;
}

/** Downloads the report from the page Files, and waits until the download is under way. */
async function downloadsTheReport(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Download Q3 report.pdf' }));
  await screen.findByRole('button', { name: 'Stop downloading Q3 report.pdf' });
}

/** How many elements of the page have each of `titles` as their text, in their order. */
function shownOf(...titles: string[]): number[] {
  return titles.map((title) => screen.queryAllByText(title).length);
}

test('shell_117_the_window_stops_an_upload_once_a_sign_out_takes_its_frame_away', async () => {
  const shell = await onThePageFiles();
  await uploadsTheBudget(shell, { kind: 'waits' });
  await filesShown(2);

  await signOutOfTheWindow(shell);

  const [upload] = uploadsOf(shell);
  expect(shell.inputsOf('stop_transfer')).toEqual([{ transfer: upload?.transfer }]);
});

test('shell_132_the_window_stops_a_download_once_a_sign_out_takes_its_frame_away', async () => {
  const shell = await onThePageFiles();
  holdsDownloads(shell, PLACE);
  await downloadsTheReport();

  await signOutOfTheWindow(shell);

  const [download] = downloadsOf(shell);
  expect(shell.inputsOf('stop_transfer')).toEqual([{ transfer: download?.transfer }]);
});

test('shell_117_the_toast_of_an_upload_that_failed_goes_with_the_frame_that_a_sign_out_takes_away', async () => {
  const shell = await onThePageFiles();
  reduceMotion();
  await uploadsTheBudget(shell, INTERNAL_ERROR);
  await screen.findByRole('alertdialog', { name: "Couldn't upload budget.xlsx" });

  await signOutOfTheWindow(shell);

  expect(shownOf("Couldn't upload budget.xlsx")).toEqual([0]);
});

test('shell_132_the_toasts_of_downloads_that_ended_go_with_the_frame_that_a_sign_out_takes_away', async () => {
  const titles = [
    'Q3.pdf saved',
    "Couldn't show Q3.pdf in its folder",
    "Couldn't save Q3 report.pdf",
    "Couldn't download Q3 report.pdf",
  ];
  const shell = await onThePageFiles();
  reduceMotion();
  const ends = holdsDownloads(shell, PLACE);
  shell.answer('show_in_folder', () => Promise.reject('not_shown'));
  await downloadsTheReport();
  await ends.saved(0);
  await userEvent.click(screen.getByRole('button', { name: 'Show in folder' }));
  await downloadsTheReport();
  await ends.failed(1, { kind: 'unwritable' });
  await downloadsTheReport();
  await ends.failed(2, { kind: 'undocumented' });
  await downloadsTheReport();
  await ends.failed(3, { ...TOO_MANY, errors: [], trace_id: '0'.repeat(32) });
  expect(shownOf(...titles)).toEqual([1, 1, 1, 2]);

  await signOutOfTheWindow(shell);

  expect(shownOf(...titles)).toEqual([0, 0, 0, 0]);
});

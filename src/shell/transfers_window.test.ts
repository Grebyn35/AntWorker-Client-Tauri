import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { downloadsOf, holdsDownloads, PLACE } from '../../tests/window/downloads';
import { ACME_WITH_FILES, filesShown, WITH_FILES } from '../../tests/window/files';
import { shellWithFiles, startOnFiles, uploadsTheBudget } from '../../tests/window/files_window';
import type { StandInShell } from '../../tests/window/shell';
import { signOutOfTheWindow } from '../../tests/window/sign_out';
import { uploadsOf } from '../../tests/window/uploads';

/** Starts the window, on whose page Files the report shows, and gives its stand-in, which takes the stop of a transfer. */
async function onThePageFiles(): Promise<StandInShell> {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES);
  shell.answer('stop_transfer', () => null);
  await startOnFiles();
  return shell;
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
  await userEvent.click(screen.getByRole('button', { name: 'Download Q3 report.pdf' }));
  await screen.findByRole('button', { name: 'Stop downloading Q3 report.pdf' });

  await signOutOfTheWindow(shell);

  const [download] = downloadsOf(shell);
  expect(shell.inputsOf('stop_transfer')).toEqual([{ transfer: download?.transfer }]);
});

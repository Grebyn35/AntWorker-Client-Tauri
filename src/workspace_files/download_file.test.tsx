import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { GONE } from '../../tests/window/answers';
import { tabTo } from '../../tests/window/controls';
import { comes, downloadsOf, type Ends, holdsDownloads, PLACE } from '../../tests/window/downloads';
import {
  ACME_AS_A_MEMBER,
  ACME_WITH_FILES,
  fileFrame,
  filesDrawnFor,
  filesNow,
  filesOf,
  filesOfTwo,
  filesRead,
  filesShown,
  inCapitals,
  LOGO,
  menuButtonOf,
  NO_SUCH_FILE,
  REPORT,
  rowOf,
  sends,
} from '../../tests/window/files';
import { toastOf } from '../../tests/window/page';
import type { StandInShell } from '../../tests/window/shell';
import { reduceMotion } from '../../tests/window/system';
import { workspaceRead } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';
import type { File } from '../contract';

/** The button of `file`'s row whose name starts with `word`, or `null` where it has none. */
function buttonOf(word: 'Download' | 'Stop downloading' | 'Resume downloading', { name }: File) {
  return screen.queryByRole('button', { name: `${word} ${name}` });
}

/** The list of the report and the logo, whose rows go at once, on which the download of the report is under way. */
async function downloadingTheReport(): Promise<{ readonly shell: StandInShell; readonly ends: Ends }> {
  const shell = await filesOfTwo();
  const ends = holdsDownloads(shell, PLACE);
  reduceMotion();
  await userEvent.click(buttonOf('Download', REPORT) as HTMLElement);
  return { shell, ends };
}

test('workspace_files_025_each_row_has_the_button_that_downloads_its_file_for_a_member_too', async () => {
  await filesDrawnFor({ workspace: ACME_AS_A_MEMBER }, filesRead(REPORT, LOGO));
  await filesShown(2);

  for (const file of [REPORT, LOGO]) {
    expect(within(rowOf(file) as HTMLElement).getByRole('button', { name: `Download ${file.name}` })).toBe(
      buttonOf('Download', file),
    );
  }
});

test('workspace_files_025_the_button_of_the_download_stands_before_the_one_of_the_menu', async () => {
  await filesOfTwo();

  const [download, menu] = within(rowOf(REPORT) as HTMLElement).getAllByRole('button');

  expect([download, menu]).toEqual([buttonOf('Download', REPORT), menuButtonOf(REPORT)]);
});

test('workspace_files_025_a_press_downloads_the_file_with_its_name_and_its_size', async () => {
  const shell = await filesOfTwo();
  holdsDownloads(shell, PLACE);
  await tabTo(buttonOf('Download', REPORT) as HTMLElement);

  await userEvent.keyboard('{Enter}');

  expect(shell.inputsOf('choose_place')).toEqual([{ name: REPORT.name }]);
  expect(downloadsOf(shell)).toMatchObject([
    {
      request: {
        operation: 'GET /v1/workspaces/{workspace_id}/files/{file_id}/content',
        path: { workspace_id: ACME.id, file_id: REPORT.id },
      },
      place: PLACE.place,
      size: REPORT.size_bytes,
    },
  ]);
});

test('workspace_files_025_the_files_row_shows_its_download_stops_it_and_resumes_one_that_broke', async () => {
  const { shell, ends } = await downloadingTheReport();

  await comes(shell, 0, 58);

  expect(filesNow()).toEqual(['Q3 report.pdf58%', 'logo.png']);
  await ends.failed(0, { kind: 'broke' });
  expect(filesNow()).toEqual(['Q3 report.pdfStopped at 58%', 'logo.png']);
  await userEvent.click(buttonOf('Resume downloading', REPORT) as HTMLElement);
  expect(downloadsOf(shell)).toHaveLength(2);
  await userEvent.click(buttonOf('Stop downloading', REPORT) as HTMLElement);
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
});

test('workspace_files_025_a_file_that_is_deleted_meanwhile_is_saved_all_the_same', async () => {
  const { shell, ends } = await downloadingTheReport();

  await sends(shell, fileFrame('file.deleted', REPORT));
  await filesShown(1);
  await ends.saved(0);

  expect(screen.getByRole('alertdialog', { name: 'Q3.pdf saved' })).toBeDefined();
  expect(shell.inputsOf('stop_transfer')).toEqual([]);
});

test('workspace_files_025_a_file_of_which_the_api_says_that_it_is_gone_leaves_the_list_as_its_download_is_refused', async () => {
  const { ends } = await downloadingTheReport();

  await ends.failed(0, { ...NO_SUCH_FILE, errors: [], trace_id: '0'.repeat(32) });

  expect(toastOf("Couldn't download Q3 report.pdf")).toBeDefined();
  expect(filesNow()).toEqual(['logo.png']);
});

test('workspace_files_025_a_refusal_that_says_nothing_of_the_file_leaves_its_row', async () => {
  const { shell, ends } = await downloadingTheReport();
  shell.replies(BY_ID, workspaceRead(ACME_WITH_FILES));

  await ends.failed(0, { ...GONE, errors: [], trace_id: '0'.repeat(32) });

  expect(await screen.findByText("Couldn't download Q3 report.pdf")).toBeDefined();
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
});

test('workspace_files_018_the_row_of_a_file_whose_id_the_api_gave_in_capitals_shows_its_download', async () => {
  const shell = await filesOf([inCapitals(REPORT)]);
  holdsDownloads(shell, PLACE);
  await userEvent.click(buttonOf('Download', REPORT) as HTMLElement);

  await comes(shell, 0, 58);

  expect(filesNow()).toEqual(['Q3 report.pdf58%']);
  expect(buttonOf('Stop downloading', REPORT)).not.toBeNull();
});

test('workspace_files_025_a_download_whose_file_was_deleted_meanwhile_says_that_it_can_t_go_on_once_its_connection_breaks', async () => {
  const { shell, ends } = await downloadingTheReport();
  await sends(shell, fileFrame('file.deleted', inCapitals(REPORT)));
  await filesShown(1);

  await ends.failed(0, { kind: 'broke' });

  const said = toastOf("Couldn't download Q3 report.pdf");
  expect(within(said).getByText('Nothing was changed. This is no longer available.')).toBeDefined();
});

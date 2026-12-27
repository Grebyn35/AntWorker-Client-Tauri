import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { tabTo } from '../../tests/window/controls';
import { comes, downloadsOf, type Ends, holdsDownloads, PLACE } from '../../tests/window/downloads';
import {
  comesBackToThePage,
  filesDrawnFor,
  filesNow,
  filesOf,
  filesOfTwo,
  filesShown,
  inCapitals,
  leavesThePage,
  menuButtonOf,
  NO_SUCH_FILE,
  OWN_CONTENT,
  OWN_LOGO,
  OWN_REPORT,
  ownFrame,
  ownRead,
  rowOf,
  sends,
} from '../../tests/window/file_list';
import { toastOf } from '../../tests/window/page';
import type { StandInShell } from '../../tests/window/shell';
import { reduceMotion } from '../../tests/window/system';
import type { UserFile } from '../contract';

/** The button of `file`'s row whose name starts with `word`, or `null` where it has none. */
function buttonOf(word: 'Download' | 'Stop downloading' | 'Resume downloading', { name }: UserFile) {
  return screen.queryByRole('button', { name: `${word} ${name}` });
}

/** The list of the report and the logo, whose rows go at once, on which the download of the report is under way. */
async function downloadingTheReport(): Promise<{ readonly shell: StandInShell; readonly ends: Ends }> {
  const shell = await filesOfTwo();
  const ends = holdsDownloads(shell, PLACE);
  reduceMotion();
  await userEvent.click(buttonOf('Download', OWN_REPORT) as HTMLElement);
  return { shell, ends };
}

test('file_list_017_each_row_has_the_button_that_downloads_its_file_also_where_the_person_may_delete_none', async () => {
  await filesDrawnFor({ may: { delete: false } }, ownRead(OWN_REPORT, OWN_LOGO));
  await filesShown(2);

  for (const file of [OWN_REPORT, OWN_LOGO]) {
    expect(within(rowOf(file) as HTMLElement).getByRole('button', { name: `Download ${file.name}` })).toBe(
      buttonOf('Download', file),
    );
  }
});

test('file_list_017_where_the_person_may_download_no_file_no_row_has_such_a_button', async () => {
  await filesDrawnFor({ may: { download: false } }, ownRead(OWN_REPORT, OWN_LOGO));

  await filesShown(2);

  expect(screen.queryByRole('button', { name: /^Download / })).toBeNull();
  expect(menuButtonOf(OWN_REPORT)).not.toBeNull();
});

test('file_list_017_the_button_of_the_download_stands_before_the_one_of_the_menu', async () => {
  await filesOfTwo();

  const [download, menu] = within(rowOf(OWN_REPORT) as HTMLElement).getAllByRole('button');

  expect([download, menu]).toEqual([buttonOf('Download', OWN_REPORT), menuButtonOf(OWN_REPORT)]);
});

test('file_list_017_a_press_downloads_the_file_with_its_name_and_its_size', async () => {
  const shell = await filesOfTwo();
  holdsDownloads(shell, PLACE);
  await tabTo(buttonOf('Download', OWN_REPORT) as HTMLElement);

  await userEvent.keyboard('{Enter}');

  expect(shell.inputsOf('choose_place')).toEqual([{ name: OWN_REPORT.name }]);
  expect(downloadsOf(shell)).toMatchObject([
    {
      request: {
        operation: OWN_CONTENT,
        path: { file_id: OWN_REPORT.id },
      },
      place: PLACE.place,
      size: OWN_REPORT.size_bytes,
    },
  ]);
});

test('file_list_017_the_files_row_shows_its_download_stops_it_and_resumes_one_that_broke', async () => {
  const { shell, ends } = await downloadingTheReport();

  await comes(shell, 0, 58);

  expect(filesNow()).toEqual(['Q3 report.pdf58%', 'logo.png']);
  await ends.failed(0, { kind: 'broke' });
  expect(filesNow()).toEqual(['Q3 report.pdfStopped at 58%', 'logo.png']);
  await userEvent.click(buttonOf('Resume downloading', OWN_REPORT) as HTMLElement);
  expect(downloadsOf(shell)).toHaveLength(2);
  await userEvent.click(buttonOf('Stop downloading', OWN_REPORT) as HTMLElement);
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
});

test('file_list_017_a_file_that_is_deleted_meanwhile_is_saved_all_the_same', async () => {
  const { shell, ends } = await downloadingTheReport();

  await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));
  await filesShown(1);
  await ends.saved(0);

  expect(screen.getByRole('alertdialog', { name: 'Q3.pdf saved' })).toBeDefined();
  expect(shell.inputsOf('stop_transfer')).toEqual([]);
});

test('file_list_017_a_file_of_which_the_api_says_that_it_is_gone_leaves_the_list_as_its_download_is_refused', async () => {
  const { ends } = await downloadingTheReport();

  await ends.failed(0, { ...NO_SUCH_FILE, errors: [], trace_id: '0'.repeat(32) });

  expect(toastOf("Couldn't download Q3 report.pdf")).toBeDefined();
  expect(filesNow()).toEqual(['logo.png']);
});

test('file_list_017_where_the_page_was_left_and_opened_again_meanwhile_the_row_of_a_file_that_is_gone_goes_too', async () => {
  const { ends } = await downloadingTheReport();
  leavesThePage();
  comesBackToThePage();
  await filesShown(2);

  await ends.failed(0, { ...NO_SUCH_FILE, errors: [], trace_id: '0'.repeat(32) });

  expect(filesNow()).toEqual(['logo.png']);
});

test('file_list_017_a_refusal_that_says_nothing_of_the_file_leaves_its_row', async () => {
  const { ends } = await downloadingTheReport();

  await ends.failed(0, { ...INTERNAL_ERROR, errors: [], trace_id: '0'.repeat(32) });

  expect(await screen.findByText("Couldn't download Q3 report.pdf")).toBeDefined();
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
});

test('file_list_011_the_row_of_a_file_whose_id_the_api_gave_in_capitals_shows_its_download', async () => {
  const shell = await filesOf([inCapitals(OWN_REPORT)]);
  holdsDownloads(shell, PLACE);
  await userEvent.click(buttonOf('Download', OWN_REPORT) as HTMLElement);

  await comes(shell, 0, 58);

  expect(filesNow()).toEqual(['Q3 report.pdf58%']);
  expect(buttonOf('Stop downloading', OWN_REPORT)).not.toBeNull();
});

test('file_list_017_a_download_whose_file_was_deleted_meanwhile_says_that_it_can_t_go_on_once_its_connection_breaks', async () => {
  const { shell, ends } = await downloadingTheReport();
  await sends(shell, ownFrame('user_file.deleted', inCapitals(OWN_REPORT)));
  await filesShown(1);

  await ends.failed(0, { kind: 'broke' });

  const said = toastOf("Couldn't download Q3 report.pdf");
  expect(within(said).getByText('Nothing was changed. This is no longer available.')).toBeDefined();
});

import { within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { comes, downloadsOf } from '../../tests/window/downloads';
import {
  button,
  downloadingTheReport,
  NOTES,
  REPORT,
  saysGone,
  theNotes,
  theReport,
} from '../../tests/window/downloads_page';
import { toastOf } from '../../tests/window/page';

/** The words of the toast of a download that can't be resumed, since its file is gone. */
const CANT_GO_ON = 'Nothing was changed. This is no longer available.';

test('shell_138_a_download_whose_file_is_gone_goes_on_and_ends_with_a_toast_once_its_connection_breaks', async () => {
  const { shell, ends } = await downloadingTheReport();

  saysGone(REPORT);
  await comes(shell, 0, 70);
  expect(theReport()).toBe('Q3 report.pdf70%');
  expect(shell.inputsOf('stop_transfer')).toEqual([]);
  await ends.failed(0, { kind: 'broke' });

  expect(within(toastOf("Couldn't download Q3 report.pdf")).getByText(CANT_GO_ON)).toBeDefined();
  expect(theReport()).toBe('Q3 report.pdf');
  expect(shell.inputsOf('stop_transfer')).toEqual([{ transfer: downloadsOf(shell)[0]?.transfer }]);
});

test('shell_138_a_download_that_broke_ends_with_the_toast_as_its_file_goes', async () => {
  const { shell, ends } = await downloadingTheReport();
  await ends.failed(0, { kind: 'broke' });

  saysGone(REPORT);

  expect(within(toastOf("Couldn't download Q3 report.pdf")).getByText(CANT_GO_ON)).toBeDefined();
  expect(theReport()).toBe('Q3 report.pdf');
  expect(shell.inputsOf('stop_transfer')).toEqual([{ transfer: downloadsOf(shell)[0]?.transfer }]);
});

test('shell_138_one_that_got_no_answer_as_it_was_resumed_ends_so_too', async () => {
  const { shell, ends } = await downloadingTheReport();
  await ends.failed(0, { kind: 'broke' });
  await userEvent.click(button('Resume downloading Q3 report.pdf'));

  saysGone(REPORT);
  await ends.failed(1, { kind: 'no_answer' });

  expect(within(toastOf("Couldn't download Q3 report.pdf")).getByText(CANT_GO_ON)).toBeDefined();
  expect(shell.inputsOf('stop_transfer')).toHaveLength(1);
});

test('shell_138_the_file_is_saved_where_the_api_gives_it_whole_and_a_file_with_no_download_changes_nothing', async () => {
  const { shell, ends } = await downloadingTheReport();

  saysGone(NOTES);
  saysGone(REPORT);
  await ends.saved(0);

  expect(toastOf('Q3.pdf saved')).toBeDefined();
  expect(theNotes()).toBe('notes.txt');
  expect(shell.inputsOf('stop_transfer')).toEqual([]);
});

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { expect, test } from 'vitest';
import { closedFading, expectWorking, focusComesBackTo } from '../../tests/window/controls';
import { draw, settled } from '../../tests/window/draw';
import { deferred, expectAccessible, expectInOrder } from '../../tests/window/page';
import { type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { BUDGET, chooses, dialogsButton, picks, SETUP, uploadDialog } from '../../tests/window/uploads';
import type { Visibility } from '../contract';
import { type ChosenFile, UploadDialog } from './index';

/** What the dialog of a test asked its page to upload, in the order in which it did. */
let uploaded: [ChosenFile, Visibility][] = [];

/** A page whose button opens the dialog, as an area's does. */
function Page() {
  const [isOpen, setOpen] = useState(false);
  return (
    <main>
      <h1>Files</h1>
      <button type="button" onClick={() => setOpen(true)}>
        Upload file
      </button>
      <UploadDialog
        isOpen={isOpen}
        title="Upload a file to Acme"
        privateLine="Only members of Acme can download it."
        onClose={() => setOpen(false)}
        onUpload={(chosen, visibility) => uploaded.push([chosen, visibility])}
      />
    </main>
  );
}

/** The button of the page that opens the dialog. */
const opener = (): HTMLElement => screen.getByRole('button', { name: 'Upload file' });

/** Draws the page on a stand-in whose picker gives `picked`, in turn, opens the dialog, and gives the stand-in. */
async function opened(...picked: (ChosenFile | null)[]): Promise<StandInShell> {
  uploaded = [];
  const shell = shellTakingLines();
  picks(shell, ...picked);
  draw(<Page />);
  await userEvent.click(opener());
  await screen.findByRole('dialog', { name: 'Upload a file to Acme' });
  return shell;
}

/** The choice named `name` of who can download the file. */
const choice = (name: string): HTMLInputElement =>
  within(uploadDialog()).getByRole('radio', { name }) as HTMLInputElement;

test('shell_121_the_dialog_asks_for_a_file_and_for_who_can_download_it_private_unless_the_person_says_otherwise', async () => {
  await opened(BUDGET);

  const dialog = uploadDialog();
  expect(within(dialog).getByRole('radiogroup', { name: 'Who can download it' })).toBeDefined();
  expect([choice('Private').checked, choice('Public').checked]).toEqual([true, false]);
  // Each choice stands over its own line, and the file over them both.
  expectInOrder(
    dialogsButton('Choose a file'),
    choice('Private'),
    within(dialog).getByText('Only members of Acme can download it.'),
    choice('Public'),
    within(dialog).getByText('Anyone with the link can download it, without signing in.'),
    within(dialog).getByText("This can't be changed after the upload."),
    dialogsButton('Upload'),
  );
  expect(document.activeElement).toBe(dialogsButton('Choose a file'));
  await expectAccessible(dialog);
});

test('shell_121_upload_waits_for_a_file_then_closes_the_dialog_and_gives_the_area_the_file_with_who_can_download_it', async () => {
  await opened(BUDGET);
  expect(dialogsButton('Upload')).toHaveProperty('disabled', true);
  await chooses(BUDGET);
  expect(dialogsButton('Upload')).toHaveProperty('disabled', false);

  await userEvent.click(choice('Public'));
  await userEvent.click(dialogsButton('Upload'));

  expect(uploaded).toEqual([[BUDGET, 'public']]);
  await focusComesBackTo(opener);
});

test('shell_121_a_file_is_private_that_the_person_says_nothing_of_or_makes_private_again', async () => {
  for (const says of [[], ['Public', 'Private']]) {
    await opened(BUDGET);
    await chooses(BUDGET);
    for (const name of says) {
      await userEvent.click(choice(name));
    }

    await userEvent.click(dialogsButton('Upload'));

    expect(uploaded).toEqual([[BUDGET, 'private']]);
  }
});

test('shell_121_after_a_public_upload_the_dialog_opens_with_private_chosen_and_no_file', async () => {
  await opened(BUDGET);
  await chooses(BUDGET);
  await userEvent.click(choice('Public'));
  await userEvent.click(dialogsButton('Upload'));
  await focusComesBackTo(opener);

  await userEvent.click(opener());
  await screen.findByRole('dialog', { name: 'Upload a file to Acme' });

  expect([choice('Private').checked, choice('Public').checked]).toEqual([true, false]);
  expect(dialogsButton('Upload')).toHaveProperty('disabled', true);
  await chooses(BUDGET);
  await userEvent.click(dialogsButton('Upload'));
  expect(uploaded).toEqual([
    [BUDGET, 'public'],
    [BUDGET, 'private'],
  ]);
});

test('shell_121_a_second_press_of_upload_as_the_dialog_fades_out_uploads_nothing_more', async () => {
  await opened(BUDGET);
  await chooses(BUDGET);
  const upload = dialogsButton('Upload');

  const endTheFade = await closedFading(() => userEvent.click(upload));
  await userEvent.click(upload);
  await endTheFade();

  expect(uploaded).toHaveLength(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('shell_121_a_press_outside_the_dialog_closes_nothing', async () => {
  await opened(BUDGET);
  await chooses(BUDGET);

  await userEvent.click(document.body);
  await settled();

  expect(within(uploadDialog()).getByText('budget.xlsx')).toBeDefined();
});

test('shell_121_cancel_and_esc_close_the_dialog_with_nothing_uploaded', async () => {
  await opened(BUDGET);
  await chooses(BUDGET);

  await userEvent.click(dialogsButton('Cancel'));
  await focusComesBackTo(opener);
  await userEvent.click(opener());
  await waitFor(() => dialogsButton('Choose a file'));
  await userEvent.keyboard('{Escape}');
  await focusComesBackTo(opener);

  expect(uploaded).toEqual([]);
});

test('shell_122_the_dialog_shows_the_name_and_the_size_of_the_file_that_the_person_picks_and_of_the_next_one', async () => {
  const shell = await opened(null, BUDGET, null, SETUP);
  await userEvent.click(dialogsButton('Choose a file'));
  expect(dialogsButton('Upload')).toHaveProperty('disabled', true);

  await chooses(BUDGET);
  // They stand where the button did, over the choice.
  expect(within(uploadDialog()).queryByRole('button', { name: 'Choose a file' })).toBeNull();
  expectInOrder(
    within(uploadDialog()).getByText('budget.xlsx'),
    within(uploadDialog()).getByText('640 KB'),
    dialogsButton('Choose another'),
    choice('Private'),
  );
  expect(document.activeElement).toBe(dialogsButton('Choose another'));
  await expectAccessible(uploadDialog());
  await userEvent.click(dialogsButton('Choose another'));
  expect(within(uploadDialog()).getByText('budget.xlsx')).toBeDefined();
  await userEvent.click(dialogsButton('Choose another'));

  await within(uploadDialog()).findByText('setup.exe');
  expect(within(uploadDialog()).getByText('12 KB')).toBeDefined();
  expect(within(uploadDialog()).queryByText('budget.xlsx')).toBeNull();
  expect(shell.inputsOf('choose_file')).toEqual(Array(4).fill({ wanted: 'file', words: 'Files' }));
});

test('shell_122_while_the_picker_is_open_the_button_works', async () => {
  const shell = await opened(null);
  const picked = deferred<ChosenFile | null>();
  shell.answer('choose_file', () => picked.promise);

  await userEvent.click(dialogsButton('Choose a file'));
  expectWorking(dialogsButton('Choose a file'), true);
  await act(async () => picked.resolve(null));

  await waitFor(() => expectWorking(dialogsButton('Choose a file'), false));
});

test('shell_122_a_file_that_can_t_be_read_is_an_alert_until_the_person_picks_again', async () => {
  const shell = await opened(BUDGET);
  shell.answer('choose_file', () => Promise.reject('unreadable'));
  expect(within(uploadDialog()).queryByRole('alert')).toBeNull();

  await userEvent.click(dialogsButton('Choose a file'));

  const said = await within(uploadDialog()).findByRole('alert');
  expect(said.textContent).toBe("That file can't be read. Choose another.");
  expect(dialogsButton('Upload')).toHaveProperty('disabled', true);
  const picked = deferred<ChosenFile | null>();
  shell.answer('choose_file', () => picked.promise);
  await userEvent.click(dialogsButton('Choose a file'));
  expect(within(uploadDialog()).queryByRole('alert')).toBeNull();
  await act(async () => picked.resolve(BUDGET));
  expect(within(uploadDialog()).queryByRole('alert')).toBeNull();
  expect(within(uploadDialog()).getByText('budget.xlsx')).toBeDefined();
});

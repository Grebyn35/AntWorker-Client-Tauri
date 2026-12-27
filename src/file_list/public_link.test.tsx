import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  filesDrawnFor,
  filesOfTwo,
  filesShown,
  menuButtonOf,
  OWN_LOGO,
  OWN_REPORT,
  openMenuOf,
  ownRead,
  rowsOfMenu,
} from '../../tests/window/file_list';
import { expectAccessible } from '../../tests/window/page';

test('file_list_018_the_menu_of_a_public_file_copies_its_public_link_and_that_of_a_private_one_has_none', async () => {
  const shell = await filesOfTwo();
  shell.answer('copy_public_link', () => null);
  expect(rowsOfMenu(await openMenuOf(OWN_REPORT))).toEqual(['Delete']);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(menuButtonOf(OWN_REPORT)));
  const menu = await openMenuOf(OWN_LOGO);
  expect(rowsOfMenu(menu)).toEqual(['Copy public link', 'line', 'Delete']);
  await expectAccessible(menu);

  await userEvent.click(within(menu).getByRole('menuitem', { name: 'Copy public link' }));

  expect(shell.inputsOf('copy_public_link')).toEqual([{ file: OWN_LOGO.content_url }]);
  await screen.findByRole('alertdialog', { name: 'Link copied' });
  await waitFor(() => expect(document.activeElement).toBe(menuButtonOf(OWN_LOGO)));
});

test('file_list_018_a_typed_letter_moves_to_the_row_of_the_menu_that_starts_with_it', async () => {
  await filesOfTwo();
  const menu = await openMenuOf(OWN_LOGO);
  const person = personWithClock();

  await person.keyboard('d');

  expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Delete' }));
  // A letter that comes a second after the last begins the search anew (COMPONENTS-015).
  moveClock(1_000);
  await person.keyboard('c');
  expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Copy public link' }));
});

test('file_list_018_who_may_delete_no_file_has_a_menu_for_a_public_file_alone_which_holds_the_link', async () => {
  await filesDrawnFor({ may: { delete: false } }, ownRead(OWN_REPORT, OWN_LOGO));
  await filesShown(2);

  expect(menuButtonOf(OWN_REPORT)).toBeNull();
  expect(rowsOfMenu(await openMenuOf(OWN_LOGO))).toEqual(['Copy public link']);
});

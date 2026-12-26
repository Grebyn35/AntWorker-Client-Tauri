import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import {
  ACME_AS_A_MEMBER,
  filesDrawnFor,
  filesOfTwo,
  filesRead,
  filesShown,
  LOGO,
  menuButtonOf,
  openMenuOf,
  REPORT,
} from '../../tests/window/files';
import { expectAccessible } from '../../tests/window/page';

/** The words of each row of `menu`, and `line` for the line between two, in their order. */
function rowsOf(menu: HTMLElement): (string | null)[] {
  return [...menu.children].map((row) =>
    row.getAttribute('role') === 'separator' ? 'line' : row.textContent,
  );
}

test('workspace_files_026_the_menu_of_a_public_file_copies_its_public_link_and_that_of_a_private_one_has_none', async () => {
  const shell = await filesOfTwo();
  shell.answer('copy_public_link', () => null);
  expect(rowsOf(await openMenuOf(REPORT))).toEqual(['Delete']);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(menuButtonOf(REPORT)));
  const menu = await openMenuOf(LOGO);
  expect(rowsOf(menu)).toEqual(['Copy public link', 'line', 'Delete']);
  await expectAccessible(menu);

  await userEvent.click(within(menu).getByRole('menuitem', { name: 'Copy public link' }));

  expect(shell.inputsOf('copy_public_link')).toEqual([{ file: LOGO.content_url }]);
  await screen.findByRole('alertdialog', { name: 'Link copied' });
  await waitFor(() => expect(document.activeElement).toBe(menuButtonOf(LOGO)));
});

test('workspace_files_026_who_may_delete_no_file_has_a_menu_for_a_public_file_alone_which_holds_the_link', async () => {
  await filesDrawnFor({ workspace: ACME_AS_A_MEMBER }, filesRead(REPORT, LOGO));
  await filesShown(2);

  expect(menuButtonOf(REPORT)).toBeNull();
  expect(rowsOf(await openMenuOf(LOGO))).toEqual(['Copy public link']);
});

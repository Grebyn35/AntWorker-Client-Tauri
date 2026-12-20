import { screen, waitFor, within } from '@testing-library/dom';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { draw, settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { AVATAR_PATH, pictureBytes } from '../../tests/window/pictures';
import { startWindowFrameTest, windowFrameOf, windowFrameShell } from '../../tests/window/window_frame';

beforeEach(startWindowFrameTest);
afterEach(undrawAndRemoveStandInShell);

/** The account's control of the account named `name`, Olivia Owner where none is given. */
function accountControl(name = 'Olivia Owner'): HTMLElement {
  return screen.getByRole('button', { name: `${name}, account menu` });
}

test('navigation_019_the_accounts_control_shows_the_picture_of_the_path_that_it_is_given_once_the_window_holds_it', async () => {
  const shell = windowFrameShell();
  shell.answer('picture', () => pictureBytes('Olivia'));
  const { root } = draw(windowFrameOf({ picture: AVATAR_PATH }));

  await waitFor(() => expect(accountControl().querySelector('img')?.getAttribute('src')).toMatch(/^blob:/));

  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
  expect(accountControl().textContent).not.toContain('OO');
  await expectAccessible(root);
});

test('navigation_019_the_accounts_control_shows_the_initials_where_the_window_couldnt_draw_the_picture', async () => {
  const shell = windowFrameShell();
  shell.answer('picture', () => Promise.reject({ kind: 'no_answer' }));
  draw(windowFrameOf({ picture: AVATAR_PATH }));
  await settled();
  await settled();

  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
  expect(accountControl().querySelector('img')).toBeNull();
  expect(within(accountControl()).getByText('OO')).toBeDefined();
});

test('navigation_019_the_accounts_control_shows_the_initials_while_the_picture_is_read_and_where_it_is_given_none', async () => {
  const shell = windowFrameShell();
  shell.answer('picture', () => new Promise(() => undefined));
  const { redraw } = draw(windowFrameOf({ picture: AVATAR_PATH }));
  await settled();

  expect(accountControl().querySelector('img')).toBeNull();
  expect(within(accountControl()).getByText('OO')).toBeDefined();
  redraw(windowFrameOf());
  await settled();
  expect(accountControl().querySelector('img')).toBeNull();
  expect(within(accountControl()).getByText('OO')).toBeDefined();
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
});

test('navigation_019_the_initials_are_the_first_letters_of_the_names_first_two_words_in_capitals', async () => {
  windowFrameShell();

  draw(windowFrameOf({ accountName: 'olivia ann owner' }));
  await settled();

  expect(within(accountControl('olivia ann owner')).getByText('OA')).toBeDefined();
});

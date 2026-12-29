import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { AVATAR_PATH, pictureShownIn } from '../../tests/window/pictures';
import {
  ACCOUNT,
  button,
  CONFIRM_CHANGE,
  codeTyped,
  EMAIL_CHANGED,
  FACE,
  frameGoes,
  leaves,
  NEW_AVATAR_PATH,
  NEW_EMAIL,
  nameField,
  OUTDATED,
  profileShown,
  REMOVE_AVATAR,
  RENAME,
  SET_AVATAR,
  section,
  typesName,
  versionOf,
  WITH_PHOTO,
} from '../../tests/window/profile';
import type { StandInShell } from '../../tests/window/shell';
import { picks, uploadsOf } from '../../tests/window/uploads';
import { userUpdated } from '../../tests/window/window_frame_reads';

/** Waits until the window has sent `shell` `count` reads of the account in all. */
async function readsSent(shell: StandInShell, count: number): Promise<void> {
  await waitFor(() => expect(shell.requestsOf(ACCOUNT)).toHaveLength(count));
}

/** Renames the person to `name` by the page, whose request `shell` answers with that name and the version 2. */
async function renamed(shell: StandInShell, name: string): Promise<void> {
  shell.replies(RENAME, versionOf(2, { name }));
  await typesName(name);
  await userEvent.click(button('Save'));
}

test('profile_005_after_a_new_name_the_area_holds_the_account_of_the_answer_and_reads_the_account_again', async () => {
  const shell = await profileShown([versionOf(1), { kind: 'waits' }]);

  await renamed(shell, 'Olivia Smith');

  await waitFor(() => expect(nameField().value).toBe('Olivia Smith'));
  await readsSent(shell, 2);
  // The next change names the version of the answer.
  await userEvent.click(button('Save'));
  await waitFor(() =>
    expect(shell.requestsOf(RENAME)).toEqual([
      { operation: RENAME, body: { name: 'Olivia Smith' }, if_match: '"1"' },
      { operation: RENAME, body: { name: 'Olivia Smith' }, if_match: '"2"' },
    ]),
  );
});

test('profile_005_after_a_new_photo_the_area_holds_the_account_of_the_answer_and_reads_the_account_again', async () => {
  const shell = await profileShown([versionOf(1), { kind: 'waits' }]);
  picks(shell, FACE);
  shell.replies(SET_AVATAR, versionOf(2, { avatar_url: NEW_AVATAR_PATH }));

  await userEvent.click(button('Upload photo'));

  await waitFor(() => expect(pictureShownIn(section('Photo'))).toMatch(/^blob:/));
  expect(shell.inputsOf('picture')).toEqual([{ path: NEW_AVATAR_PATH }]);
  await readsSent(shell, 2);
  await userEvent.click(button('Upload photo'));
  await waitFor(() => expect(uploadsOf(shell)).toHaveLength(2));
  expect(uploadsOf(shell).map(({ request }) => request)).toEqual([
    { operation: SET_AVATAR, if_match: '"1"' },
    { operation: SET_AVATAR, if_match: '"2"' },
  ]);
});

test('profile_005_after_the_photo_was_removed_the_area_holds_none_and_the_version_that_its_read_gives', async () => {
  const shell = await profileShown([WITH_PHOTO, { kind: 'waits' }]);
  shell.replies(REMOVE_AVATAR, { kind: 'success', status: 204, body: null });

  await userEvent.click(button('Remove'));

  await waitFor(() => expect(pictureShownIn(section('Photo'))).toBeUndefined());
  expect(nameField().value).toBe('Olivia Owner');
  await readsSent(shell, 2);
  // Until that read has ended, the version is the one before.
  shell.replies(RENAME, OUTDATED);
  await userEvent.click(button('Save'));
  await act(async () => shell.answerWaiting(ACCOUNT, versionOf(7)));
  await readsSent(shell, 3);
  await act(async () => shell.answerWaiting(ACCOUNT, versionOf(7)));
  await renamed(shell, 'Olivia Smith');
  expect(shell.requestsOf(RENAME)).toEqual([
    { operation: RENAME, body: { name: 'Olivia Owner' }, if_match: '"1"' },
    { operation: RENAME, body: { name: 'Olivia Smith' }, if_match: '"7"' },
  ]);
});

test('profile_005_after_a_new_address_the_area_holds_it_and_reads_the_account_again', async () => {
  const shell = await profileShown([WITH_PHOTO, { kind: 'waits' }]);
  await codeTyped(shell);
  shell.replies(CONFIRM_CHANGE, EMAIL_CHANGED);

  await userEvent.keyboard('{Enter}');

  await waitFor(() => expect(section('Email').textContent).toContain(NEW_EMAIL));
  expect(nameField().value).toBe('Olivia Owner');
  expect(button('Remove')).toBeDefined();
  await readsSent(shell, 2);
});

test('profile_005_the_answer_of_a_read_that_a_change_s_answer_overtook_changes_nothing', async () => {
  const shell = await profileShown([versionOf(1), { kind: 'waits' }]);
  await act(() => shell.frame(userUpdated));
  await readsSent(shell, 2);
  await renamed(shell, 'Olivia Smith');
  await waitFor(() => expect(screen.getByText('Name changed')).toBeDefined());
  await settled();
  // The read that follows the change waits for the end of the one that is under way (PROFILE-003).
  expect(shell.requestsOf(ACCOUNT)).toHaveLength(2);

  await act(async () => shell.answerWaiting(ACCOUNT, versionOf(1, { avatar_url: AVATAR_PATH })));

  await readsSent(shell, 3);
  expect(nameField().value).toBe('Olivia Smith');
  expect(shell.inputsOf('picture')).toEqual([]);
  await act(async () => shell.answerWaiting(ACCOUNT, versionOf(3, { name: 'Olivia Jones' })));
  await waitFor(() => expect(nameField().value).toBe('Olivia Jones'));
  await settled();
  expect(shell.requestsOf(ACCOUNT)).toHaveLength(3);
});

test('profile_005_once_the_window_s_frame_has_gone_the_answer_of_a_change_has_nothing_read', async () => {
  const shell = await profileShown();
  shell.replies(RENAME, { kind: 'waits' });
  await userEvent.click(button('Save'));
  await frameGoes();

  await act(async () => shell.answerWaiting(RENAME, versionOf(2)));
  await settled();

  expect(shell.requestsOf(ACCOUNT)).toHaveLength(1);
});

test('profile_005_a_change_that_is_answered_while_another_page_shows_is_held_too', async () => {
  const shell = await profileShown([versionOf(1), { kind: 'waits' }]);
  shell.replies(RENAME, { kind: 'waits' });
  await typesName('Olivia Smith');
  await userEvent.click(button('Save'));
  await leaves();

  await act(async () => shell.answerWaiting(RENAME, versionOf(2, { name: 'Olivia Smith' })));

  await readsSent(shell, 2);
  await userEvent.click(button('Back to Profile'));
  expect(nameField().value).toBe('Olivia Smith');
});

test('profile_005_a_new_address_that_is_answered_while_another_page_shows_is_held_too', async () => {
  const shell = await profileShown([versionOf(1), { kind: 'waits' }]);
  await codeTyped(shell);
  shell.replies(CONFIRM_CHANGE, { kind: 'waits' });
  await userEvent.keyboard('{Enter}');
  // The page goes with the dialog that is open over it, as where the open workspace went.
  await act(async () => screen.getByText('To another page').click());

  await act(async () => shell.answerWaiting(CONFIRM_CHANGE, EMAIL_CHANGED));

  await readsSent(shell, 2);
  await userEvent.click(button('Back to Profile'));
  expect(section('Email').textContent).toContain(NEW_EMAIL);
});

test('profile_005_a_new_photo_and_a_removal_that_are_answered_while_another_page_shows_are_held_too', async () => {
  for (const [name, operation, answer, shown] of [
    ['Upload photo', SET_AVATAR, versionOf(2, { avatar_url: NEW_AVATAR_PATH }), [NEW_AVATAR_PATH]],
    ['Remove', REMOVE_AVATAR, { kind: 'success', status: 204, body: null }, []],
  ] as const) {
    const shell = await profileShown([WITH_PHOTO, { kind: 'waits' }]);
    picks(shell, FACE);
    shell.replies(operation, { kind: 'waits' });
    await userEvent.click(button(name));
    await settled();
    await leaves();
    const before = shell.inputsOf('picture').length;

    await act(async () => shell.answerWaiting(operation, answer));
    await userEvent.click(button('Back to Profile'));
    await settled();

    expect(shell.inputsOf('picture').slice(before)).toEqual(shown.map((path) => ({ path })));
    expect(pictureShownIn(section('Photo')) === undefined).toBe(name === 'Remove');
    undrawAndRemoveStandInShell();
  }
});

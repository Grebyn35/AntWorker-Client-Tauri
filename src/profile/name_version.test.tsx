import { waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACCOUNT,
  button,
  nameField,
  profileShown,
  RENAME,
  renames,
  typedWhile,
  typesName,
  versionOf,
} from '../../tests/window/profile';
import { userUpdated } from '../../tests/window/window_frame_reads';

test('profile_014_a_name_that_was_not_typed_over_is_sent_with_the_version_that_the_area_holds', async () => {
  const shell = await profileShown([versionOf(1), versionOf(2, { name: 'Olivia Jones' })]);
  shell.replies(RENAME, { kind: 'waits' });
  await act(() => shell.frame(userUpdated));
  await waitFor(() => expect(nameField().value).toBe('Olivia Jones'));

  await userEvent.click(button('Save'));

  expect(renames(shell)).toEqual([{ operation: RENAME, body: { name: 'Olivia Jones' }, if_match: '"2"' }]);
});

test('profile_014_the_rename_names_the_last_version_of_the_name_that_the_person_typed_over', async () => {
  for (const [second, named] of [
    // Another thing of the account changed, and the area has read it.
    [versionOf(2, { email: 'olivia@example.com' }), '"2"'],
    // The name itself changed, which the API is to refuse to write over.
    [versionOf(2, { name: 'Olivia Jones' }), '"1"'],
  ] as const) {
    const shell = await typedWhile(second);
    shell.replies(RENAME, { kind: 'waits' });

    await userEvent.click(button('Save'));

    expect(renames(shell)).toEqual([{ operation: RENAME, body: { name: 'Olivia Smith' }, if_match: named }]);
    undrawAndRemoveStandInShell();
  }
});

test('profile_014_the_rename_names_the_last_version_of_that_name_also_once_the_name_has_changed', async () => {
  const shell = await profileShown([versionOf(1), versionOf(2), versionOf(3, { name: 'Olivia Jones' })]);
  shell.replies(RENAME, { kind: 'waits' });
  await typesName('Olivia');
  for (const reads of [2, 3]) {
    await act(() => shell.frame(userUpdated));
    await waitFor(() => expect(shell.requestsOf(ACCOUNT)).toHaveLength(reads));
    await settled();
  }

  // The person types on, over the name that they began to type over.
  await userEvent.type(nameField(), ' Smith{Enter}');

  expect(renames(shell)).toEqual([{ operation: RENAME, body: { name: 'Olivia Smith' }, if_match: '"2"' }]);
});

/**
 * Has a person who typed `typed`, or nothing where it is `null`, press `Save` once the reads of the account
 * that begin meanwhile gave `answers`, in turn, and before the window draws any of them, and gives the name
 * and the version of the rename.
 */
async function savedBeforeDrawn(typed: string | null, ...answers: ReturnType<typeof versionOf>[]) {
  const shell = await profileShown([versionOf(1), { kind: 'waits' }]);
  shell.replies(RENAME, { kind: 'waits' });
  if (typed !== null) {
    await typesName(typed);
  }
  for (const _ of answers) {
    await act(() => shell.frame(userUpdated));
  }

  await act(async () => {
    for (const answer of answers) {
      shell.answerWaiting(ACCOUNT, answer);
      await settled();
    }
    button('Save').click();
  });

  const sent = renames(shell);
  undrawAndRemoveStandInShell();
  return sent;
}

test('profile_014_a_press_before_the_window_shows_a_newer_version_of_the_name_names_that_version', async () => {
  for (const typed of [null, 'Olivia Smith']) {
    // Where another name follows it, the version is the last of the name that was typed over still.
    for (const answers of [[versionOf(2)], [versionOf(2), versionOf(3, { name: 'Olivia Jones' })]]) {
      expect(await savedBeforeDrawn(typed, ...answers)).toEqual([
        { operation: RENAME, body: { name: typed ?? 'Olivia Owner' }, if_match: '"2"' },
      ]);
    }
  }
});

test('profile_014_a_press_before_the_window_shows_a_newer_name_names_the_version_of_the_name_that_it_shows', async () => {
  expect(await savedBeforeDrawn(null, versionOf(2, { name: 'Olivia Jones' }))).toEqual([
    { operation: RENAME, body: { name: 'Olivia Owner' }, if_match: '"1"' },
  ]);
});

test('profile_014_an_account_whose_answer_had_no_version_is_renamed_without_one', async () => {
  const shell = await profileShown([{ kind: 'success', status: 200, body: versionOf(1).body }]);
  shell.replies(RENAME, { kind: 'waits' });

  await userEvent.click(button('Save'));

  expect(renames(shell)).toEqual([{ operation: RENAME, body: { name: 'Olivia Owner' } }]);
});

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  expectNoPressTaken,
  expectNoWaitLine,
  expectWaiting,
  expectWorking,
  waitLine,
} from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectRightBeside, expectRightUnder, holderOf, toastOf } from '../../tests/window/page';
import {
  ACCOUNT,
  button,
  expectToastOf,
  frameGoes,
  leaves,
  nameField,
  OUTDATED,
  profileShown,
  REMOVE_AVATAR,
  RENAME,
  section,
  typesName,
  versionOf,
  WITH_PHOTO,
} from '../../tests/window/profile';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { fieldErrors, fieldErrorsOfAnotherCode, NOTHING_CHANGED } from '../../tests/window/sign_in';
import { userUpdated } from '../../tests/window/window_frame_reads';

const TITLE = "Couldn't save your name";
const RENAMED_ELSEWHERE =
  'Your name was changed on another device while you were typing. The latest is shown.';

/** The line under the field, which a screen reader hears as an alert, or `null` where none shows. */
const line = (): string | null => {
  const shown = within(section('Name')).queryByRole('alert');
  if (shown !== null) {
    expectRightUnder(shown, nameField());
  }
  return shown?.textContent ?? null;
};

/** Whether the field says that what it holds is invalid. */
const invalid = (): boolean => nameField().getAttribute('aria-invalid') === 'true';

/** The renames that the window sent `shell`. */
const renames = (shell: StandInShell) => shell.requestsOf(RENAME);

/**
 * Shows the page, whose reads of the account give `accounts`, in turn, types the name `Olivia Smith`, and
 * presses `Save`, whose requests `shell` answers with `replies`, in turn.
 */
async function saves(replies: Reply[], accounts?: Reply[]): Promise<StandInShell> {
  const shell = await profileShown(accounts);
  shell.replies(RENAME, ...replies);
  await typesName('Olivia Smith');
  await userEvent.click(button('Save'));
  await waitFor(() => expect(renames(shell)).toHaveLength(1));
  return shell;
}

test('profile_013_the_field_holds_the_name_of_the_account_beside_save_and_follows_a_change_elsewhere', async () => {
  const shell = await profileShown([versionOf(1), versionOf(2, { name: 'Olivia Jones' })]);

  expect(nameField().value).toBe('Olivia Owner');
  expectRightBeside(holderOf(nameField(), screen.getByText('Your name')), button('Save'));
  await act(() => shell.frame(userUpdated));

  await waitFor(() => expect(nameField().value).toBe('Olivia Jones'));
});

/** Shows the page, types the name `Olivia Smith`, and has the account be read again meanwhile, which gives `second`. */
async function typedWhile(second: Reply): Promise<StandInShell> {
  const shell = await profileShown([versionOf(1), second]);
  await typesName('Olivia Smith');
  await act(() => shell.frame(userUpdated));
  await waitFor(() => expect(shell.requestsOf(ACCOUNT)).toHaveLength(2));
  await settled();
  return shell;
}

test('profile_013_the_field_keeps_what_the_person_typed_where_the_name_changes_elsewhere', async () => {
  await typedWhile(versionOf(2, { name: 'Olivia Jones' }));

  expect(nameField().value).toBe('Olivia Smith');
  expect(line()).toBeNull();
});

test('profile_014_save_and_enter_in_the_field_each_send_the_words_as_they_were_typed', async () => {
  for (const press of [
    () => userEvent.click(button('Save')),
    async () => {
      nameField().focus();
      await userEvent.keyboard('{Enter}');
    },
  ]) {
    const shell = await profileShown([versionOf(1), { kind: 'waits' }]);
    shell.replies(RENAME, { kind: 'waits' });
    await typesName(' Olivia  Smith ');

    await press();

    expect(renames(shell)).toEqual([
      { operation: RENAME, body: { name: ' Olivia  Smith ' }, if_match: '"1"' },
    ]);
    expectWorking(button('Save'), true);
    expectWaiting(nameField(), true);
    await expectNoPressTaken(userEvent.setup(), button('Save'), () => renames(shell).length, 1);
    nameField().focus();
    await userEvent.keyboard('{Enter}');
    expect(renames(shell)).toHaveLength(1);
    await act(async () => shell.answerWaiting(RENAME, versionOf(2, { name: 'Olivia Smith' })));
    expect(nameField().value).toBe('Olivia Smith');
    expectWorking(button('Save'), false);
    expectWaiting(nameField(), false);
    expect(
      within(toastOf('Name changed')).getByText('The people you work with see the new name.'),
    ).toBeDefined();
    await userEvent.click(button('Close'));
    undrawAndRemoveStandInShell();
  }
});

test('profile_014_an_empty_name_is_sent_too', async () => {
  const shell = await profileShown();
  shell.replies(RENAME, { kind: 'waits' });
  await userEvent.clear(nameField());

  await userEvent.click(button('Save'));

  expect(renames(shell)).toEqual([{ operation: RENAME, body: { name: '' }, if_match: '"1"' }]);
});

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

test('profile_014_an_account_whose_answer_had_no_version_is_renamed_without_one', async () => {
  const shell = await profileShown([{ kind: 'success', status: 200, body: versionOf(1).body }]);
  shell.replies(RENAME, { kind: 'waits' });

  await userEvent.click(button('Save'));

  expect(renames(shell)).toEqual([{ operation: RENAME, body: { name: 'Olivia Owner' } }]);
});

test('profile_014_the_toast_of_a_new_name_leaves_by_itself', async () => {
  const person = personWithClock();
  const shell = await profileShown([versionOf(1), versionOf(2)]);
  shell.replies(RENAME, versionOf(2));
  await person.click(button('Save'));
  await waitFor(() => expect(toastOf('Name changed')).toBeDefined());

  moveClock(5_000);

  expect(screen.queryByText('Name changed')).toBeNull();
});

test('profile_014_save_works_on_once_the_page_shows_again_and_takes_no_press', async () => {
  const shell = await saves([{ kind: 'waits' }]);

  await leaves(true);

  expectWorking(button('Save'), true);
  expectWaiting(nameField(), true);
  await expectNoPressTaken(userEvent.setup(), button('Save'), () => renames(shell).length, 1);
  await act(async () => shell.answerWaiting(RENAME, versionOf(2, { name: 'Olivia Smith' })));
  expectWorking(button('Save'), false);
  expectWaiting(nameField(), false);
});

test('profile_014_save_works_until_its_own_request_has_ended_whatever_else_of_the_account_changes', async () => {
  const shell = await saves([{ kind: 'waits' }], [WITH_PHOTO, { kind: 'waits' }]);
  shell.replies(REMOVE_AVATAR, { kind: 'success', status: 204, body: null });

  await userEvent.click(button('Remove'));

  await waitFor(() => expect(toastOf('Photo removed')).toBeDefined());
  expectWorking(button('Save'), true);
  expectWaiting(nameField(), true);
});

test('profile_015_a_name_that_the_api_refuses_is_marked_with_its_line_until_the_next_press', async () => {
  const shell = await saves([fieldErrors('/name'), { kind: 'waits' }]);

  await waitFor(() => expect(line()).toBe('Enter a name of 1 to 100 characters.'));
  expect(invalid()).toBe(true);
  expect(nameField().value).toBe('Olivia Smith');
  expect(document.activeElement).toBe(nameField());
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await userEvent.keyboard('{Enter}');

  await waitFor(() => expect(renames(shell)).toHaveLength(2));
  expect(line()).toBeNull();
  expect(invalid()).toBe(false);
});

test('profile_015_the_field_error_of_the_name_counts_among_others_too', async () => {
  await saves([fieldErrors('/nickname', '/name')]);

  await waitFor(() => expect(line()).toBe('Enter a name of 1 to 100 characters.'));
});

test('profile_015_a_field_error_of_another_field_or_of_another_code_is_a_failure_with_nothing_to_fix', async () => {
  for (const refused of [fieldErrors('/nickname'), fieldErrorsOfAnotherCode('/name')]) {
    await saves([refused]);

    await expectToastOf(refused, TITLE);

    expect(line()).toBeNull();
    expect(invalid()).toBe(false);
    undrawAndRemoveStandInShell();
  }
});

test('profile_016_where_the_name_was_changed_elsewhere_the_field_shows_the_latest_and_says_why', async () => {
  const shell = await saves(
    [OUTDATED, { kind: 'waits' }],
    [versionOf(1), versionOf(2, { name: 'Olivia Jones' })],
  );

  await waitFor(() => expect(line()).toBe(RENAMED_ELSEWHERE));
  expect(nameField().value).toBe('Olivia Jones');
  expect(invalid()).toBe(true);
  expect(document.activeElement).toBe(nameField());
  expect(shell.requestsOf(ACCOUNT)).toHaveLength(2);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await userEvent.type(nameField(), '-Smith{Enter}');

  await waitFor(() => expect(renames(shell)).toHaveLength(2));
  expect(renames(shell)[1]).toEqual({
    operation: RENAME,
    body: { name: 'Olivia Jones-Smith' },
    if_match: '"2"',
  });
  expect(line()).toBeNull();
  expect(invalid()).toBe(false);
});

test('profile_016_the_read_after_the_refusal_follows_one_that_was_under_way_which_may_be_older', async () => {
  const shell = await profileShown([versionOf(1), { kind: 'waits' }]);
  shell.replies(RENAME, OUTDATED);
  await act(() => shell.frame(userUpdated));
  await typesName('Olivia Smith');
  await userEvent.click(button('Save'));
  await waitFor(() => expect(renames(shell)).toHaveLength(1));

  await act(async () => shell.answerWaiting(ACCOUNT, versionOf(1)));
  await settled();

  expect(line()).toBeNull();
  expectWorking(button('Save'), true);
  await act(async () => shell.answerWaiting(ACCOUNT, versionOf(2, { name: 'Olivia Jones' })));
  await waitFor(() => expect(line()).toBe(RENAMED_ELSEWHERE));
  expect(nameField().value).toBe('Olivia Jones');
});

test('profile_016_where_the_name_is_the_same_the_field_keeps_what_was_typed_and_the_next_press_names_the_new_version', async () => {
  const shell = await saves(
    [OUTDATED, { kind: 'waits' }],
    [versionOf(1), versionOf(2, { email: 'olivia@example.com' })],
  );

  await expectToastOf(OUTDATED, TITLE);

  expect(line()).toBeNull();
  expect(nameField().value).toBe('Olivia Smith');
  await userEvent.click(button('Save'));
  expect(renames(shell)[1]).toEqual({
    operation: RENAME,
    body: { name: 'Olivia Smith' },
    if_match: '"2"',
  });
});

test('profile_016_where_the_account_cant_be_read_again_the_toast_shows_that_failure', async () => {
  await saves([OUTDATED], [versionOf(1), { kind: 'no_answer' }]);

  await expectToastOf({ kind: 'no_answer' }, TITLE);

  expect(line()).toBeNull();
  expect(nameField().value).toBe('Olivia Smith');
  expectWorking(button('Save'), false);
});

test('profile_017_any_other_failure_shows_the_toast_and_the_field_keeps_what_was_typed', async () => {
  for (const failure of failuresOfEachKind('request.email_unverified')) {
    const shell = await saves([failure]);

    await expectToastOf(failure, TITLE);

    expect(shell.requestsOf(ACCOUNT)).toHaveLength(1);
    expect(line()).toBeNull();
    expect(nameField().value).toBe('Olivia Smith');
    expectWorking(button('Save'), false);
    undrawAndRemoveStandInShell();
  }
});

test('profile_017_after_too_many_requests_save_waits_with_its_line_under_the_field_and_enter_sends_nothing', async () => {
  const person = personWithClock();
  const shell = await profileShown();
  shell.replies(RENAME, TOO_MANY);
  await person.click(button('Save'));

  await waitFor(() => expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.'));
  expectRightUnder(waitLine(), holderOf(nameField(), button('Save')));
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expectWaiting(button('Save'), true);
  await expectNoPressTaken(person, button('Save'), () => renames(shell).length, 1);
  await person.click(nameField());
  await person.keyboard('{Enter}');
  expect(renames(shell)).toHaveLength(1);
  moveClock(719_000);
  expectWaiting(button('Save'), true);
  moveClock(1_000);
  expectWaiting(button('Save'), false);
  expectNoWaitLine();
});

test('profile_017_the_wait_goes_with_the_page', async () => {
  await saves([TOO_MANY]);
  await waitFor(() => expectWaiting(button('Save'), true));

  await leaves(true);

  expectWaiting(button('Save'), false);
  expectNoWaitLine();
});

test('profile_017_where_the_window_s_frame_has_gone_a_toast_says_the_refusal_and_the_account_is_read_no_more', async () => {
  const shell = await saves([{ kind: 'waits' }]);
  await frameGoes();

  await act(async () => shell.answerWaiting(RENAME, OUTDATED));

  expect(within(await waitFor(() => toastOf(TITLE))).getByText(NOTHING_CHANGED)).toBeDefined();
  expect(shell.requestsOf(ACCOUNT)).toHaveLength(1);
});

test('profile_017_where_the_page_has_gone_a_toast_says_each_failure', async () => {
  for (const [failure, words] of [
    [fieldErrors('/name'), NOTHING_CHANGED],
    [OUTDATED, NOTHING_CHANGED],
    [TOO_MANY, 'Too many tries. You can try again in 12 minutes.'],
  ] as const) {
    const shell = await saves([{ kind: 'waits' }], [versionOf(1), versionOf(2, { name: 'Olivia Jones' })]);
    await leaves(true);

    await act(async () => shell.answerWaiting(RENAME, failure));

    const toast = await waitFor(() => toastOf(TITLE));
    expect(within(toast).getByText(words)).toBeDefined();
    expect(line()).toBeNull();
    expectWaiting(button('Save'), false);
    await userEvent.click(button('Close'));
    undrawAndRemoveStandInShell();
  }
});

/** Shows the page of a person with a photo, who removes it, and saves a name that `shell` refuses since another change came first, whose read of the account waits. */
async function refusedWhileThePhotoGoes(): Promise<StandInShell> {
  const shell = await profileShown([WITH_PHOTO, { kind: 'waits' }]);
  shell.replies(REMOVE_AVATAR, { kind: 'waits' });
  shell.replies(RENAME, OUTDATED);
  await userEvent.click(button('Remove'));
  await typesName('Olivia Smith');
  await userEvent.click(button('Save'));
  await waitFor(() => expect(shell.requestsOf(ACCOUNT)).toHaveLength(2));
  await act(async () => shell.answerWaiting(REMOVE_AVATAR, { kind: 'success', status: 204, body: null }));
  return shell;
}

test('profile_016_where_the_answer_to_another_change_overtakes_that_read_the_next_read_says_whether_the_name_changed', async () => {
  const shell = await refusedWhileThePhotoGoes();
  const renamed = versionOf(3, { name: 'Olivia Jones' });

  await act(async () => shell.answerWaiting(ACCOUNT, renamed));
  await settled();

  expect(line()).toBeNull();
  expectWorking(button('Save'), true);
  await act(async () => shell.answerWaiting(ACCOUNT, renamed));
  await waitFor(() => expect(line()).toBe(RENAMED_ELSEWHERE));
  expect(nameField().value).toBe('Olivia Jones');
});

test('profile_017_where_the_window_s_frame_goes_before_that_read_began_a_toast_says_the_refusal_too', async () => {
  const shell = await profileShown([versionOf(1), { kind: 'waits' }]);
  shell.replies(RENAME, OUTDATED);
  await act(() => shell.frame(userUpdated));
  await userEvent.click(button('Save'));
  await waitFor(() => expect(renames(shell)).toHaveLength(1));
  await settled();

  await frameGoes();

  expect(within(await waitFor(() => toastOf(TITLE))).getByText(NOTHING_CHANGED)).toBeDefined();
});

test('profile_017_where_the_window_s_frame_goes_once_another_change_overtook_that_read_a_toast_says_the_refusal_too', async () => {
  const shell = await refusedWhileThePhotoGoes();
  await frameGoes();

  await act(async () => shell.answerWaiting(ACCOUNT, versionOf(3)));

  expect(within(await waitFor(() => toastOf(TITLE))).getByText(NOTHING_CHANGED)).toBeDefined();
  expect(shell.requestsOf(ACCOUNT)).toHaveLength(2);
});

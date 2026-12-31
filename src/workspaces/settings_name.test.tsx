import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, TOO_MANY } from '../../tests/window/answers';
import { expectWaiting, expectWorking, waitLine } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectRightBeside, expectRightUnder, holderOf, toastOf } from '../../tests/window/page';
import {
  BY_ID,
  button,
  control,
  GONE,
  leavesThePage,
  nameField,
  OUTDATED,
  opensAnother,
  presses,
  RENAME,
  section,
  settingsShown,
  versionOf,
} from '../../tests/window/settings';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { fieldErrors, NOTHING_CHANGED } from '../../tests/window/sign_in';
import { expectToastOf } from '../../tests/window/toasts';
import { workspaceUpdated } from '../../tests/window/window_frame_reads';
import { LIST } from '../../tests/window/workspace_again';
import { ACME, SIDE_PROJECT, workspacesRead } from '../../tests/window/workspaces';

const TITLE = "Couldn't rename the workspace";
const MEANWHILE = 'Someone renamed this workspace while you were typing. The latest name is shown.';

/** The renames that the window sent `shell`. */
const renames = (shell: StandInShell) => shell.requestsOf(RENAME);

/** The rename of Acme to `name`, against the version `version`. */
const renameTo = (name: string, version: number) => ({
  operation: RENAME,
  path: { workspace_id: ACME.id },
  body: { name },
  if_match: `"${version}"`,
});

/** The line under the field, which a screen reader hears as an alert, or `null` where none shows. */
const line = (): string | null => {
  const shown = within(section('Name')).queryByRole('alert');
  if (shown !== null) {
    expectRightUnder(shown, nameField());
  }
  return shown?.textContent ?? null;
};

/** Types `name` in the field, in the place of what it holds. */
async function typesName(name: string): Promise<void> {
  await userEvent.clear(nameField());
  await userEvent.type(nameField(), name);
}

/** Shows the page, whose reads of Acme give `reads`, in turn, types `name`, and presses `Save`, whose requests are answered with `replies`. */
async function saves(replies: Reply[], reads?: Reply[], name = 'Acme Ltd'): Promise<StandInShell> {
  const shell = await settingsShown(reads === undefined ? {} : { reads });
  shell.replies(RENAME, ...replies);
  await typesName(name);
  await presses('Save');
  await waitFor(() => expect(renames(shell)).toHaveLength(1));
  return shell;
}

/** Has a frame have Acme read again, and waits until that read, the `count`th, has ended. */
async function readsAgain(shell: StandInShell, count: number): Promise<void> {
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(count));
  await settled();
}

test('workspaces_029_the_field_holds_the_name_beside_save_and_follows_a_change_elsewhere', async () => {
  const shell = await settingsShown({ reads: [versionOf(1), versionOf(2, 'owner', { name: 'Acme Inc' })] });

  expect(nameField().value).toBe('Acme');
  expect(nameField().getAttribute('autocomplete')).toBeNull();
  expectRightBeside(holderOf(nameField(), screen.getByText('Workspace name')), button('Save'));
  await readsAgain(shell, 2);

  expect(nameField().value).toBe('Acme Inc');
});

test('workspaces_029_save_and_enter_each_send_the_words_as_typed_and_the_toast_says_that_it_was_renamed', async () => {
  for (const press of [() => presses('Save'), () => userEvent.type(nameField(), '{Enter}')]) {
    const shell = await settingsShown({ reads: [versionOf(1), { kind: 'waits' }] });
    shell.replies(RENAME, { kind: 'waits' });
    await typesName(' Acme  Ltd');

    await press();

    expect(renames(shell)).toEqual([renameTo(' Acme  Ltd', 1)]);
    expectWorking(button('Save'), true);
    expectWaiting(nameField(), true);
    await act(async () => shell.answerWaiting(RENAME, versionOf(2, 'owner', { name: 'Acme Ltd' })));
    expect(nameField().value).toBe('Acme Ltd');
    expectWorking(button('Save'), false);
    const toast = toastOf('Workspace renamed');
    expect(within(toast).getByText('Everyone in it sees the new name.')).toBeDefined();
    await presses('Close');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_029_the_rename_names_the_version_of_the_name_over_which_the_person_typed', async () => {
  const reads = [
    versionOf(1),
    versionOf(2, 'owner', { name: 'Acme Inc' }),
    versionOf(3),
    versionOf(4, 'owner', { name: 'Acme Inc' }),
  ];
  const shell = await settingsShown({ reads });
  shell.replies(RENAME, { kind: 'waits' });
  await typesName('Acme');
  await readsAgain(shell, 2);
  await userEvent.type(nameField(), ' Ltd');
  await readsAgain(shell, 3);
  await readsAgain(shell, 4);

  await presses('Save');

  // The last version named Acme, and not the one that the area holds, nor the first of that name.
  expect(renames(shell)).toEqual([renameTo('Acme Ltd', 3)]);
});

test('workspaces_027_a_second_rename_names_the_version_that_the_first_ones_answer_gave', async () => {
  const renamed = versionOf(2, 'owner', { name: 'Acme Ltd' });
  const shell = await saves([renamed, { kind: 'waits' }], [versionOf(1), { kind: 'waits' }]);
  await waitFor(() => expect(nameField().value).toBe('Acme Ltd'));
  await userEvent.type(nameField(), ' Co');

  await userEvent.keyboard('{Enter}');

  expect(renames(shell).at(-1)).toEqual(renameTo('Acme Ltd Co', 2));
});

test('workspaces_029_the_rename_goes_on_while_the_person_looks_at_another_page', async () => {
  const shell = await saves([{ kind: 'waits' }], [versionOf(1), { kind: 'waits' }]);

  await leavesThePage(true);

  expectWorking(button('Save'), true);
  await presses('Save');
  expect(renames(shell)).toHaveLength(1);
  await act(async () => shell.answerWaiting(RENAME, versionOf(2, 'owner', { name: 'Acme Ltd' })));
  expect(nameField().value).toBe('Acme Ltd');
  expect(toastOf('Workspace renamed')).toBeDefined();
});

test('workspaces_030_a_name_of_spaces_alone_says_to_enter_one_and_another_how_long_it_may_be', async () => {
  for (const [name, says] of [
    ['   ', 'Enter a name.'],
    ['x', 'Enter a name of 1 to 255 characters.'],
  ] as const) {
    await saves([fieldErrors('/name'), { kind: 'waits' }], undefined, name);

    await waitFor(() => expect(line()).toBe(says));
    expect(nameField().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(nameField());
    expect(nameField().value).toBe(name);
    await userEvent.type(nameField(), 'y');
    expect(line()).toBe(says);
    await presses('Save');
    expect(line()).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_031_a_name_that_someone_changed_meanwhile_shows_in_the_place_of_what_was_typed', async () => {
  const shell = await saves([OUTDATED, { kind: 'waits' }], [versionOf(1), { kind: 'waits' }]);
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  expectWorking(button('Save'), true);

  await act(async () => shell.answerWaiting(BY_ID, versionOf(2, 'owner', { name: 'Acme Inc' })));

  expect(line()).toBe(MEANWHILE);
  expect(nameField().value).toBe('Acme Inc');
  expect(document.activeElement).toBe(nameField());
  await presses('Save');
  expect(line()).toBeNull();
  expect(renames(shell).at(-1)).toEqual(renameTo('Acme Inc', 2));
});

test('workspaces_031_where_the_name_is_the_same_the_field_keeps_what_was_typed_and_the_next_press_names_the_new_version', async () => {
  const shell = await saves([OUTDATED, { kind: 'waits' }], [versionOf(1), versionOf(2)]);

  await waitFor(() => expect(toastOf(TITLE)).toBeDefined());

  expect(nameField().value).toBe('Acme Ltd');
  expect(line()).toBeNull();
  await presses('Save');
  expect(renames(shell).at(-1)).toEqual(renameTo('Acme Ltd', 2));
});

test('workspaces_032_any_other_failure_shows_a_toast_and_the_field_keeps_what_was_typed', async () => {
  for (const failure of failuresOfEachKind('request.permission_denied')) {
    await saves([failure]);

    await expectToastOf(failure, TITLE);

    expect(nameField().value).toBe('Acme Ltd');
    expectWorking(button('Save'), false);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_032_too_many_tries_have_save_wait_with_a_line_under_it', async () => {
  await saves([TOO_MANY]);

  await waitFor(() => expect(waitLine().textContent).toBe('Too many tries. Try again in 12 minutes.'));

  expectWaiting(button('Save'), true);
  expectRightUnder(waitLine(), button('Save'));
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('workspaces_032_a_failure_that_comes_once_the_page_has_gone_shows_a_toast_whatever_it_is', async () => {
  for (const refused of [fieldErrors('/name'), TOO_MANY]) {
    const shell = await saves([{ kind: 'waits' }]);
    await leavesThePage();

    await act(async () => shell.answerWaiting(RENAME, refused));

    const said = refused === TOO_MANY ? 'Too many tries. You can try again in 12 minutes.' : NOTHING_CHANGED;
    expect(within(toastOf(TITLE)).getByText(said)).toBeDefined();
    await presses('Close');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_032_a_failure_that_comes_while_the_persons_workspaces_are_read_after_another_went_is_said_at_once', async () => {
  const shell = await saves([{ kind: 'waits' }]);
  await opensAnother();
  shell.replies(BY_ID, GONE);
  shell.replies(LIST, { kind: 'waits' });
  await act(() => shell.frame(workspaceUpdated(SIDE_PROJECT.id)));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  await act(async () => shell.answerWaiting(RENAME, OUTDATED));

  await waitFor(() => expect(toastOf(TITLE)).toBeDefined());
});

test('workspaces_032_a_failure_whose_workspace_opened_again_and_was_left_during_that_read_is_said_too', async () => {
  const shell = await saves([{ kind: 'waits' }]);
  await opensAnother();
  shell.replies(BY_ID, GONE);
  shell.replies(LIST, { kind: 'waits' }, workspacesRead(ACME, SIDE_PROJECT));
  await act(() => shell.frame(workspaceUpdated(SIDE_PROJECT.id)));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));
  shell.replies(BY_ID, { kind: 'waits' });
  await userEvent.click(control());
  await userEvent.click(await screen.findByRole('option', { name: 'Acme' }));
  await act(async () => shell.answerWaiting(RENAME, OUTDATED));
  await opensAnother();

  await act(async () => shell.answerWaiting(BY_ID, versionOf(2)));

  await waitFor(() => expect(toastOf(TITLE)).toBeDefined());
});

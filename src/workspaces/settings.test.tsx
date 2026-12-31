import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind } from '../../tests/window/answers';
import { expectTheNextTryAgainToTakeFocus } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectNoBars, expectStillBars } from '../../tests/window/page';
import { WORKSPACE_PICTURE_PATH } from '../../tests/window/pictures';
import {
  acmeAs,
  BY_ID,
  button,
  leavesThePage,
  nameField,
  presses,
  REMOVE_PICTURE,
  RENAME,
  readOf,
  SET_PICTURE,
  sections,
  settingsDrawn,
  settingsShown,
  versionOf,
  WITH_ALL,
} from '../../tests/window/settings';
import type { StandInShell } from '../../tests/window/shell';
import { ACME, workspaceTransferred, workspaceUpdated } from '../../tests/window/window_frame_reads';
import type { Role } from '../contract';

const NOTE = "Couldn't load this page";

/** The column of the page. */
const main = (): HTMLElement => screen.getByRole('main');

/** Has the open workspace be read again, by a frame that says that it changed, and waits until `shell` holds `count` reads of it. */
async function readsAgain(shell: StandInShell, count: number): Promise<void> {
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(count));
  await settled();
}

test('workspaces_026_the_page_reads_the_workspace_by_its_id_as_it_shows_over_still_bars', async () => {
  const shell = settingsDrawn({ reads: [{ kind: 'waits' }] });

  await screen.findByRole('heading', { name: 'Settings', level: 1 });

  await waitFor(() => expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]));
  expectStillBars(main());
  expect(sections()).toEqual([]);
  expect(main().querySelectorAll('input, button')).toHaveLength(1);
  await act(async () => shell.answerWaiting(BY_ID, versionOf(1)));
  expect(sections()[0]).toBe('Name');
  expectNoBars(main());
});

test('workspaces_026_a_page_that_comes_back_shows_its_sections_at_once_and_reads_nothing', async () => {
  const shell = await settingsShown();

  await leavesThePage(true);

  expect(sections()).toContain('Name');
  await settled();
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
});

test('workspaces_026_a_read_that_fails_shows_the_note_whose_try_again_reads_again_and_keeps_the_focus', async () => {
  for (const failure of failuresOfEachKind('request.permission_denied')) {
    const shell = settingsDrawn({ reads: [failure, failure, { kind: 'waits' }] });
    await screen.findByText(NOTE);
    expect(sections()).toEqual([]);

    await expectTheNextTryAgainToTakeFocus();

    await userEvent.click(button('Try again'));
    expectStillBars(main());
    expect(screen.queryByText(NOTE)).toBeNull();
    await act(async () => shell.answerWaiting(BY_ID, versionOf(1)));
    expect(document.activeElement).toBe(nameField());
    expect(shell.requestsOf(BY_ID)).toHaveLength(3);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_026_a_read_for_a_frame_takes_the_place_of_the_note', async () => {
  const shell = settingsDrawn({ reads: [{ kind: 'no_answer' }, versionOf(1)] });
  await screen.findByText(NOTE);

  await readsAgain(shell, 2);

  expect(sections()).toContain('Name');
});

test('workspaces_027_what_the_answer_of_a_change_says_shows_at_once_and_the_workspace_is_read_again', async () => {
  const shell = await settingsShown({ reads: [versionOf(1), { kind: 'waits' }] });
  shell.replies(RENAME, versionOf(2, 'owner', { name: 'Acme Ltd' }));
  await userEvent.type(nameField(), ' Ltd');

  await presses('Save');

  expect(await screen.findByRole('button', { name: 'Acme Ltd, switch workspace' })).toBeDefined();
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await act(async () => shell.answerWaiting(BY_ID, versionOf(3, 'owner', { name: 'Acme Inc' })));
  expect(nameField().value).toBe('Acme Inc');
});

test('workspaces_027_the_answer_of_a_read_that_was_under_way_as_a_changes_came_changes_nothing', async () => {
  const shell = await settingsShown({ reads: [versionOf(1), { kind: 'waits' }, { kind: 'waits' }] });
  await readsAgain(shell, 2);
  shell.replies(RENAME, versionOf(2, 'owner', { name: 'Acme Ltd' }));
  await userEvent.type(nameField(), ' Ltd');
  await presses('Save');
  await screen.findByRole('button', { name: 'Acme Ltd, switch workspace' });

  await act(async () => shell.answerWaiting(BY_ID, versionOf(1)));

  expect(nameField().value).toBe('Acme Ltd');
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(3));
  await act(async () => shell.answerWaiting(BY_ID, versionOf(2, 'owner', { name: 'Acme Ltd' })));
  await settled();
  expect(shell.requestsOf(BY_ID)).toHaveLength(3);
});

test('workspaces_028_each_role_sees_the_sections_of_what_it_may_do_in_their_order', async () => {
  for (const [role, seen] of [
    ['owner', ['Name', 'Picture', 'Ownership', 'Delete workspace']],
    ['admin', ['Name', 'Picture', 'Leave workspace']],
    ['member', ['Name', 'Leave workspace']],
  ] as const satisfies readonly (readonly [Role, readonly string[]])[]) {
    await settingsShown({ role });

    expect(sections()).toEqual(seen);

    expect(screen.queryAllByRole('textbox')).toHaveLength(role === 'member' ? 0 : 1);
    if (role === 'member') {
      expect(screen.getByRole('region', { name: 'Name' }).textContent).toBe('NameAcme');
    }
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_028_a_deployment_without_files_has_no_section_of_the_picture', async () => {
  for (const features of [{ email: true, files: false }, { email: true }]) {
    await settingsShown({ offered: { ...WITH_ALL, features } });

    expect(sections()).toEqual(['Name', 'Ownership', 'Delete workspace']);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_028_where_a_section_goes_with_the_focus_the_pages_first_control_takes_it', async () => {
  for (const [name, role, first] of [
    ['Save', 'member', 'Leave workspace'],
    ['Delete workspace', 'admin', null],
  ] as const) {
    const shell = await settingsShown({ reads: [versionOf(1), versionOf(1, role)] });
    button(name).focus();

    await act(() => shell.frame(workspaceTransferred(ACME.id)));

    await waitFor(() => expect(screen.queryByRole('button', { name })).toBeNull());
    expect(document.activeElement).toBe(first === null ? nameField() : button(first));
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_028_where_the_section_goes_whose_dialog_is_open_the_first_control_takes_the_focus', async () => {
  const shell = await settingsShown({ role: 'owner', reads: [versionOf(1), versionOf(1, 'admin')] });
  await presses('Transfer ownership');
  await screen.findByRole('dialog', { name: 'Transfer ownership of Acme' });

  await act(() => shell.frame(workspaceTransferred(ACME.id)));

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(nameField()));
  expect(acmeAs('admin').permissions).not.toContain('workspace.transfer');
});

test('workspaces_027_a_change_whose_workspace_is_open_no_more_as_the_answer_comes_changes_nothing', async () => {
  const shell = await settingsShown({
    reads: [versionOf(1, 'owner', { picture_url: WORKSPACE_PICTURE_PATH })],
  });
  shell.replies(REMOVE_PICTURE, { kind: 'waits' });
  await presses('Remove');
  await act(async () => screen.getByText('Open Side Project').click());

  await act(async () => shell.answerWaiting(REMOVE_PICTURE, { kind: 'success', status: 204, body: null }));

  await settled();
  expect(screen.getByText('first page of Side Project')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toHaveLength(1);
  expect(shell.requestsOf(SET_PICTURE)).toEqual([]);
});

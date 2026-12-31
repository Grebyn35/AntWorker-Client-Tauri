import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, GONE, INTERNAL_ERROR } from '../../tests/window/answers';
import { aFrameDrawn, expectTheNextTryAgainToTakeFocus } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { barsOf, expectInOrder, expectNoBars, expectStillBars, toastOf } from '../../tests/window/page';
import { WORKSPACE_PICTURE_PATH } from '../../tests/window/pictures';
import {
  acmeAs,
  BY_ID,
  button,
  control,
  leavesThePage,
  nameField,
  OUTDATED,
  opensAnother,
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
import type { Reply, StandInShell } from '../../tests/window/shell';
import {
  ACME,
  SIDE_PROJECT,
  workspaceTransferred,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { LIST, workspacesRead } from '../../tests/window/workspaces';
import type { Role } from '../contract';
import { readPermissionsAgain } from './open';

const NOTE = "Couldn't load this page";

/** The column of the page. */
const main = (): HTMLElement => screen.getByRole('main');

/** Has the open workspace be read again, by a frame that says that it changed, and waits until `shell` holds `count` reads of it. */
async function readsAgain(shell: StandInShell, count: number): Promise<void> {
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(count));
  await settled();
}

/** Renames Acme to `Acme Ltd` on the page, which `shell` answers with the version 2, and waits until the control says so. */
async function becomesAcmeLtd(shell: StandInShell): Promise<void> {
  shell.replies(RENAME, versionOf(2, 'owner', { name: 'Acme Ltd' }));
  await userEvent.type(nameField(), ' Ltd');
  await presses('Save');
  await screen.findByRole('button', { name: 'Acme Ltd, switch workspace' });
}

test('workspaces_026_the_page_reads_the_workspace_by_its_id_as_it_shows_over_still_bars', async () => {
  const shell = settingsDrawn({ reads: [{ kind: 'waits' }] });

  const title = await screen.findByRole('heading', { name: 'Settings', level: 1 });

  await waitFor(() => expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id)]));
  expectStillBars(main());
  expectInOrder(title, barsOf(main()));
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

test('workspaces_026_the_sections_that_come_after_try_again_leave_the_focus_where_the_person_took_it', async () => {
  const shell = settingsDrawn({ reads: [{ kind: 'no_answer' }, { kind: 'waits' }] });
  await screen.findByText(NOTE);
  await presses('Try again');
  act(() => control().focus());

  await act(async () => shell.answerWaiting(BY_ID, versionOf(1)));

  expect(sections()).toContain('Name');
  expect(document.activeElement).toBe(control());
});

test('workspaces_026_a_read_for_a_frame_takes_the_place_of_the_note', async () => {
  const shell = settingsDrawn({ reads: [{ kind: 'no_answer' }, versionOf(1)] });
  await screen.findByText(NOTE);

  await readsAgain(shell, 2);

  expect(sections()).toContain('Name');
});

test('workspaces_026_a_workspace_that_went_before_its_version_came_and_opens_anew_is_read_again', async () => {
  const shell = settingsDrawn({ reads: [GONE, { kind: 'waits' }] });
  // Each answer gives an object of its own, as one that the shell reads does.
  shell.replies(LIST, workspacesRead(acmeAs('owner')), workspacesRead(acmeAs('owner')));

  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await settled();
  expectStillBars(main());
  await act(async () => shell.answerWaiting(BY_ID, versionOf(1)));
  expect(sections()).toContain('Name');
});

test('workspaces_028_where_the_workspace_went_and_opens_anew_the_focus_of_a_control_goes_to_the_pages_first', async () => {
  for (const holds of [
    async () => button('Delete workspace').focus(),
    async () => {
      await presses('Transfer ownership');
      await screen.findByRole('dialog', { name: 'Transfer ownership of Acme' });
    },
  ]) {
    const shell = await settingsShown({ reads: [versionOf(1), GONE, { kind: 'waits' }] });
    shell.replies(LIST, workspacesRead(acmeAs('owner')));
    await holds();
    await act(() => shell.frame(workspaceTransferred(ACME.id)));
    await waitFor(() => expect(sections()).toEqual([]));
    await aFrameDrawn();

    await act(async () => shell.answerWaiting(BY_ID, versionOf(1)));

    expect(sections()).toContain('Name');
    await waitFor(() => expect(document.activeElement).toBe(nameField()));
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_027_what_the_answer_of_a_change_says_shows_at_once_and_the_workspace_is_read_again', async () => {
  const shell = await settingsShown({ reads: [versionOf(1), { kind: 'waits' }] });

  await becomesAcmeLtd(shell);

  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await act(async () => shell.answerWaiting(BY_ID, versionOf(3, 'owner', { name: 'Acme Inc' })));
  expect(nameField().value).toBe('Acme Inc');
});

test('workspaces_027_the_answer_of_a_read_that_was_under_way_as_a_changes_came_changes_nothing', async () => {
  const shell = await settingsShown({ reads: [versionOf(1), { kind: 'waits' }, { kind: 'waits' }] });
  await readsAgain(shell, 2);
  await becomesAcmeLtd(shell);

  await act(async () => shell.answerWaiting(BY_ID, versionOf(1)));

  expect(nameField().value).toBe('Acme Ltd');
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(3));
  await act(async () => shell.answerWaiting(BY_ID, versionOf(2, 'owner', { name: 'Acme Ltd' })));
  await settled();
  expect(shell.requestsOf(BY_ID)).toHaveLength(3);
});

test('workspaces_027_what_waits_for_the_read_that_a_changes_answer_overtook_waits_for_the_next', async () => {
  const shell = await settingsShown({ reads: [versionOf(1), { kind: 'waits' }, { kind: 'waits' }] });
  let went: boolean | null = null;
  void readPermissionsAgain(ACME.id, 'workspace.transfer').then((answer) => {
    went = answer;
  });
  await becomesAcmeLtd(shell);

  await act(async () => shell.answerWaiting(BY_ID, versionOf(1)));

  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(3));
  expect(went).toBeNull();
  await act(async () => shell.answerWaiting(BY_ID, versionOf(2, 'admin', { name: 'Acme Ltd' })));
  expect(went).toBe(true);
});

test('workspaces_027_what_waits_for_a_read_that_a_changes_answer_overtook_has_its_answer_as_that_read_fails', async () => {
  const shell = await settingsShown({ reads: [versionOf(1), { kind: 'waits' }, { kind: 'waits' }] });
  const went = readPermissionsAgain(ACME.id, 'workspace.transfer');
  await becomesAcmeLtd(shell);

  await act(async () => shell.answerWaiting(BY_ID, INTERNAL_ERROR));

  expect(await went).toBe(false);
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(3));
});

test('workspaces_027_a_read_that_a_changes_answer_overtook_and_that_finds_the_workspace_gone_opens_the_next', async () => {
  const shell = await settingsShown({ reads: [versionOf(1), { kind: 'waits' }] });
  await readsAgain(shell, 2);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  await becomesAcmeLtd(shell);

  await act(async () => shell.answerWaiting(BY_ID, GONE));

  expect(await screen.findByText('first page of Side Project')).toBeDefined();
  expect(shell.requestsOf(BY_ID)).toHaveLength(2);
});

test('workspaces_027_what_waits_for_a_read_that_a_change_overtook_learns_what_it_says_once_another_is_open', async () => {
  const shell = await settingsShown({ reads: [versionOf(1), { kind: 'waits' }] });
  const went = readPermissionsAgain(ACME.id, 'workspace.transfer');
  await becomesAcmeLtd(shell);
  await opensAnother();

  await act(async () => shell.answerWaiting(BY_ID, versionOf(1, 'admin')));

  expect(await went).toBe(true);
});

/** Presses `Save`, whose request is answered with `answer` once the area holds no workspace, as `ends` says: after a sign-out, or after Acme went and left the person in none. */
async function savesOnceNoneIsOpen(
  ends: 'signs out' | 'is in none',
  answer: Exclude<Reply, { kind: 'waits' }>,
): Promise<void> {
  const shell = await settingsShown();
  shell.replies(RENAME, { kind: 'waits' });
  await presses('Save');
  if (ends === 'signs out') {
    await act(async () => screen.getByText('Sign out').click());
  } else {
    shell.replies(LIST, workspacesRead());
    shell.replies(BY_ID, GONE);
    await act(() => shell.frame(workspaceUpdated(ACME.id)));
    await screen.findByRole('heading', { name: "You're not in a workspace" });
  }
  await act(async () => shell.answerWaiting(RENAME, answer));
  await settled();
}

test('workspaces_027_a_change_whose_answer_comes_once_no_workspace_is_open_changes_nothing', async () => {
  for (const ends of ['signs out', 'is in none'] as const) {
    await savesOnceNoneIsOpen(ends, versionOf(2));

    expect(toastOf('Workspace renamed')).toBeDefined();
    expect(screen.queryByText("Couldn't rename the workspace")).toBeNull();
    expect(screen.queryByRole('button', { name: 'Acme, switch workspace' })).toBeNull();
    await presses('Close');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_032_a_change_that_is_refused_as_older_once_no_workspace_is_open_shows_the_toast', async () => {
  for (const ends of ['signs out', 'is in none'] as const) {
    await savesOnceNoneIsOpen(ends, OUTDATED);

    expect(toastOf("Couldn't rename the workspace")).toBeDefined();
    await presses('Close');
    undrawAndRemoveStandInShell();
  }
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

test('workspaces_028_a_section_goes_by_the_permission_that_it_takes_and_not_by_the_role', async () => {
  const permissions = ['workspace.read', 'workspace.leave'];
  await settingsShown({ reads: [versionOf(1, 'owner', { permissions })] });

  expect(sections()).toEqual(['Name', 'Leave workspace']);
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('workspaces_028_handing_over_and_deleting_each_take_a_permission_of_their_own', async () => {
  for (const [permission, name] of [
    ['workspace.transfer', 'Ownership'],
    ['workspace.delete', 'Delete workspace'],
  ] as const) {
    await settingsShown({ reads: [versionOf(1, 'owner', { permissions: ['workspace.read', permission] })] });

    expect(sections()).toEqual(['Name', name]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_028_whoever_may_do_all_of_it_sees_each_section_in_its_order', async () => {
  // No role of the contract's gives both the leaving and the transfer, and the page reads the permissions alone.
  const permissions = [...acmeAs('owner').permissions, 'workspace.leave'];
  await settingsShown({ reads: [versionOf(1, 'owner', { permissions })] });

  expect(sections()).toEqual(['Name', 'Picture', 'Leave workspace', 'Ownership', 'Delete workspace']);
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

test('workspaces_028_a_section_that_goes_while_the_focus_is_elsewhere_leaves_it_there', async () => {
  const shell = await settingsShown({ reads: [versionOf(1), versionOf(1, 'admin')] });
  button('Upload picture').focus();

  await act(() => shell.frame(workspaceTransferred(ACME.id)));

  await waitFor(() => expect(sections()).toEqual(['Name', 'Picture', 'Leave workspace']));
  await aFrameDrawn();
  expect(document.activeElement).toBe(button('Upload picture'));
});

test('workspaces_028_where_no_section_has_a_control_any_more_the_page_shows_the_name_alone', async () => {
  const nothing = versionOf(1, 'member', { permissions: ['workspace.read'] });
  const shell = await settingsShown({ reads: [versionOf(1), nothing] });
  button('Save').focus();

  await act(() => shell.frame(workspaceTransferred(ACME.id)));

  await waitFor(() => expect(sections()).toEqual(['Name']));
  expect(within(main()).queryAllByRole('button')).toHaveLength(1);
  expect(screen.getByRole('region', { name: 'Name' }).textContent).toBe('NameAcme');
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

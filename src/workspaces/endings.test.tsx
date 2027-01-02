import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { expectWorking } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  asked,
  confirms,
  DELETE_IT,
  DELETION,
  goesMeanwhile,
  LEAVE_IT,
  LEAVING,
  WENT,
} from '../../tests/window/endings';
import { SECOND } from '../../tests/window/list';
import { ADAM, OLIVIA } from '../../tests/window/members';
import { toastOf } from '../../tests/window/page';
import { PROVE, PROVED, proveWith } from '../../tests/window/proof';
import {
  answersEnded,
  BY_ID,
  button,
  control,
  DELETE,
  dialog,
  dialogs,
  ENDED,
  expectNoToast,
  expectToGoWithTheSession,
  isGone,
  LEAVE,
  leavesThePage,
  opensAnother,
  PROOF,
  presses,
  section,
  settingsShown,
  versionOf,
} from '../../tests/window/settings';
import { closesTheToasts } from '../../tests/window/toasts';
import { workspaceUpdated } from '../../tests/window/window_frame_reads';
import { kept, LIST, LIST_READ } from '../../tests/window/workspace_again';
import {
  ACME,
  MEMBERS,
  MIA,
  membersPage,
  membersRead,
  NORTHWIND,
  SIDE_PROJECT,
  workspacesRead,
} from '../../tests/window/workspaces';

test('workspaces_037_leaving_asks_first_with_what_is_lost_and_the_focus_on_cancel', async () => {
  await asked(LEAVING);

  const asks = dialog(LEAVE_IT);
  expect(
    within(asks).getByText('You lose access at once. Someone would have to invite you again.'),
  ).toBeDefined();
  expect(document.activeElement).toBe(dialogs(LEAVE_IT, 'Cancel'));
  expect(dialogs(LEAVE_IT, 'Leave workspace').className).toContain('bg-red');
  await userEvent.keyboard('{Escape}');
  await isGone(LEAVE_IT);
  await waitFor(() => expect(document.activeElement).toBe(button('Leave workspace')));
  const line = 'You lose access to this workspace at once. Someone would have to invite you again.';
  expect(within(section('Leave workspace')).getByText(line)).toBeDefined();
});

test('workspaces_038_deleting_reads_how_many_members_there_are_and_says_it', async () => {
  for (const [answer, says] of [
    [membersRead(MIA, ADAM, OLIVIA), ', for all 3 members.'],
    [membersRead(OLIVIA), '.'],
    [membersPage(SECOND, ADAM, OLIVIA), ', for every member.'],
    [INTERNAL_ERROR, ', for every member.'],
  ] as const) {
    const shell = await settingsShown();
    shell.replies(MEMBERS, { kind: 'waits' });
    await presses('Delete workspace');
    expectWorking(button('Delete workspace'), true);
    expect(shell.requestsOf(MEMBERS)).toEqual([
      { operation: MEMBERS, path: { workspace_id: ACME.id }, query: { limit: 100 } },
    ]);

    await act(async () => shell.answerWaiting(MEMBERS, answer));

    const asks = await screen.findByRole('alertdialog', { name: DELETE_IT });
    const line = `The workspace and everything in it are deleted${says} This can't be undone.`;
    expect(within(asks).getByText(line)).toBeDefined();
    // Of a read that failed, nothing is said.
    expect(screen.queryAllByRole('alertdialog', { hidden: true })).toEqual([asks]);
    expect(dialogs(DELETE_IT, 'Delete workspace').className).toContain('bg-red');
    await userEvent.keyboard('{Escape}');
    await isGone(DELETE_IT);
    expectWorking(button('Delete workspace'), false);
    // Each press counts anew.
    shell.replies(MEMBERS, membersRead(MIA, OLIVIA));
    await presses('Delete workspace');
    expect(await screen.findByText(/are deleted, for all 2 members\./)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_038_the_section_says_what_goes_and_nothing_is_asked_once_the_person_has_left_the_page', async () => {
  const shell = await settingsShown();
  shell.replies(MEMBERS, { kind: 'waits' });
  const line = "Deletes the workspace and everything in it, for every member. This can't be undone.";
  expect(within(section('Delete workspace')).getByText(line)).toBeDefined();
  await presses('Delete workspace');
  await leavesThePage();

  await act(async () => shell.answerWaiting(MEMBERS, membersRead(OLIVIA)));

  await expectNoToast();
});

test('workspaces_028_the_button_of_a_section_that_went_and_came_back_works_until_its_request_has_ended', async () => {
  for (const [ending, without] of [
    [LEAVING, 'owner'],
    [DELETION, 'admin'],
  ] as const) {
    const shell = await asked(ending);
    await confirms(shell, ending, { kind: 'waits' });
    await act(() => shell.frame(workspaceUpdated(ACME.id)));
    await act(async () => shell.answerWaiting(BY_ID, versionOf(2, without)));
    await waitFor(() => expect(screen.queryByRole('button', { name: ending.name })).toBeNull());

    await act(() => shell.frame(workspaceUpdated(ACME.id)));
    await act(async () => shell.answerWaiting(BY_ID, versionOf(3, ending.role)));

    expectWorking(await screen.findByRole('button', { name: ending.name }), true);
    await act(async () => shell.answerWaiting(ending.operation, INTERNAL_ERROR));
    expectWorking(button(ending.name), false);
    await closesTheToasts();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_039_the_next_workspace_opens_with_one_toast_that_says_what_was_done_and_the_focus_on_its_control', async () => {
  for (const ending of [LEAVING, DELETION]) {
    const shell = await asked(ending);
    await confirms(shell, ending, { kind: 'waits' });
    expectWorking(dialogs(ending.asks, ending.name), true);

    await answersEnded(shell, ending.operation);

    expect(shell.requestsOf(ending.operation)).toEqual([
      { operation: ending.operation, path: { workspace_id: ACME.id } },
    ]);
    expect(shell.requestsOf(LIST)).toEqual([LIST_READ, LIST_READ]);
    expectWorking(dialogs(ending.asks, ending.name), true);
    expect(screen.queryByText('first page of Side Project')).toBeNull();
    await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
    expect(await screen.findByText('first page of Side Project')).toBeDefined();
    expect(toastOf(ending.done)).toBeDefined();
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    await waitFor(() => expect(document.activeElement).toBe(control()));
    expect(kept(shell).at(-1)).toEqual({ choice: { workspace_id: SIDE_PROJECT.id } });
    await presses('Close');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_039_where_none_is_left_no_workspace_shows_and_says_nothing_of_the_one_that_was_left', async () => {
  const shell = await asked(LEAVING, workspacesRead());

  await confirms(shell, LEAVING, ENDED);

  expect(await screen.findByRole('heading', { name: "You're not in a workspace" })).toBeDefined();
  expect(toastOf('You left Acme')).toBeDefined();
  expect(screen.queryByText(/no longer have access/)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(control()));
});

test('workspaces_039_a_frame_that_has_the_area_find_it_gone_before_the_answer_says_nothing_of_it', async () => {
  for (const [next, shows] of [
    [workspacesRead(SIDE_PROJECT), 'first page of Side Project'],
    [workspacesRead(), "You're not in a workspace"],
  ] as const) {
    const shell = await goesMeanwhile(next);
    expect(await screen.findByText(shows)).toBeDefined();
    await expectNoToast();

    await answersEnded(shell, LEAVE);

    expect(toastOf('You left Acme')).toBeDefined();
    expect(screen.queryByText(/no longer have access/)).toBeNull();
    expect(shell.requestsOf(LIST)).toHaveLength(2);
    await presses('Close');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_039_the_answer_waits_for_the_read_that_a_frame_began', async () => {
  const shell = await goesMeanwhile();

  await answersEnded(shell, LEAVE);

  await settled();
  expect(screen.queryByRole('alertdialog', { name: 'You left Acme' })).toBeNull();
  expect(shell.requestsOf(LIST)).toHaveLength(2);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(toastOf('You left Acme')).toBeDefined();
  expect(screen.queryByText(WENT)).toBeNull();
});

test('workspaces_039_a_failed_read_after_it_has_the_window_wait_for_try_again_which_says_nothing_of_it', async () => {
  const shell = await asked(LEAVING, { kind: 'no_answer' }, workspacesRead(SIDE_PROJECT));

  await confirms(shell, LEAVING, ENDED);

  expect(await screen.findByText('failed')).toBeDefined();
  expect(toastOf('You left Acme')).toBeDefined();
  await presses('Close');
  await presses('Read again');
  expect(await screen.findByText('first page of Side Project')).toBeDefined();
  await expectNoToast();
});

test('workspaces_039_another_workspace_that_opened_meanwhile_stays_open', async () => {
  const shell = await asked(LEAVING);
  await confirms(shell, LEAVING, { kind: 'waits' });
  await opensAnother();

  await answersEnded(shell, LEAVE);

  expect(toastOf('You left Acme')).toBeDefined();
  expect(screen.getByText('first page of Side Project')).toBeDefined();
  expect(shell.requestsOf(LIST)).toHaveLength(1);
});

test('workspaces_039_a_workspace_that_the_switcher_opens_before_the_next_does_stays_and_the_toast_shows_then', async () => {
  const shell = await asked(LEAVING);
  await confirms(shell, LEAVING, ENDED);
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));
  await opensAnother();

  await act(async () => shell.answerWaiting(LIST, workspacesRead(NORTHWIND)));

  expect(toastOf(LEAVING.done)).toBeDefined();
  expect(screen.getByText('first page of Side Project')).toBeDefined();
});

test('workspaces_039_the_toast_goes_as_the_session_ends', async () => {
  for (const ending of [LEAVING, DELETION]) {
    const shell = await asked(ending, workspacesRead(SIDE_PROJECT));
    await confirms(shell, ending, ENDED);
    await expectToGoWithTheSession(shell, ending.done);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_039_the_toast_leaves_by_itself', async () => {
  for (const ending of [LEAVING, DELETION]) {
    const shell = await asked(ending);
    await confirms(shell, ending, { kind: 'waits' });
    personWithClock();
    await answersEnded(shell, ending.operation);
    await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
    expect(toastOf(ending.done)).toBeDefined();

    moveClock(5_000);

    expect(screen.queryByText(ending.done)).toBeNull();
    vi.useRealTimers();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_039_a_deletion_that_asks_for_a_proof_is_sent_again_once_it_passes', async () => {
  const shell = await asked(DELETION, workspacesRead(SIDE_PROJECT));
  shell.replies(PROVE, { kind: 'waits' });

  await confirms(shell, DELETION, PROOF, ENDED);
  await screen.findByRole('dialog', { name: "Confirm it's you" });
  expect(screen.queryByText('Acme deleted')).toBeNull();

  await proveWith();
  await act(async () => shell.answerWaiting(PROVE, PROVED));

  await waitFor(() => expect(toastOf('Acme deleted')).toBeDefined());
  expect(shell.requestsOf(DELETE)).toHaveLength(2);
  await waitFor(() => expect(document.activeElement).toBe(control()));
});

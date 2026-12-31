import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { expectWorking, waitLine } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { SECOND } from '../../tests/window/list';
import { ADAM, OLIVIA } from '../../tests/window/members';
import { toastOf } from '../../tests/window/page';
import {
  acmeAs,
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
  GONE,
  isGone,
  LEAVE,
  leavesThePage,
  opensAnother,
  PROOF,
  presses,
  readOf,
  section,
  settingsShown,
  versionOf,
} from '../../tests/window/settings';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { membershipCreated, streamClosed } from '../../tests/window/window_frame_reads';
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
import type { Role } from '../contract';
import { readWorkspaceAgain } from './open';

const WENT = 'You no longer have access to Acme';
const LEAVE_IT = 'Leave Acme?';
const DELETE_IT = 'Delete Acme?';

/** How a workspace ends by the person: the role that may do it, the button, what is asked, the request, and the toast. */
interface Ending {
  readonly role: Role;
  readonly name: string;
  readonly asks: string;
  readonly operation: typeof LEAVE | typeof DELETE;
  readonly done: string;
  readonly failed: string;
}

const LEAVING: Ending = {
  role: 'admin',
  name: 'Leave workspace',
  asks: LEAVE_IT,
  operation: LEAVE,
  done: 'You left Acme',
  failed: "Couldn't leave Acme",
};
const DELETION: Ending = {
  role: 'owner',
  name: 'Delete workspace',
  asks: DELETE_IT,
  operation: DELETE,
  done: 'Acme deleted',
  failed: "Couldn't delete Acme",
};

/**
 * Shows the page of who may end Acme as `ending` says, whose members' read gives Olivia and Adam, and whose reads
 * of the person's workspaces after the first give `lists`, in turn, or wait, and presses the button, until the
 * confirmation is open.
 */
async function asked({ role, name, asks }: Ending, ...lists: Reply[]): Promise<StandInShell> {
  const shell = await settingsShown({ role, reads: [versionOf(1, role), { kind: 'waits' }] });
  shell.replies(MEMBERS, membersRead(ADAM, OLIVIA));
  shell.replies(LIST, ...lists, { kind: 'waits' });
  await presses(name);
  await screen.findByRole('alertdialog', { name: asks });
  return shell;
}

/** Confirms `ending`, whose request `shell` answers with `replies`, in turn. */
async function confirms(
  shell: StandInShell,
  { operation, asks, name }: Ending,
  ...replies: Reply[]
): Promise<void> {
  shell.replies(operation, ...replies);
  await userEvent.click(dialogs(asks, name));
  await waitFor(() => expect(shell.requestsOf(operation)).toHaveLength(1));
}

/**
 * Asks to leave Acme, whose request waits, and has a frame have the area find meanwhile that Acme went, whose
 * reads of the person's workspaces after it give `lists`, in turn, or wait.
 */
async function goesMeanwhile(...lists: Reply[]): Promise<StandInShell> {
  const shell = await asked(LEAVING, ...lists);
  await confirms(shell, LEAVING, { kind: 'waits' });
  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toEqual([readOf(ACME.id), readOf(ACME.id)]));
  await act(async () => shell.answerWaiting(BY_ID, GONE));
  await settled();
  return shell;
}

/** Opens Side Project, and has a frame have the area find that it went too. */
async function anotherOpensAndGoes(shell: StandInShell): Promise<void> {
  await opensAnother();
  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await act(async () => shell.answerWaiting(BY_ID, GONE));
}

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
    expect(control().textContent).toContain('Acme');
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

test('workspaces_016_a_workspace_that_went_while_the_person_left_another_is_said_after_try_again', async () => {
  const shell = await asked(LEAVING, { kind: 'no_answer' }, workspacesRead(NORTHWIND));
  await confirms(shell, LEAVING, { kind: 'waits' });
  await anotherOpensAndGoes(shell);
  await screen.findByText('failed');

  await answersEnded(shell, LEAVE);
  await presses('Close');
  await presses('Read again');

  expect(await screen.findByText('You no longer have access to Side Project')).toBeDefined();
});

test('workspaces_018_what_waits_for_the_workspace_that_the_person_left_learns_that_it_went_once_the_next_shows', async () => {
  const shell = await asked(LEAVING);
  await confirms(shell, LEAVING, ENDED);
  let shown: boolean | null = null;
  const learns = readWorkspaceAgain(ACME.id).then(() => {
    shown = screen.queryByText('first page of Side Project') !== null;
  });

  shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT));
  await act(() => learns);

  expect(shown).toBe(true);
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

test('workspaces_039_the_toast_goes_as_the_session_ends', async () => {
  for (const ending of [LEAVING, DELETION]) {
    const shell = await asked(ending, workspacesRead(SIDE_PROJECT));
    await confirms(shell, ending, ENDED);
    await expectToGoWithTheSession(shell, ending.done);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_039_another_workspace_that_goes_before_the_answer_is_said_at_once', async () => {
  const shell = await asked(LEAVING, workspacesRead(NORTHWIND));
  await confirms(shell, LEAVING, { kind: 'waits' });

  await anotherOpensAndGoes(shell);

  expect(await screen.findByText('You no longer have access to Side Project')).toBeDefined();
});

test('workspaces_039_a_deletion_that_asks_for_a_proof_is_sent_again_once_it_passes', async () => {
  const shell = await asked(DELETION, workspacesRead(SIDE_PROJECT));
  shell.replies('POST /v1/users/me/sessions/current/reauthenticate', { kind: 'waits' });

  await confirms(shell, DELETION, PROOF, ENDED);

  expect(await screen.findByRole('dialog', { name: "Confirm it's you" })).toBeDefined();
  expect(screen.queryByText('Acme deleted')).toBeNull();
});

test('workspaces_040_a_failure_shows_in_the_confirmation_which_stays', async () => {
  for (const ending of [LEAVING, DELETION]) {
    const shell = await asked(ending);

    await confirms(shell, ending, INTERNAL_ERROR);

    const line = await within(dialog(ending.asks)).findByRole('alert');
    expect(line.textContent?.startsWith(`${ending.failed}. Try again, or quote reference`)).toBe(true);
    expectWorking(dialogs(ending.asks, ending.name), false);
    expect(control().textContent).toContain('Acme');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_040_too_many_tries_have_the_confirmation_wait', async () => {
  const shell = await asked(LEAVING);

  await confirms(shell, LEAVING, TOO_MANY);

  await waitFor(() =>
    expect(waitLine().textContent).toBe('Too many tries. You can try again in 12 minutes.'),
  );
});

test('workspaces_040_a_failure_that_comes_once_the_confirmation_has_gone_names_no_workspace', async () => {
  for (const [ending, says] of [
    [LEAVING, "Couldn't leave the workspace"],
    [DELETION, "Couldn't delete the workspace"],
  ] as const) {
    const shell = await asked(ending);
    await confirms(shell, ending, { kind: 'waits' });
    await leavesThePage();

    await act(async () => shell.answerWaiting(ending.operation, INTERNAL_ERROR));

    expect(toastOf(says)).toBeDefined();
    await presses('Close');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_040_a_workspace_that_someone_else_ended_meanwhile_is_said_once_the_request_has_ended', async () => {
  for (const [next, says] of [
    [workspacesRead(SIDE_PROJECT), WENT],
    [workspacesRead(), `${WENT}.`],
  ] as const) {
    const shell = await goesMeanwhile(next);
    expect(screen.queryByText(says)).toBeNull();

    await act(async () => shell.answerWaiting(LEAVE, { kind: 'answered', code: 'request.not_found' }));

    expect(await screen.findByText(says)).toBeDefined();
    expect(screen.queryByText('You left Acme')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_040_a_workspace_that_opened_since_stays_open_as_the_request_ends', async () => {
  const shell = await goesMeanwhile(workspacesRead(), workspacesRead(NORTHWIND));
  await screen.findByRole('heading', { name: "You're not in a workspace" });
  await act(() => shell.frame(membershipCreated(NORTHWIND.id)));
  await screen.findByText('first page of Northwind');

  await act(async () => shell.answerWaiting(LEAVE, { kind: 'answered', code: 'request.not_found' }));

  await expectNoToast();
  expect(screen.getByText('first page of Northwind')).toBeDefined();
});

test('workspaces_040_what_waits_to_be_said_of_a_workspace_goes_with_the_session', async () => {
  const shell = await goesMeanwhile(workspacesRead(SIDE_PROJECT));
  await screen.findByText('first page of Side Project');
  await act(async () => screen.getByText('Sign out').click());

  await act(async () => shell.answerWaiting(LEAVE, { kind: 'answered', code: 'request.not_found' }));

  await expectNoToast();
});

test('workspaces_040_a_workspace_that_the_person_left_and_joined_again_is_said_as_any_other_as_it_goes', async () => {
  const again = workspacesRead(acmeAs('admin'), SIDE_PROJECT);
  const shell = await asked(LEAVING, again, workspacesRead(SIDE_PROJECT));
  await confirms(shell, LEAVING, ENDED);
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));

  await act(async () => shell.answerWaiting(BY_ID, GONE));

  expect(await screen.findByText(WENT)).toBeDefined();
});

test('workspaces_040_a_workspace_that_goes_later_is_said_as_any_other', async () => {
  const shell = await asked(LEAVING, workspacesRead(NORTHWIND, SIDE_PROJECT), workspacesRead(SIDE_PROJECT));
  await confirms(shell, LEAVING, ENDED);
  await screen.findByText('first page of Northwind');
  await presses('Close');

  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(BY_ID)).toHaveLength(2));
  await act(async () => shell.answerWaiting(BY_ID, GONE));

  expect(await screen.findByText('You no longer have access to Northwind')).toBeDefined();
});

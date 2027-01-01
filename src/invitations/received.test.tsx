import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { expectDisabled, expectWorking } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACCEPT,
  ACCEPTED,
  answerButton,
  answering,
  bell,
  bellDrawnFor,
  DECLINE,
  EXPIRED,
  HOLDINGS,
  invitationFrame,
  joinedHere,
  joining,
  NO_SUCH,
  NOTHING,
  opensTheBell,
  pageOf,
  popover,
  popoverOf,
  presses,
  RECEIVED,
  TO_NORTHWIND,
  workspacesNow,
} from '../../tests/window/invitations';
import { FAILURES } from '../../tests/window/list';
import { toastOf } from '../../tests/window/page';
import { REFERENCE } from '../../tests/window/reference';
import { aSession } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { sends } from '../../tests/window/table';
import { expectToastOf } from '../../tests/window/toasts';
import { workspaceRead } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { NORTHWIND } from '../../tests/window/workspaces';

/** The name of the workspace that is open. */
const open = (): string | null => screen.getByRole('heading', { level: 1, hidden: true }).textContent;

test('invitations_028_accept_works_until_the_workspace_is_open_and_then_the_popover_closes', async () => {
  const shell = await popoverOf([HOLDINGS, TO_NORTHWIND]);
  shell.replies(ACCEPT, { kind: 'waits' });
  shell.replies(BY_ID, { kind: 'waits' });

  await presses('Accept');

  expect(shell.requestsOf(ACCEPT)).toEqual([{ operation: ACCEPT, path: { invitation_id: TO_NORTHWIND.id } }]);
  expectWorking(answerButton('Accept', 'Northwind'), true);
  expectDisabled(answerButton('Decline', 'Northwind'), true);
  expectWorking(answerButton('Accept', 'Acme Holdings'), false);
  // The frame of the person's own joining, which comes before the workspace is read, has no row go.
  const lists = shell.requestsOf(RECEIVED).length;
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));
  await sends(shell, joinedHere());
  expect(shell.requestsOf(RECEIVED)).toHaveLength(lists + 1);
  const reads = shell.requestsOf(RECEIVED).length;
  await act(async () => shell.answerWaiting(ACCEPT, ACCEPTED));
  // The count's.
  expect(shell.requestsOf(RECEIVED)).toHaveLength(reads + 1);
  expect(shell.requestsOf(BY_ID)).toEqual([{ operation: BY_ID, path: { workspace_id: NORTHWIND.id } }]);
  expectWorking(answerButton('Accept', 'Northwind'), true);
  expect([popover() !== null, open()]).toEqual([true, 'Acme']);
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(NORTHWIND)));

  await waitFor(() => expect(popover()).toBeNull());
  expect(open()).toBe('Northwind');
});

test('invitations_028_who_is_a_member_already_has_the_workspace_opened_too', async () => {
  const shell = await popoverOf([TO_NORTHWIND]);
  shell.replies(ACCEPT, { kind: 'refusal', status: 409, code: 'invitations.already_member' });
  shell.replies(BY_ID, workspaceRead(NORTHWIND));
  const reads = shell.requestsOf(RECEIVED).length;

  await presses('Accept');

  await waitFor(() => expect(open()).toBe('Northwind'));
  expect(screen.queryByRole('alertdialog')).toBeNull();
  // Counted again, since the person answered one (INVITATIONS-024).
  expect(shell.requestsOf(RECEIVED)).toHaveLength(reads + 1);
});

test('invitations_028_an_acceptance_that_is_under_way_goes_on_as_the_popover_closes_and_shows_where_it_opens_again', async () => {
  const shell = await answering('Accept');
  shell.replies(BY_ID, workspaceRead(NORTHWIND));
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(popover()).toBeNull());

  await opensTheBell();
  await screen.findByText(/invited you/);
  expectWorking(answerButton('Accept', 'Northwind'), true);
  await act(async () => shell.answerWaiting(ACCEPT, ACCEPTED));

  await waitFor(() => expect(open()).toBe('Northwind'));
  await waitFor(() => expect(popover()).toBeNull());
});

test('invitations_028_where_the_workspace_couldnt_be_read_a_toast_says_so_and_the_row_goes', async () => {
  const shell = await joining();
  vi.useFakeTimers();

  await act(async () => shell.answerWaiting(BY_ID, INTERNAL_ERROR));

  // The person did join it, so the toast doesn't say that nothing was changed.
  const toast = toastOf("Couldn't open the workspace");
  const line = `You've joined Northwind. Open it from the workspace switcher, or quote reference ${REFERENCE}.`;
  expect(within(toast).getByText(line)).toBeDefined();
  expect(within(toast).getByRole('button', { name: 'Copy reference' })).toBeDefined();
  expectWorking(answerButton('Accept', 'Northwind'), true);
  moveClock(400);
  expect([workspacesNow(), open()]).toEqual([['Acme Holdings'], 'Acme']);
  moveClock(60_000);
  expect(toastOf("Couldn't open the workspace")).toBeDefined();
});

test('invitations_029_one_that_no_longer_holds_says_so_in_its_row_until_the_popover_opens_again', async () => {
  for (const refusal of [NO_SUCH, EXPIRED]) {
    const shell = await popoverOf([TO_NORTHWIND, HOLDINGS]);
    reduceMotion();
    shell.replies(ACCEPT, refusal);
    const reads = shell.requestsOf(RECEIVED).length;

    await presses('Accept');

    const said = await screen.findByText('This invitation is no longer valid.');
    expect(said.getAttribute('role')).toBe('alert');
    const row = said.closest('li') as HTMLElement;
    expect([within(row).queryByRole('button'), within(row).getByText('Northwind')]).toEqual([
      null,
      expect.anything(),
    ]);
    await waitFor(() => expect(document.activeElement).toBe(answerButton('Accept', 'Acme Holdings')));
    // Counted again, since one fewer waits.
    expect(shell.requestsOf(RECEIVED)).toHaveLength(reads + 1);
    for (const event of ['invitation.withdrawn', 'invitation.turned_down'] as const) {
      await sends(shell, invitationFrame(event, TO_NORTHWIND));
      expect(workspacesNow()).toEqual(['Northwind', 'Acme Holdings']);
    }
    shell.replies(RECEIVED, pageOf(null, HOLDINGS));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(popover()).toBeNull());
    await opensTheBell();
    await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings']));
    expect(screen.queryByText('This invitation is no longer valid.')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('invitations_029_one_that_is_withdrawn_while_it_is_accepted_stays_until_its_row_says_so', async () => {
  for (const event of ['invitation.withdrawn', 'invitation.turned_down'] as const) {
    const shell = await answering('Accept');
    reduceMotion();

    await sends(shell, invitationFrame(event, TO_NORTHWIND));
    expectWorking(answerButton('Accept', 'Northwind'), true);
    await act(async () => shell.answerWaiting(ACCEPT, NO_SUCH));

    expect(screen.getByText('This invitation is no longer valid.')).toBeDefined();
    // In its row, and by no toast.
    expect(screen.queryByRole('alertdialog')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('invitations_029_one_that_was_sent_again_holds_again_and_no_other', async () => {
  const shell = await popoverOf([TO_NORTHWIND, HOLDINGS]);
  shell.replies(ACCEPT, EXPIRED);
  await presses('Accept');
  await userEvent.click(answerButton('Accept', 'Acme Holdings'));
  await waitFor(() => expect(screen.getAllByText('This invitation is no longer valid.')).toHaveLength(2));
  shell.replies(RECEIVED, { kind: 'waits' });

  // Whatever the case of the letters of its ID.
  const inCapitals = { ...TO_NORTHWIND, id: TO_NORTHWIND.id.toUpperCase() };
  await sends(shell, invitationFrame('invitation.received', inCapitals));

  await waitFor(() => expect(answerButton('Accept', 'Northwind')).toBeDefined());
  expect(screen.getByText('This invitation is no longer valid.').closest('li')?.textContent).toContain(
    'Acme Holdings',
  );
});

test('invitations_029_where_the_popover_has_closed_a_toast_says_that_it_no_longer_holds', async () => {
  const shell = await answering('Accept');
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(popover()).toBeNull());

  await act(async () => shell.answerWaiting(ACCEPT, EXPIRED));

  const toast = toastOf("Couldn't accept the invitation");
  expect(within(toast).getByText('This invitation is no longer valid.')).toBeDefined();
});

test('invitations_027_the_ids_of_the_persons_invitations_and_sessions_are_the_same_whatever_the_case', async () => {
  const shell = await popoverOf([TO_NORTHWIND, HOLDINGS]);
  reduceMotion();
  const inCapitals = (of: typeof HOLDINGS) => ({ ...of, id: of.id.toUpperCase() });
  const lists = shell.requestsOf(RECEIVED).length;
  const own = joinedHere();
  await sends(shell, {
    ...own,
    data: { ...own.data, session_id: aSession.id.toUpperCase() },
  } as typeof own);
  // The count's alone.
  expect(shell.requestsOf(RECEIVED)).toHaveLength(lists + 1);

  await sends(shell, invitationFrame('invitation.withdrawn', inCapitals(HOLDINGS)));
  expect(workspacesNow()).toEqual(['Northwind']);
  shell.replies(ACCEPT, EXPIRED);
  await presses('Accept');
  await screen.findByText('This invitation is no longer valid.');
  await sends(shell, invitationFrame('invitation.received', inCapitals(TO_NORTHWIND)));

  expect(screen.queryByText('This invitation is no longer valid.')).toBeNull();
  // It was there before, so its row doesn't come anew.
  expect(answerButton('Accept', 'Northwind').closest('li')?.className).not.toContain('motion-row-in');
  const again = { ...HOLDINGS, id: '7c6d5e4f-8091-4a2b-9c3d-4e5f60718293' };
  shell.replies(RECEIVED, pageOf(null, again, TO_NORTHWIND));
  await sends(shell, invitationFrame('invitation.received', inCapitals(again)));
  expect(answerButton('Accept', 'Acme Holdings').closest('li')?.className).toContain('motion-row-in');
});

test('invitations_027_a_frame_names_an_invitation_whose_id_was_read_in_capitals', async () => {
  const shell = await popoverOf([{ ...TO_NORTHWIND, id: TO_NORTHWIND.id.toUpperCase() }, HOLDINGS]);
  reduceMotion();

  await sends(shell, invitationFrame('invitation.withdrawn', TO_NORTHWIND));

  expect(workspacesNow()).toEqual(['Acme Holdings']);
});

test('invitations_027_the_frame_of_the_persons_own_joining_names_the_session_whose_id_was_read_in_capitals', async () => {
  const session = { ...aSession, id: aSession.id.toUpperCase() };
  const shell = await bellDrawnFor({ kind: 'signed_in', session }, pageOf(null, TO_NORTHWIND));
  await opensTheBell();
  await screen.findByText(/invited you/);
  const reads = shell.requestsOf(RECEIVED).length;

  await sends(shell, joinedHere());

  // The count's alone.
  expect(shell.requestsOf(RECEIVED)).toHaveLength(reads + 1);
});

test('invitations_030_decline_asks_nothing_more_and_its_row_goes_with_focus_on_the_next_one', async () => {
  const shell = await popoverOf([TO_NORTHWIND, HOLDINGS]);
  shell.replies(DECLINE, { kind: 'waits' });
  const reads = shell.requestsOf(RECEIVED).length;

  await presses('Decline');

  expect(shell.requestsOf(DECLINE)).toEqual([
    { operation: DECLINE, path: { invitation_id: TO_NORTHWIND.id } },
  ]);
  expectWorking(answerButton('Decline', 'Northwind'), true);
  expectDisabled(answerButton('Accept', 'Northwind'), true);
  expectWorking(answerButton('Decline', 'Acme Holdings'), false);
  vi.useFakeTimers();
  await act(async () => shell.answerWaiting(DECLINE, NOTHING));
  expectWorking(answerButton('Decline', 'Northwind'), true);
  expect(shell.requestsOf(RECEIVED)).toHaveLength(reads + 1);
  moveClock(400);

  expect(workspacesNow()).toEqual(['Acme Holdings']);
  expect(document.activeElement).toBe(answerButton('Accept', 'Acme Holdings'));
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('invitations_030_one_that_was_gone_already_is_declined_as_the_person_asked_and_the_popover_takes_the_last_ones_focus', async () => {
  const shell = await answering('Decline');
  reduceMotion();
  vi.useFakeTimers();

  await act(async () => shell.answerWaiting(DECLINE, NO_SUCH));

  expect(screen.getByText('Nothing is waiting for you.')).toBeDefined();
  expect(screen.queryByRole('alertdialog')).toBeNull();
  // In the turn in which the row goes, and not in a later frame, in which React Aria would look for what holds it.
  expect(document.activeElement).toBe(popover());
  // One that comes takes no focus from there.
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));
  await sends(shell, invitationFrame('invitation.received', HOLDINGS));
  expect([workspacesNow(), document.activeElement]).toEqual([['Acme Holdings'], popover()]);
  vi.useRealTimers();
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(bell()));
});

test('invitations_031_a_failure_of_each_kind_says_what_was_tried_and_the_row_takes_an_answer_again', async () => {
  for (const [operation, name, title] of [
    [ACCEPT, 'Accept', "Couldn't accept the invitation"],
    [DECLINE, 'Decline', "Couldn't decline the invitation"],
  ] as const) {
    for (const failure of FAILURES) {
      const shell = await popoverOf([TO_NORTHWIND]);
      shell.replies(operation, failure);

      await presses(name);
      await settled();

      expectWorking(answerButton(name, 'Northwind'), false);
      expect([open(), workspacesNow()]).toEqual(['Acme', ['Northwind']]);
      await expectToastOf(failure, title);
      undrawAndRemoveStandInShell();
    }
  }
});

test('invitations_031_after_too_many_requests_the_toast_says_when_to_try_again', async () => {
  const shell = await popoverOf([TO_NORTHWIND]);
  shell.replies(ACCEPT, TOO_MANY);

  await presses('Accept');

  const toast = await waitFor(() => toastOf("Couldn't accept the invitation"));
  expect(toast.textContent).toMatch(/You can try again in /);
});

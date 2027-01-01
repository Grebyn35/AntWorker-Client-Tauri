import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { expectWorking } from '../../tests/window/controls';
import {
  ACCEPT,
  ACCEPTED,
  answerButton,
  answering,
  DECLINE,
  EXPIRED,
  HOLDINGS,
  invitationFrame,
  joinedFrame,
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
import { toastOf } from '../../tests/window/page';
import { expectNoToast, expectToGoWithTheSession } from '../../tests/window/settings';
import type { StandInShell } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { sends } from '../../tests/window/table';
import { BY_ID } from '../../tests/window/workspace_again';

/** What a row says of an invitation that is void. */
const VOID = 'This invitation is no longer valid.';

/** Draws the popover of the invitation to Northwind alone, whose acceptance says that it ran out, once its row says so. */
async function expired(): Promise<StandInShell> {
  const shell = await popoverOf([TO_NORTHWIND]);
  shell.replies(ACCEPT, EXPIRED);
  await presses('Accept');
  await screen.findByText(VOID);
  return shell;
}

/** Closes the popover. */
async function closes(): Promise<void> {
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(popover()).toBeNull());
}

/** Opens the popover again, whose list still holds the invitation to Northwind. */
async function opensAgain(): Promise<void> {
  await opensTheBell();
  await screen.findByText(/invited you as an admin/);
}

test('invitations_028_where_the_read_of_the_workspace_was_answered_elsewhere_no_toast_says_so', async () => {
  const shell = await popoverOf([TO_NORTHWIND]);
  reduceMotion();
  shell.replies(ACCEPT, ACCEPTED);
  shell.replies(BY_ID, { kind: 'answered', code: 'request.second_factor_setup_required' });

  await presses('Accept');

  await waitFor(() => expect(workspacesNow()).toEqual([]));
  await expectNoToast();
});

test('invitations_028_the_toast_of_a_workspace_that_couldnt_be_read_goes_with_the_session', async () => {
  const shell = await popoverOf([TO_NORTHWIND]);
  shell.replies(ACCEPT, ACCEPTED);
  shell.replies(BY_ID, INTERNAL_ERROR);
  await presses('Accept');

  await expectToGoWithTheSession(shell, "Couldn't open the workspace");
});

test('invitations_028_where_the_popover_was_opened_again_the_row_goes_as_the_workspace_couldnt_be_read', async () => {
  const shell = await answering('Accept');
  reduceMotion();
  shell.replies(BY_ID, INTERNAL_ERROR);
  await closes();
  await opensAgain();

  await act(async () => shell.answerWaiting(ACCEPT, ACCEPTED));

  expect(toastOf("Couldn't open the workspace")).toBeDefined();
  expect(workspacesNow()).toEqual([]);
});

test('invitations_029_where_the_popover_was_opened_again_the_row_says_that_it_no_longer_holds', async () => {
  const shell = await answering('Accept');
  await closes();
  await opensAgain();

  await act(async () => shell.answerWaiting(ACCEPT, EXPIRED));

  expect(screen.getByText(VOID)).toBeDefined();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('invitations_029_where_the_row_has_gone_a_toast_says_that_it_no_longer_holds', async () => {
  const shell = await answering('Accept', HOLDINGS);
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));
  await sends(shell, joinedFrame());
  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings']));

  await act(async () => shell.answerWaiting(ACCEPT, EXPIRED));

  expect(within(toastOf("Couldn't accept the invitation")).getByText(VOID)).toBeDefined();
});

test('invitations_029_as_the_list_is_read_again_what_it_holds_then_takes_an_answer_again', async () => {
  const shell = await expired();
  // It was sent again by a frame that the replay lost.
  shell.replies(RECEIVED, pageOf(null, { ...TO_NORTHWIND, expires_at: HOLDINGS.expires_at }));

  await sends(shell, opened(true));

  await waitFor(() => expectWorking(answerButton('Accept', 'Northwind'), false));
  expect(screen.queryByText(VOID)).toBeNull();
});

test('invitations_029_where_the_one_row_has_no_button_left_the_popover_keeps_the_focus_as_another_comes', async () => {
  const shell = await expired();
  await waitFor(() => expect(document.activeElement).toBe(popover()));
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));

  await sends(shell, invitationFrame('invitation.received', HOLDINGS));

  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings']));
  expect(document.activeElement).toBe(popover());
});

test('invitations_029_one_that_was_sent_again_while_the_popover_was_closed_stays_where_its_acceptance_fails', async () => {
  const shell = await answering('Accept');
  reduceMotion();
  await sends(shell, invitationFrame('invitation.withdrawn', TO_NORTHWIND));
  await closes();
  await sends(shell, invitationFrame('invitation.received', TO_NORTHWIND));
  await opensAgain();

  await act(async () => shell.answerWaiting(ACCEPT, INTERNAL_ERROR));

  expectWorking(answerButton('Accept', 'Northwind'), false);
});

test('invitations_029_one_that_went_and_was_sent_again_while_it_is_accepted_stays_where_that_fails', async () => {
  const shell = await answering('Accept');
  reduceMotion();
  await sends(shell, invitationFrame('invitation.withdrawn', TO_NORTHWIND));
  // The list that is read for the second frame has yet to come.
  shell.replies(RECEIVED, { kind: 'waits' });
  await sends(shell, invitationFrame('invitation.received', TO_NORTHWIND));

  await act(async () => shell.answerWaiting(ACCEPT, INTERNAL_ERROR));

  expectWorking(answerButton('Accept', 'Northwind'), false);
});

test('invitations_029_one_that_went_while_it_is_accepted_stays_where_a_later_list_holds_it', async () => {
  const shell = await answering('Accept');
  reduceMotion();
  await sends(shell, invitationFrame('invitation.withdrawn', TO_NORTHWIND));
  // It was sent again by a frame that the replay lost.
  await sends(shell, opened(true));

  await act(async () => shell.answerWaiting(ACCEPT, INTERNAL_ERROR));

  expectWorking(answerButton('Accept', 'Northwind'), false);
});

test('invitations_030_where_the_popover_was_opened_again_the_row_of_a_declined_one_goes_with_no_frame', async () => {
  const shell = await answering('Decline');
  reduceMotion();
  await closes();
  await opensAgain();

  await act(async () => shell.answerWaiting(DECLINE, NOTHING));

  expect(workspacesNow()).toEqual([]);
});

test('invitations_030_a_row_that_is_going_takes_no_answer', async () => {
  const shell = await popoverOf([TO_NORTHWIND, HOLDINGS]);
  vi.useFakeTimers();
  await sends(shell, invitationFrame('invitation.withdrawn', TO_NORTHWIND));
  expect(workspacesNow()).toEqual(['Northwind', 'Acme Holdings']);

  for (const name of ['Accept', 'Decline'] as const) {
    act(() => answerButton(name, 'Northwind').click());
  }

  expect([shell.requestsOf(ACCEPT), shell.requestsOf(DECLINE)]).toEqual([[], []]);
});

test('invitations_030_the_focus_of_a_row_that_goes_finds_the_button_that_works_of_a_row_that_is_being_declined', async () => {
  const shell = await answering('Decline', HOLDINGS);
  reduceMotion();
  shell.replies(DECLINE, NOTHING);
  act(() => answerButton('Decline', 'Acme Holdings').focus());

  await userEvent.keyboard('{Enter}');

  await waitFor(() => expect(workspacesNow()).toEqual(['Northwind']));
  await waitFor(() => expect(document.activeElement).toBe(answerButton('Decline', 'Northwind')));
  await closes();
  await opensAgain();
  await waitFor(() => expect(document.activeElement).toBe(answerButton('Decline', 'Northwind')));
});

test('invitations_031_one_that_was_withdrawn_while_an_acceptance_that_fails_was_under_way_goes', async () => {
  const shell = await answering('Accept', HOLDINGS);
  reduceMotion();
  await userEvent.click(answerButton('Accept', 'Acme Holdings'));
  await sends(shell, invitationFrame('invitation.withdrawn', TO_NORTHWIND));

  await act(async () => {
    shell.answerWaiting(ACCEPT, INTERNAL_ERROR);
    shell.answerWaiting(ACCEPT, INTERNAL_ERROR);
  });

  expect(workspacesNow()).toEqual(['Acme Holdings']);
  // The other, which no frame named, takes an answer again.
  expectWorking(answerButton('Accept', 'Acme Holdings'), false);
});

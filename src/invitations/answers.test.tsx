import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { closedFading, expectWorking } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACCEPT,
  ACCEPTED,
  answerButton,
  answering,
  bellDrawn,
  DECLINE,
  EXPIRED,
  HOLDINGS,
  invitationFrame,
  joinedFrame,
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
import { changeTheSearch, SECOND } from '../../tests/window/list';
import { toastOf } from '../../tests/window/page';
import { expectNoToast, expectToGoWithTheSession } from '../../tests/window/settings';
import type { StandInShell } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { sends } from '../../tests/window/table';
import { workspaceRead } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { NORTHWIND } from '../../tests/window/workspaces';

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

test('invitations_028_where_that_read_got_no_answer_the_toast_says_all_the_same_that_the_person_joined', async () => {
  const shell = await popoverOf([TO_NORTHWIND]);
  shell.replies(ACCEPT, ACCEPTED);
  shell.replies(BY_ID, { kind: 'no_answer' });

  await presses('Accept');

  const toast = await waitFor(() => toastOf("Couldn't open the workspace"));
  const line = "You've joined Northwind. Open it from the workspace switcher.";
  expect(within(toast).getByText(line)).toBeDefined();
  expect(screen.queryByText('No connection')).toBeNull();
});

test('invitations_028_the_toast_of_a_workspace_that_couldnt_be_read_goes_with_the_session', async () => {
  const shell = await popoverOf([TO_NORTHWIND]);
  shell.replies(ACCEPT, ACCEPTED);
  shell.replies(BY_ID, INTERNAL_ERROR);
  await presses('Accept');

  await expectToGoWithTheSession(shell, "Couldn't open the workspace");
});

test('invitations_028_the_row_works_in_its_place_until_the_workspace_is_open_also_where_the_list_lacks_it', async () => {
  const shell = await joining();
  // The API lists an invitation no more once it was accepted.
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));

  await sends(shell, joinedFrame());

  expect(workspacesNow()).toEqual(['Acme Holdings', 'Northwind']);
  const accept = answerButton('Accept', 'Northwind');
  expectWorking(accept, true);
  expect(document.activeElement).toBe(accept);
  await closes();
  shell.replies(RECEIVED, pageOf(null));
  await opensTheBell();
  await waitFor(() => expect(workspacesNow()).toEqual(['Northwind']));
  expectWorking(answerButton('Accept', 'Northwind'), true);
  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(NORTHWIND)));
  await waitFor(() => expect(popover()).toBeNull());
});

test('invitations_028_as_one_acceptance_ends_the_row_of_another_that_is_under_way_stays', async () => {
  const shell = await popoverOf([HOLDINGS, TO_NORTHWIND]);
  shell.replies(ACCEPT, { kind: 'waits' });
  await userEvent.click(answerButton('Accept', 'Acme Holdings'));
  await userEvent.click(answerButton('Accept', 'Northwind'));
  await closes();
  shell.replies(RECEIVED, pageOf(null));
  await opensTheBell();
  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings', 'Northwind']));

  await act(async () => shell.answerWaiting(ACCEPT, INTERNAL_ERROR));

  await waitFor(() => expect(workspacesNow()).toEqual(['Northwind']));
  expectWorking(answerButton('Accept', 'Northwind'), true);
});

test('invitations_028_a_search_doesnt_show_the_row_of_one_that_is_being_accepted_and_that_it_didnt_find', async () => {
  const shell = await bellDrawn(pageOf(SECOND, TO_NORTHWIND));
  await opensTheBell();
  const field = await screen.findByRole('searchbox');
  shell.replies(ACCEPT, { kind: 'waits' });
  await presses('Accept');
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));

  await changeTheSearch((person) => person.type(field, 'acme'));

  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings']));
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

test('invitations_029_where_the_list_lacks_it_by_then_a_toast_says_that_it_no_longer_holds', async () => {
  const shell = await answering('Accept', HOLDINGS);
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));
  await sends(shell, joinedFrame());
  expect(workspacesNow()).toEqual(['Northwind', 'Acme Holdings']);

  await act(async () => shell.answerWaiting(ACCEPT, EXPIRED));

  expect(workspacesNow()).toEqual(['Acme Holdings']);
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

test('invitations_029_a_list_that_was_asked_for_before_it_went_doesnt_bring_one_that_is_void_back', async () => {
  for (const event of ['before the answer', 'after it'] as const) {
    const shell = await answering('Accept', HOLDINGS);
    shell.replies(RECEIVED, { kind: 'waits' });
    await sends(shell, joinedFrame());
    const went = () => sends(shell, invitationFrame('invitation.withdrawn', TO_NORTHWIND));
    if (event === 'before the answer') {
      await went();
    }
    await act(async () => shell.answerWaiting(ACCEPT, NO_SUCH));
    if (event === 'after it') {
      await went();
    }
    expect(screen.getByText(VOID)).toBeDefined();

    // The count's, and the list's, each of which the API read before the invitation went.
    await act(async () => {
      shell.answerWaiting(RECEIVED, pageOf(null, TO_NORTHWIND, HOLDINGS));
      shell.answerWaiting(RECEIVED, pageOf(null, TO_NORTHWIND, HOLDINGS));
    });

    expect(workspacesNow(), event).toEqual(['Acme Holdings']);
    undrawAndRemoveStandInShell();
  }
});

test('invitations_029_while_the_popover_fades_out_a_toast_says_that_it_no_longer_holds', async () => {
  const shell = await answering('Accept');
  const faded = await closedFading(() => userEvent.keyboard('{Escape}'));

  await act(async () => shell.answerWaiting(ACCEPT, EXPIRED));

  expect(within(toastOf("Couldn't accept the invitation")).getByText(VOID)).toBeDefined();
  await faded();
});

test('invitations_025_the_popover_is_read_anew_where_it_opens_again_while_it_fades_out', async () => {
  const shell = await expired();
  const faded = await closedFading(() => userEvent.keyboard('{Escape}'));
  shell.replies(RECEIVED, pageOf(null, HOLDINGS));

  await opensTheBell();

  await waitFor(() => expect(workspacesNow()).toEqual(['Acme Holdings']));
  expect(screen.queryByText(VOID)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(answerButton('Accept', 'Acme Holdings')));
  await faded();
});

test('invitations_030_the_focus_of_a_row_that_load_more_brought_goes_on_as_the_row_goes', async () => {
  const shell = await bellDrawn(pageOf(SECOND, HOLDINGS));
  reduceMotion();
  await opensTheBell();
  const more = await screen.findByRole('button', { name: 'Load more' });
  shell.replies(RECEIVED, pageOf(null, TO_NORTHWIND));
  await userEvent.click(more);
  await waitFor(() => expect(document.activeElement?.textContent).toContain('Northwind'));

  await sends(shell, invitationFrame('invitation.withdrawn', TO_NORTHWIND));

  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('searchbox')));
});

test('invitations_030_the_row_of_a_declined_one_doesnt_come_back_with_a_list_that_was_asked_for_before', async () => {
  const shell = await answering('Decline', HOLDINGS);
  await closes();
  shell.replies(RECEIVED, { kind: 'waits' });
  await opensTheBell();
  await act(async () => shell.answerWaiting(DECLINE, NOTHING));

  await act(async () => {
    shell.answerWaiting(RECEIVED, pageOf(null, TO_NORTHWIND, HOLDINGS));
    shell.answerWaiting(RECEIVED, pageOf(null, TO_NORTHWIND, HOLDINGS));
  });

  expect(workspacesNow()).toEqual(['Acme Holdings']);
});

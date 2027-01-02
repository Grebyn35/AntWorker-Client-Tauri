import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { expectDisabled, expectWorking } from '../../tests/window/controls';
import {
  acmeAs,
  acmeWithout,
  actionsButtonOf,
  askedOf,
  CANCEL,
  emailsNow,
  field,
  INVITATION,
  INVITATIONS,
  INVITEE,
  invitationFrame,
  invitationRead,
  invitationsOf,
  NO_SUCH,
  NOTHING,
  pageOf,
  roleButtonOf,
  rowOf,
  rowsShown,
  searchFor,
  tab,
  tabDrawn,
  ZOE,
} from '../../tests/window/invitations';
import { toastOf } from '../../tests/window/page';
import { choosesIn, menuOf } from '../../tests/window/row_menus';
import type { StandInShell } from '../../tests/window/shell';
import { reduceMotion } from '../../tests/window/system';
import { sends } from '../../tests/window/table';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';

test('invitations_018_cancel_asks_first_by_a_confirmation_whose_keep_invitation_has_focus_and_cancels_nothing', async () => {
  const shell = await invitationsOf([ZOE]);

  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');

  const asked = await screen.findByRole('alertdialog', { name: 'Cancel the invitation to zoe@example.com?' });
  expect(within(asked).getByText('It stops working at once. You can invite them again later.')).toBeDefined();
  const keep = within(asked).getByRole('button', { name: 'Keep invitation' });
  await waitFor(() => expect(document.activeElement).toBe(keep));
  expect(within(asked).getByRole('button', { name: 'Cancel invitation' }).className).toContain('bg-red');
  await userEvent.click(keep);

  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(actionsButtonOf(ZOE)));
  expect(shell.requestsOf(CANCEL)).toEqual([]);
});

/** Has a person cancel Zoe's invitation of two, which the API answers with `answer`, and fails unless its row goes, a toast says so, and the search field has focus then. */
async function expectCancelledBy(answer: typeof NOTHING | typeof NO_SUCH): Promise<void> {
  const shell = await invitationsOf([ZOE, INVITEE], pageOf(null, INVITEE));
  shell.replies(CANCEL, { kind: 'waits' });
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel invitation' }));
  vi.useFakeTimers();

  await act(async () => shell.answerWaiting(CANCEL, answer));

  expect(toastOf('Invitation cancelled')).toBeDefined();
  expect(rowOf(ZOE).className).toContain('motion-row-out');
  expect([roleButtonOf(ZOE), actionsButtonOf(ZOE)]).toEqual([null, null]);
  // And no other row's go.
  expect([roleButtonOf(INVITEE), actionsButtonOf(INVITEE)]).not.toContain(null);
  moveClock(1_000);
  expect(emailsNow()).toEqual(['invitee@example.com']);
  expect(document.activeElement).toBe(field());
  expect(shell.requestsOf(CANCEL)).toEqual([askedOf(CANCEL, ZOE)]);
  // The third is the count's.
  expect(shell.requestsOf(INVITATIONS)).toHaveLength(3);
}

test('invitations_018_the_confirmation_asks_about_the_one_that_was_chosen_last_and_cancels_that', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  shell.replies(CANCEL, NOTHING);
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');
  await userEvent.click(await screen.findByRole('button', { name: 'Keep invitation' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

  await choosesIn(actionsButtonOf(INVITEE), 'Cancel invitation');

  await screen.findByRole('alertdialog', { name: 'Cancel the invitation to invitee@example.com?' });
  await userEvent.click(screen.getByRole('button', { name: 'Cancel invitation' }));
  await waitFor(() => expect(shell.requestsOf(CANCEL)).toEqual([askedOf(CANCEL, INVITEE)]));
});

test('invitations_018_once_it_is_cancelled_its_row_goes_a_toast_says_so_and_the_search_field_has_focus', async () => {
  await expectCancelledBy(NOTHING);
});

test('invitations_018_one_that_was_gone_already_is_cancelled_as_the_person_asked', async () => {
  await expectCancelledBy(NO_SUCH);
});

/** Has the person be allowed to cancel no invitation, with which the confirmation that is open goes, and then again. */
async function permissionGoesAndComesBack(shell: StandInShell): Promise<void> {
  shell.replies(BY_ID, workspaceRead(acmeWithout('invitations.cancel')), workspaceRead(acmeAs('owner')));
  await sends(shell, workspaceUpdated(ACME.id));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  await sends(shell, workspaceUpdated(ACME.id));
}

test('invitations_018_the_confirmation_goes_where_the_person_may_cancel_it_no_more_and_doesnt_come_back', async () => {
  const shell = await invitationsOf([ZOE]);
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');
  await screen.findByRole('alertdialog');

  await permissionGoesAndComesBack(shell);

  expect(await menuOf(actionsButtonOf(ZOE))).toEqual(['Send again', '—', 'Cancel invitation']);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('invitations_018_the_confirmation_goes_where_the_role_of_the_invitation_is_below_the_persons_no_more', async () => {
  const shell = await invitationsOf([INVITEE]);
  await choosesIn(actionsButtonOf(INVITEE), 'Cancel invitation');
  await screen.findByRole('alertdialog');
  shell.replies(BY_ID, workspaceRead(acmeAs('admin')));

  await sends(shell, workspaceUpdated(ACME.id));

  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
});

/** Has a person cancel Zoe's invitation, whose request waits, and the confirmation go with the permission, which then comes back. */
async function cancelsUnasked(shell: StandInShell): Promise<void> {
  shell.replies(CANCEL, { kind: 'waits' });
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel invitation' }));
  await permissionGoesAndComesBack(shell);
}

test('invitations_016_a_cancellation_whose_confirmation_went_is_under_way_in_the_row_and_isnt_asked_again', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);

  await cancelsUnasked(shell);

  expectWorking(actionsButtonOf(ZOE) as HTMLElement, true);
  expectDisabled(roleButtonOf(ZOE) as HTMLElement, true);
  await userEvent.click(actionsButtonOf(ZOE) as HTMLElement);
  expect(screen.queryByRole('menu')).toBeNull();
  expectWorking(actionsButtonOf(INVITEE) as HTMLElement, false);
  await act(async () => shell.answerWaiting(CANCEL, INTERNAL_ERROR));
  expect(toastOf("Couldn't cancel the invitation")).toBeDefined();
  expectWorking(actionsButtonOf(ZOE) as HTMLElement, false);
  expectDisabled(roleButtonOf(ZOE) as HTMLElement, false);
});

test('invitations_016_a_cancellation_is_under_way_in_the_row_also_once_the_other_tab_was_chosen_meanwhile', async () => {
  const shell = await invitationsOf([ZOE]);
  await cancelsUnasked(shell);
  await userEvent.click(screen.getByRole('tab', { name: 'Members' }));
  expect(actionsButtonOf(ZOE)).toBeNull();

  await userEvent.click(tab());

  await rowsShown(1);
  expectWorking(actionsButtonOf(ZOE) as HTMLElement, true);
  await act(async () => shell.answerWaiting(CANCEL, INTERNAL_ERROR));
  expectWorking(actionsButtonOf(ZOE) as HTMLElement, false);
});

/** Has a person search for another, be asked whether to cancel Zoe's invitation, and the search then leave its row out. */
async function asksAndLeavesOut(shell: StandInShell): Promise<void> {
  shell.replies(INVITATIONS, { kind: 'waits' });
  await searchFor('sam');
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');
  await screen.findByRole('alertdialog');
  await act(async () => shell.answerNewestWaiting(INVITATIONS, pageOf(null)));
  expect(screen.queryByText('zoe@example.com')).toBeNull();
}

test('invitations_018_the_confirmation_follows_an_invitation_that_a_search_left_out_before_it_changed', async () => {
  const shell = await tabDrawn({ role: 'admin' }, pageOf(null, ZOE));
  await rowsShown(1);
  shell.replies(INVITATION, invitationRead(ZOE));
  await asksAndLeavesOut(shell);
  shell.replies(INVITATION, invitationRead(ZOE, { role: 'admin' }));

  await sends(shell, invitationFrame('invitation.updated', ZOE));

  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
});

test('invitations_018_the_confirmation_goes_also_where_the_invitation_changed_while_a_search_was_read_before_it_opened', async () => {
  const shell = await tabDrawn({ role: 'admin' }, pageOf(null, ZOE));
  await rowsShown(1);
  shell.replies(INVITATIONS, { kind: 'waits' });
  await searchFor('sam');
  await sends(shell, invitationFrame('invitation.updated', ZOE));
  shell.replies(INVITATION, invitationRead(ZOE, { role: 'admin' }));

  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');

  await waitFor(() => expect(shell.requestsOf(INVITATION)).toHaveLength(1));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
});

test('shell_162_an_invitation_that_the_person_kept_isnt_read_where_a_search_leaves_its_row_out', async () => {
  const shell = await tabDrawn({}, pageOf(null, ZOE));
  await rowsShown(1);
  shell.replies(INVITATION, invitationRead(ZOE));
  await asksAndLeavesOut(shell);
  await userEvent.click(screen.getByRole('button', { name: 'Keep invitation' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(shell.requestsOf(INVITATION)).toHaveLength(1);

  await sends(shell, invitationFrame('invitation.updated', ZOE));

  expect(shell.requestsOf(INVITATION)).toHaveLength(1);
});

test('invitations_018_the_confirmation_goes_also_where_a_search_leaves_out_one_that_comes_to_offer_such_a_role', async () => {
  const shell = await tabDrawn({ role: 'admin' }, pageOf(null, ZOE));
  await rowsShown(1);
  shell.replies(INVITATION, { kind: 'waits' });
  await sends(shell, invitationFrame('invitation.updated', ZOE));
  await asksAndLeavesOut(shell);
  // The read under way was sent before the person was asked, so its answer is dropped, and another sent.
  shell.replies(INVITATION, invitationRead(ZOE, { role: 'admin' }));
  expect(screen.getByRole('alertdialog')).toBeDefined();

  await act(async () => shell.answerWaiting(INVITATION, invitationRead(ZOE, { role: 'admin' })));

  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
});

test('invitations_018_a_cancellation_that_fails_says_so_in_the_confirmation_and_the_invitation_stays', async () => {
  const shell = await invitationsOf([ZOE]);
  // So that a row that went would be gone at once.
  reduceMotion();
  shell.replies(CANCEL, INTERNAL_ERROR);
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');

  await userEvent.click(await screen.findByRole('button', { name: 'Cancel invitation' }));

  const asked = screen.getByRole('alertdialog', { name: 'Cancel the invitation to zoe@example.com?' });
  expect((await within(asked).findByRole('alert')).textContent).toContain("Couldn't cancel the invitation");
  await userEvent.click(within(asked).getByRole('button', { name: 'Keep invitation' }));
  await waitFor(() => expect(actionsButtonOf(ZOE)).not.toBeNull());
  expect(emailsNow()).toEqual(['zoe@example.com']);
});

test('invitations_018_the_confirmation_goes_where_the_invitation_comes_to_offer_a_role_that_isnt_below_the_persons', async () => {
  const shell = await tabDrawn({ role: 'admin' }, pageOf(null, ZOE));
  await rowsShown(1);
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');
  await screen.findByRole('alertdialog');
  shell.replies(INVITATION, invitationRead(ZOE, { role: 'admin' }));

  await sends(shell, invitationFrame('invitation.updated', ZOE));

  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(actionsButtonOf(ZOE)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('invitations_018_the_confirmation_stays_while_the_row_fades_by_a_frame', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');
  await screen.findByRole('alertdialog');

  await sends(shell, invitationFrame('invitation.cancelled', ZOE));

  expect(screen.getByText('zoe@example.com').closest('[role="row"]')?.className).toContain('motion-row-out');
  expect(screen.getByRole('alertdialog')).toBeDefined();
});

test('invitations_018_the_confirmation_stays_where_the_row_goes_by_a_frame_and_cancels_as_the_person_asked', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  reduceMotion();
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');
  await screen.findByRole('alertdialog');
  await sends(shell, invitationFrame('invitation.cancelled', ZOE));
  shell.replies(CANCEL, NO_SUCH);

  await userEvent.click(screen.getByRole('button', { name: 'Cancel invitation' }));

  await waitFor(() => expect(toastOf('Invitation cancelled')).toBeDefined());
  expect(emailsNow()).toEqual(['invitee@example.com']);
});

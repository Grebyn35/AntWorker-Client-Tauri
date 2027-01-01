import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { expectDisabled, expectWorking } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  acmeAs,
  actionsButtonOf,
  askedOf,
  CANCEL,
  CHANGE,
  choosesIn,
  emailsNow,
  field,
  INVITATION,
  INVITATIONS,
  INVITEE,
  inDays,
  invitationFrame,
  invitationRead,
  invitationsOf,
  NO_SUCH,
  NOTHING,
  pageOf,
  roleButtonOf,
  rowOf,
  rowsShown,
  SEND_AGAIN,
  tab,
  tabDrawn,
  ZOE,
} from '../../tests/window/invitations';
import { FAILURES } from '../../tests/window/list';
import { toastOf } from '../../tests/window/page';
import { reduceMotion } from '../../tests/window/system';
import { sends, wordsIn } from '../../tests/window/table';
import { expectToastOf } from '../../tests/window/toasts';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';
import type { Permission } from '../contract';

/** The role that each row shows, in their order. */
const rolesNow = (): (string | undefined)[] => wordsIn('Invitations').map((row) => row[1]);

/** The answer that says that an invitation was changed since it was read. */
const CHANGED_SINCE = { kind: 'refusal', status: 412, code: 'request.precondition_failed' } as const;

/** Has a person choose the tab of the members, which takes the invitations from the page. */
async function toTheMembers(): Promise<void> {
  await userEvent.click(screen.getByRole('tab', { name: 'Members' }));
  await waitFor(() => expect(screen.queryByRole('grid', { name: 'Invitations' })).toBeNull());
}

/** The rows of the menu that `button` opens, closed again, with `—` for a line between two. */
async function menuOf(button: HTMLElement | null): Promise<(string | null)[]> {
  await userEvent.click(button as HTMLElement);
  const menu = await screen.findByRole('menu');
  const rows = [...menu.querySelectorAll('[role^="menuitem"], [role="separator"]')].map((row) =>
    row.role === 'separator' ? '—' : row.textContent,
  );
  await userEvent.keyboard('{Escape}');
  return rows;
}

test('invitations_014_an_owner_may_change_send_again_and_cancel_each_and_an_admin_those_below_an_admin_with_no_other_role', async () => {
  const both = pageOf(null, ZOE, INVITEE);
  await tabDrawn({ role: 'owner' }, both);
  await rowsShown(2);
  expect(await menuOf(roleButtonOf(ZOE))).toEqual(['Admin', 'Member']);
  expect(await menuOf(actionsButtonOf(INVITEE))).toEqual(['Send again', '—', 'Cancel invitation']);
  undrawAndRemoveStandInShell();

  await tabDrawn({ role: 'admin' }, both);
  await rowsShown(2);
  expect([roleButtonOf(ZOE), roleButtonOf(INVITEE), actionsButtonOf(INVITEE)]).toEqual([null, null, null]);
  expect(await menuOf(actionsButtonOf(ZOE))).toEqual(['Send again', '—', 'Cancel invitation']);
  expect(rolesNow()).toEqual(['Member', 'Admin']);
  undrawAndRemoveStandInShell();

  await tabDrawn({ role: 'member' }, both);
  await rowsShown(2);
  expect([roleButtonOf(ZOE), actionsButtonOf(ZOE)]).toEqual([null, null]);
});

test('invitations_014_each_action_shows_only_with_its_permission', async () => {
  const without = async (...gone: Permission[]) => {
    const acme = acmeAs('owner');
    const permissions = acme.permissions.filter((held) => !gone.includes(held as Permission));
    await tabDrawn({ workspace: { ...acme, permissions } }, pageOf(null, ZOE));
    await rowsShown(1);
    const offered = [
      roleButtonOf(ZOE) !== null,
      actionsButtonOf(ZOE) === null ? [] : await menuOf(actionsButtonOf(ZOE)),
    ];
    undrawAndRemoveStandInShell();
    return offered;
  };

  expect(await without('invitations.update')).toEqual([false, ['Send again', '—', 'Cancel invitation']]);
  expect(await without('invitations.create')).toEqual([true, ['Cancel invitation']]);
  expect(await without('invitations.cancel')).toEqual([true, ['Send again']]);
  expect(await without('invitations.create', 'invitations.cancel')).toEqual([true, []]);
});

test('invitations_015_a_choice_of_another_role_reads_the_invitation_and_changes_that_version_and_the_row_shows_the_answer', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  shell.replies(INVITATION, { kind: 'waits' });
  shell.replies(CHANGE, { kind: 'waits' });

  await choosesIn(roleButtonOf(ZOE), 'Admin');

  expect(shell.requestsOf(INVITATION)).toHaveLength(1);
  expectWorking(roleButtonOf(ZOE) as HTMLElement, true);
  expectDisabled(actionsButtonOf(ZOE) as HTMLElement, true);
  await act(async () => shell.answerWaiting(INVITATION, invitationRead(ZOE, {}, 7)));
  await waitFor(() =>
    expect(shell.requestsOf(CHANGE)).toEqual([
      askedOf(CHANGE, ZOE, { body: { role: 'admin' }, if_match: '"7"' }),
    ]),
  );
  const button = roleButtonOf(ZOE) as HTMLElement;
  expectWorking(button, true);
  expectDisabled(actionsButtonOf(ZOE) as HTMLElement, true);
  expectWorking(roleButtonOf(INVITEE) as HTMLElement, false);
  expect(rolesNow()[0]).toBe('Member');
  await act(async () => shell.answerWaiting(CHANGE, invitationRead(ZOE, { role: 'admin' }, 8)));

  expect(rolesNow()).toEqual(['Admin', 'Admin']);
  expectWorking(roleButtonOf(ZOE) as HTMLElement, false);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(document.activeElement).toBe(roleButtonOf(ZOE));
});

test('components_016_a_typed_letter_in_a_menu_of_a_row_moves_to_what_starts_with_it', async () => {
  await invitationsOf([ZOE]);
  for (const [button, from, letter, words] of [
    [roleButtonOf(ZOE), '{End}', 'a', 'Admin'],
    [roleButtonOf(ZOE), '{Home}', 'm', 'Member'],
    [actionsButtonOf(ZOE), '{End}', 's', 'Send again'],
    [actionsButtonOf(ZOE), '{Home}', 'c', 'Cancel invitation'],
  ] as const) {
    await userEvent.click(button as HTMLElement);
    await screen.findByRole('menu');
    await userEvent.keyboard(from);
    expect(document.activeElement?.textContent).not.toBe(words);
    await userEvent.keyboard(letter);
    expect(document.activeElement?.textContent).toBe(words);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  }
});

test('invitations_015_the_role_that_an_invitation_offers_is_ticked_and_a_choice_of_it_sends_nothing', async () => {
  const shell = await invitationsOf([ZOE]);
  await userEvent.click(roleButtonOf(ZOE) as HTMLElement);
  const menu = await screen.findByRole('menu', { name: 'Member, role offered to zoe@example.com' });
  const ticked = within(menu).getAllByRole('menuitemradio', { checked: true });
  expect(ticked.map((row) => row.textContent)).toEqual(['Member']);

  await userEvent.click(ticked[0] as HTMLElement);
  await settled();

  expect(shell.requestsOf(INVITATION)).toEqual([]);
});

test('invitations_015_where_someone_changed_the_role_meanwhile_nothing_is_changed_and_the_row_shows_it', async () => {
  const shell = await invitationsOf([{ ...INVITEE, role: 'member' }]);
  shell.replies(INVITATION, invitationRead(INVITEE));

  await choosesIn(roleButtonOf(INVITEE), 'Admin');

  await waitFor(() => expect(rolesNow()).toEqual(['Admin']));
  expect(shell.requestsOf(CHANGE)).toEqual([]);
});

test('invitations_015_where_the_version_was_changed_since_the_invitation_is_read_again_and_nothing_is_said', async () => {
  const shell = await invitationsOf([ZOE]);
  shell.replies(INVITATION, invitationRead(ZOE), invitationRead(ZOE, { email: 'zoe@new.example' }));
  shell.replies(CHANGE, CHANGED_SINCE);

  await choosesIn(roleButtonOf(ZOE), 'Admin');

  expect(await screen.findByText('zoe@new.example')).toBeDefined();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('invitations_016_send_again_sends_it_and_the_row_shows_its_new_end_and_who_sent_it_with_a_toast', async () => {
  const shell = await invitationsOf([{ ...ZOE, expires_at: inDays(-1) }, INVITEE]);
  shell.replies(SEND_AGAIN, { kind: 'waits' });

  await choosesIn(actionsButtonOf(ZOE), 'Send again');

  expect(shell.requestsOf(SEND_AGAIN)).toEqual([askedOf(SEND_AGAIN, ZOE)]);
  expectWorking(actionsButtonOf(ZOE) as HTMLElement, true);
  expectDisabled(roleButtonOf(ZOE) as HTMLElement, true);
  expectWorking(actionsButtonOf(INVITEE) as HTMLElement, false);
  await act(async () =>
    shell.answerWaiting(
      SEND_AGAIN,
      invitationRead(ZOE, { expires_at: inDays(6.9), inviter_id: INVITEE.inviter_id }),
    ),
  );

  expect(toastOf('Invitation sent again')).toBeDefined();
  await waitFor(() => expect(wordsIn('Invitations')[0]?.slice(2, 4)).toEqual(['Olivia Owner', 'in 7 days']));
  expectWorking(actionsButtonOf(ZOE) as HTMLElement, false);
});

test('invitations_017_a_failure_of_each_kind_of_a_change_of_role_or_a_send_again_says_what_was_tried', async () => {
  for (const [operation, chooses, title] of [
    [INVITATION, () => choosesIn(roleButtonOf(ZOE), 'Admin'), "Couldn't change the role"],
    [CHANGE, () => choosesIn(roleButtonOf(ZOE), 'Admin'), "Couldn't change the role"],
    [SEND_AGAIN, () => choosesIn(actionsButtonOf(ZOE), 'Send again'), "Couldn't send the invitation again"],
  ] as const) {
    for (const failure of FAILURES) {
      const shell = await invitationsOf([ZOE]);
      reduceMotion();
      shell.replies(INVITATION, invitationRead(ZOE));
      shell.replies(operation, failure);

      await chooses();

      await expectToastOf(failure, title);
      expect(rolesNow()).toEqual(['Member']);
      undrawAndRemoveStandInShell();
    }
  }
});

test('invitations_017_after_too_many_requests_the_toast_says_when_to_try_again_and_the_menu_takes_a_press', async () => {
  const shell = await invitationsOf([ZOE]);
  shell.replies(SEND_AGAIN, TOO_MANY);

  await choosesIn(actionsButtonOf(ZOE), 'Send again');

  const toast = await waitFor(() => toastOf("Couldn't send the invitation again"));
  expect(toast.textContent).toMatch(/You can try again in /);
  expect(await menuOf(actionsButtonOf(ZOE))).toEqual(['Send again', '—', 'Cancel invitation']);
});

test('invitations_017_what_was_asked_goes_on_where_the_other_tab_is_chosen_and_a_toast_says_what_became_of_it', async () => {
  for (const [answer, title] of [
    [invitationRead(ZOE), 'Invitation sent again'],
    [NO_SUCH, "Couldn't send the invitation again"],
  ] as const) {
    const shell = await invitationsOf([ZOE]);
    shell.replies(SEND_AGAIN, { kind: 'waits' });
    await choosesIn(actionsButtonOf(ZOE), 'Send again');
    await toTheMembers();

    await act(async () => shell.answerWaiting(SEND_AGAIN, answer));

    expect(toastOf(title)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('invitations_015_a_change_that_ends_where_the_other_tab_is_chosen_has_nothing_read', async () => {
  const shell = await invitationsOf([ZOE]);
  shell.replies(INVITATION, invitationRead(ZOE));
  shell.replies(CHANGE, { kind: 'waits' });
  await choosesIn(roleButtonOf(ZOE), 'Admin');
  await toTheMembers();

  await act(async () => shell.answerWaiting(CHANGE, CHANGED_SINCE));

  expect(shell.requestsOf(INVITATION)).toHaveLength(1);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('invitations_017_where_it_has_gone_its_row_goes_too', async () => {
  for (const [operation, chooses, title] of [
    [INVITATION, () => choosesIn(roleButtonOf(ZOE), 'Admin'), "Couldn't change the role"],
    [SEND_AGAIN, () => choosesIn(actionsButtonOf(ZOE), 'Send again'), "Couldn't send the invitation again"],
  ] as const) {
    const shell = await invitationsOf([ZOE], pageOf(null));
    reduceMotion();
    shell.replies(operation, NO_SUCH);

    await chooses();

    expect(await screen.findByText('No invitations waiting')).toBeDefined();
    expect(toastOf(title)).toBeDefined();
    // The count's, since one fewer waits.
    expect(shell.requestsOf(INVITATIONS)).toHaveLength(3);
    undrawAndRemoveStandInShell();
  }
});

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
  moveClock(1_000);
  expect(emailsNow()).toEqual(['invitee@example.com']);
  expect(document.activeElement).toBe(field());
  expect(shell.requestsOf(CANCEL)).toEqual([askedOf(CANCEL, ZOE)]);
  // The third is the count's.
  expect(shell.requestsOf(INVITATIONS)).toHaveLength(3);
}

test('invitations_018_once_it_is_cancelled_its_row_goes_a_toast_says_so_and_the_search_field_has_focus', async () => {
  await expectCancelledBy(NOTHING);
});

test('invitations_018_one_that_was_gone_already_is_cancelled_as_the_person_asked', async () => {
  await expectCancelledBy(NO_SUCH);
});

test('invitations_018_the_confirmation_goes_where_the_person_may_cancel_it_no_more_and_doesnt_come_back', async () => {
  const shell = await invitationsOf([ZOE]);
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');
  await screen.findByRole('alertdialog');
  const acme = acmeAs('owner');
  const permissions = acme.permissions.filter((held) => held !== 'invitations.cancel');
  shell.replies(BY_ID, workspaceRead({ ...acme, permissions }), workspaceRead(acme));

  await sends(shell, workspaceUpdated(ACME.id));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  await sends(shell, workspaceUpdated(ACME.id));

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

test('invitations_018_a_cancellation_that_fails_says_so_in_the_confirmation_and_the_invitation_stays', async () => {
  const shell = await invitationsOf([ZOE]);
  shell.replies(CANCEL, INTERNAL_ERROR);
  await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');

  await userEvent.click(await screen.findByRole('button', { name: 'Cancel invitation' }));

  const asked = screen.getByRole('alertdialog', { name: 'Cancel the invitation to zoe@example.com?' });
  expect((await within(asked).findByRole('alert')).textContent).toContain("Couldn't cancel the invitation");
  await userEvent.click(within(asked).getByRole('button', { name: 'Keep invitation' }));
  await waitFor(() => expect(actionsButtonOf(ZOE)).not.toBeNull());
});

test('shell_161_the_focus_of_a_row_goes_to_the_search_field_as_the_last_row_goes', async () => {
  const shell = await invitationsOf([ZOE]);
  reduceMotion();
  act(() => rowOf(ZOE).focus());

  await sends(shell, invitationFrame('invitation.cancelled', ZOE));

  await screen.findByText('No invitations waiting');
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('invitations_011_the_focus_of_a_menus_button_goes_to_the_search_field_as_the_last_row_goes', async () => {
  const shell = await invitationsOf([ZOE]);
  reduceMotion();
  act(() => actionsButtonOf(ZOE)?.focus());

  await sends(shell, invitationFrame('invitation.cancelled', ZOE));

  await screen.findByText('No invitations waiting');
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('invitations_011_the_focus_of_a_menus_button_goes_to_a_cell_of_the_table_where_a_row_is_left', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  act(() => actionsButtonOf(ZOE)?.focus());
  vi.useFakeTimers();

  await sends(shell, invitationFrame('invitation.cancelled', ZOE));
  moveClock(400);
  // And whatever comes once the row has gone.
  moveClock(1_000);

  expect(emailsNow()).toEqual(['invitee@example.com']);
  expect(rowOf(INVITEE).contains(document.activeElement)).toBe(true);
});

test('invitations_011_a_menu_that_is_open_as_its_row_goes_gives_the_search_field_the_focus', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  reduceMotion();
  await userEvent.click(roleButtonOf(ZOE) as HTMLElement);
  await screen.findByRole('menu');

  await sends(shell, invitationFrame('invitation.cancelled', ZOE));

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(field()));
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

test('invitations_016_what_was_asked_of_an_invitation_shows_as_under_way_where_the_tab_is_chosen_again', async () => {
  const shell = await invitationsOf([ZOE, INVITEE]);
  shell.replies(SEND_AGAIN, { kind: 'waits' });
  shell.replies(INVITATION, { kind: 'waits' });
  await choosesIn(actionsButtonOf(ZOE), 'Send again');
  await choosesIn(roleButtonOf(INVITEE), 'Member');
  await toTheMembers();

  await userEvent.click(tab());
  await rowsShown(2);

  expectWorking(actionsButtonOf(ZOE) as HTMLElement, true);
  expectDisabled(roleButtonOf(ZOE) as HTMLElement, true);
  expectWorking(roleButtonOf(INVITEE) as HTMLElement, true);
  expectDisabled(actionsButtonOf(INVITEE) as HTMLElement, true);
  await act(async () => shell.answerWaiting(SEND_AGAIN, invitationRead(ZOE)));
  expectWorking(actionsButtonOf(ZOE) as HTMLElement, false);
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

test('invitations_010_one_that_goes_while_it_is_changed_or_sent_again_doesnt_come_back_with_the_answer', async () => {
  for (const [button, words, operation] of [
    [roleButtonOf, 'Admin', CHANGE],
    [actionsButtonOf, 'Send again', SEND_AGAIN],
  ] as const) {
    const shell = await invitationsOf([ZOE, INVITEE]);
    reduceMotion();
    shell.replies(INVITATION, invitationRead(ZOE));
    shell.replies(operation, { kind: 'waits' });
    await choosesIn(button(ZOE), words);
    await waitFor(() => expect(shell.requestsOf(operation)).toHaveLength(1));
    await sends(shell, invitationFrame('invitation.cancelled', ZOE));

    await act(async () => shell.answerWaiting(operation, invitationRead(ZOE, { role: 'admin' })));

    expect(emailsNow()).toEqual(['invitee@example.com']);
    undrawAndRemoveStandInShell();
  }
});

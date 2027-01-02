import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { TOO_MANY } from '../../tests/window/answers';
import { expectDisabled, expectWorking, tabTo } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  acmeWithout,
  actionsButtonOf,
  askedOf,
  CHANGE,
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
  pageOf,
  roleButtonOf,
  rowsShown,
  SEND_AGAIN,
  tab,
  tabDrawn,
  ZOE,
} from '../../tests/window/invitations';
import { FAILURES } from '../../tests/window/list';
import { toastOf, tooltip } from '../../tests/window/page';
import { choosesIn, menuOf } from '../../tests/window/row_menus';
import { reduceMotion } from '../../tests/window/system';
import { sends, wordsIn } from '../../tests/window/table';
import { expectToastOf } from '../../tests/window/toasts';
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

test('invitations_014_the_button_of_the_actions_has_a_tooltip', async () => {
  await invitationsOf([ZOE]);
  await userEvent.click(field());

  await tabTo(actionsButtonOf(ZOE) as HTMLElement);

  expect(tooltip()).toBe('Actions');
});

test('invitations_014_each_action_shows_only_with_its_permission', async () => {
  const without = async (...gone: Permission[]) => {
    await tabDrawn({ workspace: acmeWithout(...gone) }, pageOf(null, ZOE));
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
  expect(within(button).getByText('Member').className).toBe('');
  const answered = { role: 'admin', expires_at: inDays(8.9), inviter_id: INVITEE.inviter_id } as const;
  await act(async () => shell.answerWaiting(CHANGE, invitationRead(ZOE, answered, 8)));

  expect(rolesNow()).toEqual(['Admin', 'Admin']);
  await waitFor(() => expect(wordsIn('Invitations')[0]?.slice(2, 4)).toEqual(['Olivia Owner', 'in 9 days']));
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
  // The tick, which a screen reader hears of the row, and a person sees beside its words.
  const drawn = within(menu).getAllByRole('menuitemradio');
  const marks = drawn.map((row) => row.querySelector('.menu-item__indicator')?.hasAttribute('data-visible'));
  expect(marks).toEqual([false, true]);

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
  expect(screen.queryByRole('alertdialog')).toBeNull();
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

test('invitations_015_a_role_that_space_chooses_closes_the_menu_and_the_button_takes_no_further_press', async () => {
  const shell = await invitationsOf([ZOE]);
  shell.replies(INVITATION, { kind: 'waits' });
  await userEvent.click(roleButtonOf(ZOE) as HTMLElement);
  await waitFor(() => expect(document.activeElement?.textContent).toBe('Admin'));

  await userEvent.keyboard(' ');

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  expectWorking(roleButtonOf(ZOE) as HTMLElement, true);
  await userEvent.keyboard(' ');
  expect(shell.requestsOf(INVITATION)).toHaveLength(1);
});

test('invitations_016_a_change_goes_on_where_the_other_tab_is_chosen_while_the_invitation_is_read', async () => {
  const shell = await invitationsOf([ZOE]);
  shell.replies(INVITATION, { kind: 'waits' });
  shell.replies(CHANGE, invitationRead(ZOE, { role: 'admin' }));
  await choosesIn(roleButtonOf(ZOE), 'Admin');
  await toTheMembers();

  await act(async () => shell.answerWaiting(INVITATION, invitationRead(ZOE, {}, 7)));

  await waitFor(() =>
    expect(shell.requestsOf(CHANGE)).toEqual([
      askedOf(CHANGE, ZOE, { body: { role: 'admin' }, if_match: '"7"' }),
    ]),
  );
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

test('invitations_010_one_that_goes_while_it_is_changed_or_sent_again_doesnt_come_back_with_the_answer', async () => {
  for (const [button, words, operation] of [
    [roleButtonOf, 'Admin', INVITATION],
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

    const role = operation === INVITATION ? 'member' : 'admin';
    shell.replies(CHANGE, { kind: 'waits' });
    await act(async () => shell.answerWaiting(operation, invitationRead(ZOE, { role })));

    expect(emailsNow()).toEqual(['invitee@example.com']);
    undrawAndRemoveStandInShell();
  }
});

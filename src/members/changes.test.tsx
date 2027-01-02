import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { expectDisabled, expectWorking, tabTo } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { FAILURES } from '../../tests/window/list';
import {
  ADAM,
  acmeAs,
  actionsButtonOf,
  askedOf,
  CHANGE,
  choose,
  choosesIn,
  field,
  MEMBER,
  MIA,
  managed,
  memberFrame,
  memberRead,
  membersRead,
  menuOf,
  NO_SUCH,
  namesNow,
  namesShown,
  OLIVIA,
  roleButtonOf,
  roleChanged,
  rolesNow,
  rowOf,
  searchFor,
  sends,
  ZOE,
} from '../../tests/window/members';
import { toastOf, tooltip } from '../../tests/window/page';
import { reduceMotion } from '../../tests/window/system';
import { expectToastOf } from '../../tests/window/toasts';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';

/** The answer that says that a member was changed since they were read. */
const CHANGED_SINCE = { kind: 'refusal', status: 412, code: 'request.precondition_failed' } as const;

/** The answer of 200 that gives Mia, with `changed`, of the version `version`. */
const mia = (version: number, changed: Parameters<typeof memberRead>[1] = {}) => ({
  ...memberRead(MIA, changed),
  etag: `"${version}"`,
});

/** What the rows of Adam and of Mia offer: the rows of each menu, or `null` for a menu that a row lacks. */
async function offered(): Promise<unknown[]> {
  const of: unknown[] = [];
  for (const button of [roleButtonOf(ADAM), actionsButtonOf(ADAM), roleButtonOf(MIA), actionsButtonOf(MIA)]) {
    of.push(button === null ? null : await menuOf(button));
  }
  return of;
}

const ROLES = ['Admin', 'Member'];
const OTHERS = ['Make owner', '—', 'Remove from workspace'];

test('members_020_an_owner_has_both_menus_of_each_but_themselves_an_admin_removes_members_and_a_member_has_none', async () => {
  for (const [role, menus] of [
    ['owner', [ROLES, OTHERS, ROLES, OTHERS]],
    ['admin', [null, null, null, ['Remove from workspace']]],
    ['member', [null, null, null, null]],
  ] as const) {
    await managed([MIA, ADAM, OLIVIA], acmeAs(role));

    expect(await offered()).toEqual(menus);
    expect([roleButtonOf(OLIVIA), actionsButtonOf(OLIVIA)]).toEqual([null, null]);
    expect(rolesNow()).toEqual(['Member', 'Admin', 'Owner']);
    undrawAndRemoveStandInShell();
  }
});

test('members_020_each_thing_that_a_menu_offers_shows_only_with_its_permission', async () => {
  for (const [gone, menus] of [
    [['members.update'], [null, OTHERS]],
    [['workspace.transfer'], [ROLES, ['Remove from workspace']]],
    [['members.remove'], [ROLES, ['Make owner']]],
    [
      ['members.remove', 'workspace.transfer'],
      [ROLES, null],
    ],
  ] as const) {
    await managed([MIA], acmeAs('owner', ...gone));

    expect((await offered()).slice(2)).toEqual(menus);
    undrawAndRemoveStandInShell();
  }
});

test('members_020_the_persons_own_row_has_no_menu_also_where_it_shows_a_role_from_before_theirs_changed', async () => {
  const you = { ...OLIVIA, role: 'member', user_id: OLIVIA.user_id.toUpperCase() } as const;

  await managed([MIA, you]);

  expect([roleButtonOf(OLIVIA), actionsButtonOf(OLIVIA)]).toEqual([null, null]);
  expect(actionsButtonOf(MIA)).not.toBeNull();
});

test('members_020_the_button_of_the_actions_has_a_tooltip', async () => {
  await managed([MIA]);
  await userEvent.click(field());

  await tabTo(actionsButtonOf(MIA) as HTMLElement);

  expect(tooltip()).toBe('Actions');
});

test('members_020_the_members_role_is_ticked_in_a_menu_that_its_button_names_and_a_choice_of_it_sends_nothing', async () => {
  const shell = await managed([MIA, ADAM]);
  for (const [member, name, role] of [
    [MIA, 'Member, role of Mia Member', 'Member'],
    [ADAM, 'Admin, role of Adam Admin', 'Admin'],
  ] as const) {
    await userEvent.click(roleButtonOf(member) as HTMLElement);
    const menu = await screen.findByRole('menu', { name });
    const ticked = within(menu).getAllByRole('menuitemradio', { checked: true });
    expect(ticked.map((row) => row.textContent)).toEqual([role]);

    await userEvent.click(ticked[0] as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  }

  await settled();
  expect(shell.requestsOf(MEMBER)).toEqual([]);
});

test('members_020_the_menus_follow_the_roles_of_the_member_and_of_the_person', async () => {
  const shell = await managed([MIA, ADAM], acmeAs('admin'));
  expect([actionsButtonOf(ADAM), actionsButtonOf(MIA)]).toEqual([null, expect.anything()]);

  await sends(shell, roleChanged(ADAM, 'member'), roleChanged(MIA, 'admin'));

  expect([actionsButtonOf(ADAM), actionsButtonOf(MIA)]).toEqual([expect.anything(), null]);
  shell.replies(BY_ID, workspaceRead(acmeAs('owner')));
  await sends(shell, workspaceUpdated(ACME.id));
  expect(actionsButtonOf(MIA)).not.toBeNull();
  expect(roleButtonOf(ADAM)).not.toBeNull();
});

test('members_021_a_choice_of_another_role_reads_the_member_and_changes_that_version_and_the_row_shows_the_answer', async () => {
  const shell = await managed([MIA, ADAM]);
  shell.replies(MEMBER, { kind: 'waits' });
  shell.replies(CHANGE, { kind: 'waits' });

  await choosesIn(roleButtonOf(MIA), 'Admin');

  expect(shell.requestsOf(MEMBER)).toEqual([askedOf(MEMBER, MIA)]);
  expectWorking(roleButtonOf(MIA) as HTMLElement, true);
  expectDisabled(actionsButtonOf(MIA) as HTMLElement, true);
  await act(async () => shell.answerWaiting(MEMBER, mia(7)));
  await waitFor(() =>
    expect(shell.requestsOf(CHANGE)).toEqual([
      askedOf(CHANGE, MIA, { body: { role: 'admin' }, if_match: '"7"' }),
    ]),
  );
  expectWorking(roleButtonOf(MIA) as HTMLElement, true);
  expectDisabled(actionsButtonOf(MIA) as HTMLElement, true);
  expect(within(rowOf(MIA) as HTMLElement).getAllByRole('status', { hidden: true })).toHaveLength(1);
  expectWorking(roleButtonOf(ADAM) as HTMLElement, false);
  expectDisabled(actionsButtonOf(ADAM) as HTMLElement, false);
  expect(rolesNow()).toEqual(['Member', 'Admin']);
  await act(async () => shell.answerWaiting(CHANGE, mia(8, { role: 'admin', email: 'mia@new.example' })));

  expect(rolesNow()).toEqual(['Admin', 'Admin']);
  expect(screen.getByText('mia@new.example')).toBeDefined();
  expectWorking(roleButtonOf(MIA) as HTMLElement, false);
  expectDisabled(actionsButtonOf(MIA) as HTMLElement, false);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(document.activeElement).toBe(roleButtonOf(MIA));
});

test('members_021_the_role_that_the_person_chose_is_the_one_that_is_sent', async () => {
  const shell = await managed([MIA, ADAM]);
  shell.replies(MEMBER, { ...memberRead(ADAM), etag: '"3"' });
  shell.replies(CHANGE, memberRead(ADAM, { role: 'member' }));

  await choosesIn(roleButtonOf(ADAM), 'Member');

  await waitFor(() => expect(rolesNow()).toEqual(['Member', 'Member']));
  expect(shell.requestsOf(CHANGE)).toEqual([
    askedOf(CHANGE, ADAM, { body: { role: 'member' }, if_match: '"3"' }),
  ]);
});

test('members_017_a_change_whose_answers_give_the_members_id_in_capitals_shows_in_their_one_row', async () => {
  const shell = await managed([MIA, ADAM]);
  const inCapitals = { user_id: MIA.user_id.toUpperCase() };
  shell.replies(MEMBER, mia(7, { ...inCapitals, name: 'Mia Maier' }));
  shell.replies(CHANGE, { kind: 'waits' });

  await choosesIn(roleButtonOf(MIA), 'Admin');

  await waitFor(() => expect(namesNow()).toEqual(['Mia Maier', 'Adam Admin']));
  await act(async () => shell.answerWaiting(CHANGE, mia(8, { ...inCapitals, role: 'admin' })));
  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']);
  expect(rolesNow()).toEqual(['Admin', 'Admin']);
});

test('members_021_the_row_of_a_member_who_gets_another_role_than_the_filters_goes', async () => {
  const shell = await managed([MIA, ADAM], acmeAs('owner'), membersRead(MIA));
  reduceMotion();
  await choose('Member');
  await namesShown(1);
  shell.replies(MEMBER, mia(7));
  shell.replies(CHANGE, mia(8, { role: 'admin' }));

  await choosesIn(roleButtonOf(MIA), 'Admin');

  expect(await screen.findByText('Nothing matches this filter')).toBeDefined();
  expect(screen.queryByText('Mia Member')).toBeNull();
});

test('members_021_where_someone_changed_the_role_meanwhile_nothing_is_changed_and_the_row_shows_it', async () => {
  // The role that the person chose, and another.
  for (const [role, words] of [
    ['admin', 'Admin'],
    ['owner', 'Owner'],
  ] as const) {
    const shell = await managed([{ ...ADAM, role: 'member' }]);
    shell.replies(MEMBER, memberRead(ADAM, { role }));

    await choosesIn(roleButtonOf(ADAM), 'Admin');

    await waitFor(() => expect(rolesNow()).toEqual([words]));
    await settled();
    expect(shell.requestsOf(CHANGE)).toEqual([]);
    expect(within(rowOf(ADAM) as HTMLElement).queryByRole('status', { hidden: true })).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('members_021_where_the_version_was_changed_since_the_member_is_read_again_and_nothing_is_said', async () => {
  const shell = await managed([MIA]);
  shell.replies(MEMBER, mia(7), mia(8, { email: 'mia@new.example' }));
  shell.replies(CHANGE, CHANGED_SINCE);

  await choosesIn(roleButtonOf(MIA), 'Admin');

  expect(await screen.findByText('mia@new.example')).toBeDefined();
  expect(shell.requestsOf(CHANGE)).toHaveLength(1);
  expect(rolesNow()).toEqual(['Member']);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('members_021_while_a_search_holds_a_change_refused_since_the_version_was_changed_has_the_list_read_again', async () => {
  const now = { ...MIA, email: 'mia@new.example' };
  const shell = await managed([MIA, ADAM], acmeAs('owner'), membersRead(MIA), membersRead(now));
  await searchFor('mi');
  await waitFor(() => expect(namesNow()).toEqual(['Mia Member']));
  shell.replies(MEMBER, mia(7));
  shell.replies(CHANGE, CHANGED_SINCE);

  await choosesIn(roleButtonOf(MIA), 'Admin');

  expect(await screen.findByText('mia@new.example')).toBeDefined();
  expect(shell.requestsOf(MEMBER)).toHaveLength(1);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('members_021_a_member_who_goes_while_their_role_is_changed_doesnt_come_back_with_the_answer', async () => {
  for (const operation of [MEMBER, CHANGE] as const) {
    const shell = await managed([MIA, ADAM]);
    reduceMotion();
    shell.replies(MEMBER, mia(7));
    shell.replies(CHANGE, { kind: 'waits' });
    shell.replies(operation, { kind: 'waits' });
    await choosesIn(roleButtonOf(MIA), 'Admin');
    await waitFor(() => expect(shell.requestsOf(operation)).toHaveLength(1));
    await sends(shell, memberFrame('member.removed', MIA));

    await act(async () =>
      shell.answerWaiting(operation, mia(8, { role: operation === MEMBER ? 'member' : 'admin' })),
    );
    await settled();

    expect(namesNow()).toEqual(['Adam Admin']);
    undrawAndRemoveStandInShell();
  }
});

test('members_023_a_failure_of_each_kind_of_either_request_says_that_the_role_couldnt_be_changed', async () => {
  for (const operation of [MEMBER, CHANGE] as const) {
    for (const failure of FAILURES) {
      const shell = await managed([MIA]);
      reduceMotion();
      shell.replies(MEMBER, mia(7));
      shell.replies(operation, failure);

      await choosesIn(roleButtonOf(MIA), 'Admin');

      await expectToastOf(failure, "Couldn't change the role");
      expect(rolesNow()).toEqual(['Member']);
      expect(await menuOf(roleButtonOf(MIA))).toEqual(ROLES);
      undrawAndRemoveStandInShell();
    }
  }
});

test('members_023_after_too_many_requests_the_toast_says_when_to_try_again_and_the_menu_takes_a_press', async () => {
  const shell = await managed([MIA]);
  shell.replies(MEMBER, mia(7));
  shell.replies(CHANGE, TOO_MANY);

  await choosesIn(roleButtonOf(MIA), 'Admin');

  const toast = await waitFor(() => toastOf("Couldn't change the role"));
  expect(toast.textContent).toMatch(/You can try again in /);
  expect(await menuOf(roleButtonOf(MIA))).toEqual(ROLES);
});

test('members_023_where_the_member_is_no_more_their_row_goes_too', async () => {
  for (const operation of [MEMBER, CHANGE] as const) {
    const shell = await managed([MIA, ADAM]);
    reduceMotion();
    shell.replies(MEMBER, mia(7));
    shell.replies(operation, NO_SUCH);

    await choosesIn(roleButtonOf(MIA), 'Admin');

    await expectToastOf(NO_SUCH, "Couldn't change the role");
    expect(namesNow()).toEqual(['Adam Admin']);
    undrawAndRemoveStandInShell();
  }
});

test('shell_155_one_who_joins_again_before_a_change_of_their_role_is_refused_keeps_their_new_row', async () => {
  for (const operation of [MEMBER, CHANGE] as const) {
    const shell = await managed([MIA, ADAM]);
    reduceMotion();
    shell.replies(MEMBER, mia(7));
    shell.replies(operation, { kind: 'waits' });
    await choosesIn(roleButtonOf(MIA), 'Admin');
    await waitFor(() => expect(shell.requestsOf(operation)).toHaveLength(1));
    shell.replies(MEMBER, memberRead(MIA, { joined_at: ZOE.joined_at }));
    await sends(shell, memberFrame('member.left', MIA), memberFrame('member.joined', MIA));

    await act(async () => shell.answerWaiting(operation, NO_SUCH));

    await expectToastOf(NO_SUCH, "Couldn't change the role");
    expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']);
    undrawAndRemoveStandInShell();
  }
});

test('members_023_a_failure_takes_no_other_row_and_not_the_members', async () => {
  const shell = await managed([MIA, ADAM]);
  reduceMotion();
  shell.replies(MEMBER, INTERNAL_ERROR);

  await choosesIn(roleButtonOf(MIA), 'Admin');

  await waitFor(() => expect(toastOf("Couldn't change the role")).toBeDefined());
  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']);
});

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { expectDisabled, expectWorking } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  asks,
  buttonIn,
  confirms,
  HANDS_OVER,
  isGone,
  question,
  REMOVAL,
} from '../../tests/window/member_questions';
import {
  ADAM,
  acmeAs,
  actionsButtonOf,
  choose,
  field,
  MEMBER,
  MEMBERS,
  MIA,
  managed,
  memberFrame,
  memberRead,
  membersRead,
  NO_SUCH,
  namesNow,
  REMOVE,
  roleButtonOf,
  roleChanged,
  rowOf,
  searchFor,
  sends,
  TRANSFER,
} from '../../tests/window/members';
import { toastOf } from '../../tests/window/page';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { closesTheToasts } from '../../tests/window/toasts';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';
import type { Member } from '../contract';

test('members_026_a_question_goes_with_its_permission_and_doesnt_come_back_with_it', async () => {
  for (const [title, permission] of [
    [REMOVAL, 'members.remove'],
    [HANDS_OVER, 'workspace.transfer'],
  ] as const) {
    const shell = await managed([MIA, ADAM]);
    await asks(title);
    shell.replies(BY_ID, workspaceRead(acmeAs('owner', permission)), workspaceRead(acmeAs('owner')));

    await sends(shell, workspaceUpdated(ACME.id));
    await isGone(title);
    await sends(shell, workspaceUpdated(ACME.id));
    await settled();

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(actionsButtonOf(title === REMOVAL ? MIA : ADAM)).not.toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('members_026_a_question_stays_where_another_permission_goes', async () => {
  for (const [title, permission] of [
    [REMOVAL, 'workspace.transfer'],
    [HANDS_OVER, 'members.remove'],
  ] as const) {
    const shell = await managed([MIA, ADAM]);
    await asks(title);
    shell.replies(BY_ID, workspaceRead(acmeAs('owner', permission)));

    await sends(shell, workspaceUpdated(ACME.id));
    await settled();

    expect(question(title)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('members_026_a_question_goes_where_the_member_ranks_below_the_person_no_more', async () => {
  const shell = await managed([MIA, ADAM], acmeAs('admin'));
  await asks(REMOVAL);

  await sends(shell, roleChanged(MIA, 'admin'));

  await isGone(REMOVAL);
  expect(actionsButtonOf(MIA)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('members_026_a_question_stays_where_the_member_comes_to_have_another_role_that_ranks_below_the_persons', async () => {
  const shell = await managed([MIA, ADAM]);
  await asks(REMOVAL);

  await sends(shell, roleChanged(MIA, 'admin'));
  await settled();

  expect(question(REMOVAL)).toBeDefined();
});

test('shell_162_a_member_of_whom_the_person_is_asked_no_more_isnt_read_where_no_row_shows_them', async () => {
  const shell = await managed([MIA, ADAM], acmeAs('owner'), membersRead(ADAM));
  await asks(REMOVAL);
  await userEvent.click(buttonIn(REMOVAL, 'Cancel'));
  await isGone(REMOVAL);
  await choose('Admin');
  await waitFor(() => expect(namesNow()).toEqual(['Adam Admin']));
  expect(shell.requestsOf(MEMBER)).toHaveLength(1);

  await sends(shell, memberFrame('member.updated', MIA));

  expect(shell.requestsOf(MEMBER)).toHaveLength(1);
});

test('members_026_a_question_stays_while_the_members_row_fades_and_once_it_has_gone', async () => {
  const shell = await managed([MIA, ADAM]);
  await asks(REMOVAL);
  vi.useFakeTimers();

  await sends(shell, memberFrame('member.removed', MIA));

  expect(screen.getByText('member@example.com').closest('[role="row"]')?.className).toContain(
    'motion-row-out',
  );
  expect(question(REMOVAL)).toBeDefined();
  moveClock(400);
  expect(screen.queryByText('member@example.com')).toBeNull();
  expect(question(REMOVAL)).toBeDefined();
  vi.useRealTimers();
});

test('members_026_a_question_stays_where_the_members_row_goes_and_is_answered_as_the_person_asked', async () => {
  const shell = await managed([MIA, ADAM]);
  reduceMotion();
  await asks(REMOVAL);
  await sends(shell, memberFrame('member.left', MIA));
  expect(screen.queryByText('member@example.com')).toBeNull();
  shell.replies(REMOVE, NO_SUCH);

  await userEvent.click(buttonIn(REMOVAL, 'Remove'));

  await waitFor(() => expect(toastOf('Mia Member removed')).toBeDefined());
  expect(namesNow()).toEqual(['Adam Admin']);
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('members_026_a_question_names_the_member_as_their_row_does_now', async () => {
  const shell = await managed([MIA, ADAM]);
  await asks(REMOVAL);
  const renamed: Partial<Member> = { name: 'Mia Maier' };
  shell.replies(MEMBER, memberRead(MIA, renamed));

  await sends(shell, memberFrame('member.updated', MIA));

  expect(await screen.findByRole('alertdialog', { name: 'Remove Mia Maier from Acme?' })).toBeDefined();
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
});

test('members_026_a_question_goes_also_where_the_filter_leaves_the_member_out_by_the_role_that_they_come_to_have', async () => {
  const shell = await managed([MIA, ADAM], acmeAs('admin'), membersRead(MIA));
  await choose('Member');
  await waitFor(() => expect(namesNow()).toEqual(['Mia Member']));
  await asks(REMOVAL);

  await sends(shell, roleChanged(MIA, 'admin'));

  await isGone(REMOVAL);
  expect(shell.requestsOf(REMOVE)).toEqual([]);
});

test('members_026_a_question_goes_also_where_a_search_left_the_member_no_row_before_their_role_changed', async () => {
  const shell = await managed([MIA, ADAM], acmeAs('admin'), { kind: 'waits' });
  await searchFor('ada');
  await asks(REMOVAL);
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM)));
  expect(screen.queryByText('member@example.com')).toBeNull();
  expect(question(REMOVAL)).toBeDefined();

  await sends(shell, roleChanged(MIA, 'admin'));

  await isGone(REMOVAL);
});

test('members_026_a_question_follows_a_member_whom_no_row_shows_where_frames_were_lost_and_where_they_join_again', async () => {
  // Where the filter leaves her out of the list that is read again, and where a search left her out before.
  const filtered = await managed([MIA, ADAM], acmeAs('admin'), membersRead(MIA), membersRead());
  await choose('Member');
  await waitFor(() => expect(namesNow()).toEqual(['Mia Member']));
  await asks(REMOVAL);
  filtered.replies(MEMBER, memberRead(MIA, { role: 'admin' }));

  await sends(filtered, opened(true));

  await isGone(REMOVAL);
  undrawAndRemoveStandInShell();

  const searched = await managed([MIA, ADAM], acmeAs('admin'), { kind: 'waits' });
  await searchFor('ada');
  await asks(REMOVAL);
  await act(async () => searched.answerWaiting(MEMBERS, membersRead(ADAM)));
  searched.replies(MEMBER, memberRead(MIA, { role: 'admin' }));
  searched.replies(MEMBERS, membersRead(ADAM));

  await sends(searched, memberFrame('member.left', MIA));
  expect(question(REMOVAL)).toBeDefined();
  await sends(searched, memberFrame('member.joined', MIA));

  await isGone(REMOVAL);
});

test('members_026_a_question_goes_also_where_the_page_that_leaves_the_member_out_was_asked_for_before_it_opened', async () => {
  const shell = await managed([MIA, ADAM], acmeAs('admin'), membersRead(MIA), { kind: 'waits' });
  await choose('Member');
  await waitFor(() => expect(namesNow()).toEqual(['Mia Member']));
  shell.replies(MEMBER, { kind: 'waits' });
  await sends(shell, opened(true));
  await asks(REMOVAL);

  await act(async () => shell.answerWaiting(MEMBERS, membersRead()));
  await act(async () => shell.answerWaiting(MEMBER, memberRead(MIA, { role: 'admin' })));

  await isGone(REMOVAL);
});

test('members_026_a_question_names_the_member_as_a_page_does_that_was_read_after_them', async () => {
  const renamed = { ...MIA, name: 'Mia Moser' };
  const shell = await managed([MIA, ADAM], acmeAs('owner'), membersRead(MIA), membersRead(renamed));
  await searchFor('mi');
  await waitFor(() => expect(namesNow()).toEqual(['Mia Member']));
  await asks(REMOVAL);
  // What the API held between two changes of her name.
  shell.replies(MEMBER, memberRead(MIA, { name: 'Mia Maier' }));

  await sends(shell, memberFrame('member.updated', MIA));

  expect(await screen.findByRole('alertdialog', { name: 'Remove Mia Moser from Acme?' })).toBeDefined();
  expect(shell.requestsOf(MEMBER)).toHaveLength(2);
});

test('members_026_a_question_goes_also_where_a_note_stands_in_the_rows_place_as_the_members_role_changes', async () => {
  const shell = await managed([MIA, ADAM], acmeAs('admin'), { kind: 'waits' });
  await choose('Member');
  await asks(REMOVAL);
  await act(async () => shell.answerWaiting(MEMBERS, INTERNAL_ERROR));
  expect(screen.getByRole('alert', { hidden: true }).textContent).toContain("Couldn't load the members");
  expect(question(REMOVAL)).toBeDefined();

  await sends(shell, roleChanged(MIA, 'admin'));

  await isGone(REMOVAL);
});

test('members_026_a_question_names_the_member_as_their_row_last_did_once_it_has_gone', async () => {
  const shell = await managed([MIA, ADAM]);
  reduceMotion();
  await asks(REMOVAL);
  shell.replies(MEMBER, memberRead(MIA, { name: 'Mia Maier' }));
  await sends(shell, memberFrame('member.updated', MIA));
  await screen.findByRole('alertdialog', { name: 'Remove Mia Maier from Acme?' });

  await sends(shell, memberFrame('member.left', MIA));

  expect(screen.queryByText('member@example.com')).toBeNull();
  expect(question('Remove Mia Maier from Acme?')).toBeDefined();
});

test('members_022_what_a_question_that_went_asked_for_is_under_way_in_the_row_and_isnt_asked_again', async () => {
  for (const [title, operation, member, failed] of [
    [REMOVAL, REMOVE, MIA, "Couldn't remove the member"],
    [HANDS_OVER, TRANSFER, ADAM, "Couldn't transfer ownership"],
  ] as const) {
    const shell = await confirms(title, { kind: 'waits' });
    shell.replies(BY_ID, workspaceRead(acmeAs('member')), workspaceRead(acmeAs('owner')));
    await sends(shell, workspaceUpdated(ACME.id));
    await isGone(title);

    await sends(shell, workspaceUpdated(ACME.id));

    expectWorking(actionsButtonOf(member) as HTMLElement, true);
    expectDisabled(roleButtonOf(member) as HTMLElement, true);
    expect(within(rowOf(member) as HTMLElement).getAllByRole('status', { hidden: true })).toHaveLength(1);
    await userEvent.click(actionsButtonOf(member) as HTMLElement);
    expect(screen.queryByRole('menu')).toBeNull();
    const other = member === MIA ? ADAM : MIA;
    expectWorking(actionsButtonOf(other) as HTMLElement, false);
    expectDisabled(roleButtonOf(other) as HTMLElement, false);
    await act(async () => shell.answerWaiting(operation, INTERNAL_ERROR));
    expect(toastOf(failed)).toBeDefined();
    expectWorking(actionsButtonOf(member) as HTMLElement, false);
    expectDisabled(roleButtonOf(member) as HTMLElement, false);
    await closesTheToasts();
    undrawAndRemoveStandInShell();
  }
});

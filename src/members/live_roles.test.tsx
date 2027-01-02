import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import {
  ADAM,
  acmeAs,
  choose,
  field,
  MEMBER,
  MEMBERS,
  MIA,
  managed,
  memberRead,
  membersOf,
  membersOfThree,
  membersPage,
  membersRead,
  namesAndRoles,
  namesNow,
  namesShown,
  OLIVIA,
  readOf,
  roleButtonOf,
  roleChanged,
  rowOf,
  rowsShown,
  SECOND,
  searchFor,
  sends,
  transferredTo,
  ZOE,
} from '../../tests/window/members';
import { reduceMotion } from '../../tests/window/system';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';
import type { Member } from '../contract';

test('members_012_a_row_shows_the_role_that_a_frame_gives_at_once_with_no_read', async () => {
  const shell = await membersOfThree();

  await sends(shell, roleChanged(MIA, 'admin'));

  expect(await namesAndRoles(3)).toEqual([
    ['Mia Member', 'Admin'],
    ['Adam Admin', 'Admin'],
    ['Olivia OwnerYou', 'Owner'],
  ]);
  expect(
    within(rowOf(MIA) as HTMLElement)
      .getByText('Admin')
      .classList.contains('motion-fade-in'),
  ).toBe(true);
  expect(
    within(rowOf(ADAM) as HTMLElement)
      .getByText('Admin')
      .classList.contains('motion-fade-in'),
  ).toBe(false);
  expect(rowOf(MIA)?.className).not.toMatch(/motion-row/);
  expect(shell.requestsOf(MEMBER)).toEqual([]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
});

test('members_012_a_transfer_shows_the_new_owner_and_the_one_before_as_an_admin', async () => {
  const shell = await membersOfThree();

  await sends(shell, transferredTo(ADAM, OLIVIA));

  expect((await rowsShown(3)).map(([, , role]) => role)).toEqual(['Member', 'Owner', 'Admin']);
  expect(shell.requestsOf(MEMBER)).toEqual([]);
});

test('members_012_a_role_fades_in_also_where_its_menu_goes_as_it_changes_and_not_where_the_menu_comes_or_goes_alone', async () => {
  const shell = await managed([MIA, ADAM]);
  const fades = (member: Member, role: string): boolean =>
    within(rowOf(member) as HTMLElement)
      .getByText(role)
      .classList.contains('motion-fade-in');

  await sends(shell, roleChanged(MIA, 'admin'));

  expect([roleButtonOf(MIA) === null, fades(MIA, 'Admin')]).toEqual([false, true]);
  for (const role of ['admin', 'owner'] as const) {
    shell.replies(BY_ID, workspaceRead(acmeAs(role)));
    await sends(shell, workspaceUpdated(ACME.id));
    expect([roleButtonOf(MIA) === null, fades(MIA, 'Admin')]).toEqual([role === 'admin', false]);
  }
  await sends(shell, transferredTo(ADAM, OLIVIA));
  expect([roleButtonOf(ADAM) === null, fades(ADAM, 'Owner'), fades(MIA, 'Admin')]).toEqual([
    true,
    true,
    false,
  ]);
});

test('members_012_where_the_filter_chose_a_role_the_row_of_a_member_who_holds_it_no_more_goes', async () => {
  const shell = await membersOfThree(membersRead(MIA));
  await choose('Member');
  await namesShown(1);
  reduceMotion();

  await sends(shell, roleChanged(MIA, 'admin'));

  expect(await screen.findByText('Nothing matches this filter')).toBeDefined();
  expect(shell.requestsOf(MEMBER)).toEqual([]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(2);
});

test('members_012_where_the_filter_chose_a_role_a_member_who_comes_to_hold_it_is_read_and_their_row_comes', async () => {
  const shell = await membersOfThree(membersRead(ADAM));
  await choose('Admin');
  await namesShown(1);
  shell.replies(MEMBER, memberRead(MIA, { role: 'admin' }));

  await sends(shell, roleChanged(MIA, 'admin'));

  await waitFor(() => expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']));
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(MIA)]);
});

test('members_012_where_the_filter_chose_a_role_the_row_of_the_last_member_goes_and_comes_back_with_their_role', async () => {
  const mia: Member = { ...MIA, role: 'admin' };
  const shell = await membersOf([mia, ADAM], membersPage(SECOND, mia, ADAM));
  await choose('Admin');
  await screen.findByRole('button', { name: 'Load more' });
  reduceMotion();
  shell.replies(MEMBER, { kind: 'waits' }, { kind: 'waits' });

  await sends(shell, roleChanged(ADAM, 'member'));
  expect(namesNow()).toEqual(['Mia Member']);
  await sends(shell, roleChanged(ADAM, 'admin'));
  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM)));
  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']);

  // Once more, where what was read of him before says nothing until he is read again.
  await sends(shell, roleChanged(ADAM, 'member'), roleChanged(ADAM, 'admin'));
  expect(namesNow()).toEqual(['Mia Member']);
  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM, { name: 'Ada King' })));
  expect(namesNow()).toEqual(['Mia Member', 'Ada King']);
});

test('members_012_a_member_who_comes_to_hold_the_role_of_the_filter_stands_among_the_rows_of_two_pages', async () => {
  const mia: Member = { ...MIA, role: 'admin' };
  const between: Member = { ...OLIVIA, role: 'admin' };
  const shell = await membersOfThree(membersPage(SECOND, mia), membersRead(ADAM));
  await choose('Admin');
  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']));
  shell.replies(MEMBER, memberRead(between, { joined_at: '2026-04-20T10:00:00Z' }));

  await sends(shell, roleChanged(OLIVIA, 'admin'));

  await waitFor(() => expect(namesNow()).toEqual(['Mia Member', 'Olivia OwnerYou', 'Adam Admin']));
});

test('members_012_where_the_filter_chose_a_role_a_member_who_is_given_it_and_whom_a_row_shows_is_not_read', async () => {
  const shell = await membersOfThree(membersRead(ADAM));
  await choose('Admin');
  await namesShown(1);

  await sends(shell, roleChanged(ADAM, 'admin'));

  expect(namesNow()).toEqual(['Adam Admin']);
  expect(shell.requestsOf(MEMBER)).toEqual([]);
});

test('members_012_where_the_filter_chose_owner_a_transfer_has_the_row_of_the_one_before_go_and_the_new_owners_come', async () => {
  const shell = await membersOfThree(membersRead(OLIVIA));
  await choose('Owner');
  await namesShown(1);
  reduceMotion();
  shell.replies(MEMBER, memberRead(ADAM, { role: 'owner' }));

  await sends(shell, transferredTo(ADAM, OLIVIA));

  await waitFor(() => expect(namesNow()).toEqual(['Adam Admin']));
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(ADAM)]);
});

test('members_012_where_the_filter_chose_admin_a_transfer_has_the_new_owners_row_go_and_that_of_the_one_before_come', async () => {
  const shell = await membersOfThree(membersRead(ADAM));
  await choose('Admin');
  await namesShown(1);
  reduceMotion();
  shell.replies(MEMBER, memberRead(OLIVIA, { role: 'admin' }));

  await sends(shell, transferredTo(ADAM, OLIVIA));

  await waitFor(() => expect(namesNow()).toEqual(['Olivia OwnerYou']));
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(OLIVIA)]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(2);
});

test('members_012_a_role_of_a_member_whom_no_row_shows_changes_nothing_and_reads_nothing', async () => {
  const shell = await membersOfThree();

  await sends(shell, roleChanged(ZOE, 'admin'));

  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
  expect(shell.requestsOf(MEMBER)).toEqual([]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
});

test('shell_161_the_focus_of_a_members_row_goes_to_the_search_field_as_the_last_row_goes', async () => {
  const shell = await membersOf([MIA, ADAM], membersRead(ADAM));
  await choose('Admin');
  await waitFor(() => expect(namesNow()).toEqual(['Adam Admin']));
  reduceMotion();
  act(() => rowOf(ADAM)?.focus());

  await sends(shell, roleChanged(ADAM, 'member'));

  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('shell_161_the_focus_of_a_members_row_goes_to_the_search_field_as_a_note_takes_the_rows_place', async () => {
  const shell = await membersOf([MIA, ADAM]);
  shell.replies(MEMBERS, { kind: 'waits' });
  await searchFor('zoe');
  act(() => rowOf(ADAM)?.focus());

  await act(async () => shell.answerWaiting(MEMBERS, INTERNAL_ERROR));

  await screen.findByText("Couldn't load the members");
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

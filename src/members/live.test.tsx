import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { FAILURES } from '../../tests/window/list';
import {
  ADAM,
  choose,
  MEMBER,
  MEMBERS,
  MIA,
  memberFrame,
  memberRead,
  memberRows,
  membersAsked,
  membersDrawnFor,
  membersOfThree,
  membersRead,
  membersWithNextPage,
  namesAndRoles,
  namesNow,
  namesShown,
  OLIVIA,
  readOf,
  roleChanged,
  rowOf,
  rowsShown,
  sends,
  transferredTo,
  ZOE,
} from '../../tests/window/members';
import { moveClock } from '../../tests/window/page';
import { AVATAR_PATH, pictureBytes, pictureShownIn } from '../../tests/window/pictures';
import { opened, signedIn } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { ACME, SIDE_PROJECT } from '../../tests/window/workspaces';
import type { Frame, Member } from '../contract';

afterEach(() => {
  vi.useRealTimers();
  undrawAndRemoveStandInShell();
});

/** The answer that says that the workspace holds no such member. */
const NO_SUCH = { kind: 'refusal', status: 404, code: 'workspaces.member_not_found' } as const;

/** `member` by their ID in capitals. */
function inCapitals(member: Member): Member {
  return { ...member, user_id: member.user_id.toUpperCase() };
}

test('members_010_a_member_who_joins_is_read_and_their_row_comes_over_those_who_joined_before', async () => {
  const shell = await membersOfThree();
  shell.replies(MEMBER, memberRead(ZOE));
  vi.useFakeTimers();

  await sends(shell, memberFrame('member.joined', ZOE));

  expect(namesNow()).toEqual(['Zoe Novak', 'Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(ZOE)]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
  expect(rowOf(MIA)?.className).not.toMatch(/motion-row/);
  moveClock(399);
  expect(rowOf(ZOE)?.classList.contains('motion-row-in')).toBe(true);
  moveClock(1);
  expect(rowOf(ZOE)?.className).not.toMatch(/motion-row/);
});

test('members_010_a_row_comes_where_the_day_that_they_joined_places_it_and_not_under_the_last_row_while_there_is_a_next_page', async () => {
  const between = { ...ZOE, joined_at: '2026-04-20T10:00:00Z' };
  const oldest = { ...ZOE, joined_at: '2026-01-01T10:00:00Z' };
  const shell = await membersOfThree();
  shell.replies(MEMBER, memberRead(between), memberRead(oldest));
  await sends(shell, memberFrame('member.joined', ZOE));
  await waitFor(() =>
    expect(namesNow()).toEqual(['Mia Member', 'Zoe Novak', 'Adam Admin', 'Olivia OwnerYou']),
  );

  // The same person, who left and joined again.
  await sends(shell, memberFrame('member.joined', ZOE));
  await waitFor(() =>
    expect(namesNow()).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou', 'Zoe Novak']),
  );
  undrawAndRemoveStandInShell();

  const paged = await membersWithNextPage([MIA, ADAM], membersRead(OLIVIA, oldest));
  paged.replies(MEMBER, memberRead(oldest));
  await sends(paged, memberFrame('member.joined', ZOE));
  await settled();
  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']);
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await waitFor(() =>
    expect(namesNow()).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou', 'Zoe Novak']),
  );
});

test('members_010_a_row_comes_over_that_of_a_member_who_joined_at_the_same_time', async () => {
  const shell = await membersOfThree();
  shell.replies(MEMBER, memberRead(ZOE, { joined_at: ADAM.joined_at }));

  await sends(shell, memberFrame('member.joined', ZOE));

  await waitFor(() =>
    expect(namesNow()).toEqual(['Mia Member', 'Zoe Novak', 'Adam Admin', 'Olivia OwnerYou']),
  );
});

test('members_010_where_the_filter_chose_a_role_a_member_who_joins_shows_only_with_that_role', async () => {
  const shell = await membersOfThree(membersRead(ADAM));
  await choose('Admin');
  await namesShown(1);
  shell.replies(MEMBER, memberRead(ZOE), memberRead(ZOE, { role: 'admin' }));

  await sends(shell, memberFrame('member.joined', ZOE));
  await settled();
  expect(namesNow()).toEqual(['Adam Admin']);
  await sends(shell, memberFrame('member.joined', ZOE));

  await waitFor(() => expect(namesNow()).toEqual(['Zoe Novak', 'Adam Admin']));
});

test('members_010_where_the_read_of_a_member_who_joined_fails_the_list_stays_as_it_was', async () => {
  const shell = await membersOfThree();
  for (const [index, failure] of [...FAILURES, NO_SUCH].entries()) {
    shell.replies(MEMBER, failure);
    await sends(shell, memberFrame('member.joined', ZOE));
    await waitFor(() => expect(shell.requestsOf(MEMBER)).toHaveLength(index + 1));
    await settled();

    expect(namesNow()).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  }
});

test('members_010_where_the_read_of_a_member_who_joined_says_that_there_is_none_a_row_that_shows_them_goes', async () => {
  const shell = await membersOfThree();
  reduceMotion();
  shell.replies(MEMBER, NO_SUCH);

  await sends(shell, memberFrame('member.joined', ADAM));

  await waitFor(() => expect(namesNow()).toEqual(['Mia Member', 'Olivia OwnerYou']));
});

test('members_010_down_to_the_end_of_the_pages_read_a_row_comes_also_where_the_last_rows_went', async () => {
  const shell = await membersWithNextPage([MIA, ADAM]);
  reduceMotion();
  const under = { ...ZOE, joined_at: '2026-04-10T10:00:00Z' };
  shell.replies(MEMBER, memberRead(under), memberRead(ZOE));

  await sends(shell, memberFrame('member.left', ADAM), memberFrame('member.joined', ZOE));
  await waitFor(() => expect(namesNow()).toEqual(['Mia Member', 'Zoe Novak']));
  await sends(shell, memberFrame('member.left', ZOE), memberFrame('member.left', MIA));
  expect(namesNow()).toEqual([]);
  await sends(shell, memberFrame('member.joined', ZOE));

  await waitFor(() => expect(namesNow()).toEqual(['Zoe Novak']));
});

test('members_011_the_row_of_a_member_who_left_or_was_removed_goes_once_it_has_faded_with_no_read', async () => {
  const shell = await membersOfThree();
  vi.useFakeTimers();

  await sends(shell, memberFrame('member.left', ADAM));
  expect(rowOf(ADAM)?.classList.contains('motion-row-out')).toBe(true);
  expect(rowOf(MIA)?.classList.contains('motion-row-out')).toBe(false);
  moveClock(399);
  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
  moveClock(1);
  expect(namesNow()).toEqual(['Mia Member', 'Olivia OwnerYou']);
  await sends(shell, memberFrame('member.removed', MIA));
  moveClock(400);

  expect(namesNow()).toEqual(['Olivia OwnerYou']);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
  expect(shell.requestsOf(MEMBER)).toEqual([]);
});

test('members_011_a_row_that_is_going_goes_also_where_a_next_page_comes_meanwhile', async () => {
  const shell = await membersWithNextPage([MIA, ADAM], membersRead(OLIVIA));
  vi.useFakeTimers();

  await sends(shell, memberFrame('member.left', ADAM));
  await act(async () => screen.getByRole('button', { name: 'Load more' }).click());
  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
  moveClock(400);

  expect(namesNow()).toEqual(['Mia Member', 'Olivia OwnerYou']);
});

test('members_011_a_row_fades_for_400_milliseconds_also_where_a_next_page_comes_or_more_is_said_of_the_member_meanwhile', async () => {
  const shell = await membersWithNextPage([MIA, ADAM], { kind: 'waits' });
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  vi.useFakeTimers();

  await sends(shell, memberFrame('member.left', ADAM));
  moveClock(300);
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM, OLIVIA)));
  await sends(shell, memberFrame('member.removed', ADAM));
  moveClock(99);
  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
  expect(rowOf(ADAM)?.classList.contains('motion-row-out')).toBe(true);
  moveClock(1);

  expect(namesNow()).toEqual(['Mia Member', 'Olivia OwnerYou']);
});

test('members_011_while_the_system_reduces_motion_the_row_goes_at_once', async () => {
  const shell = await membersOfThree();
  reduceMotion();

  await sends(shell, memberFrame('member.removed', ADAM));

  expect(namesNow()).toEqual(['Mia Member', 'Olivia OwnerYou']);
});

test('members_011_a_member_who_joins_again_while_their_row_goes_stays_with_the_new_row', async () => {
  const shell = await membersOfThree();
  shell.replies(MEMBER, memberRead(ADAM, { joined_at: '2026-12-22T11:00:00Z' }));
  vi.useFakeTimers();

  await sends(shell, memberFrame('member.left', ADAM));
  moveClock(100);
  await sends(shell, memberFrame('member.joined', ADAM));
  expect(namesNow()).toEqual(['Adam Admin', 'Mia Member', 'Olivia OwnerYou']);
  expect(rowOf(ADAM)?.classList.contains('motion-row-out')).toBe(false);
  moveClock(1_000);

  expect(namesNow()).toEqual(['Adam Admin', 'Mia Member', 'Olivia OwnerYou']);
  expect(rowOf(ADAM)?.className).not.toMatch(/motion-row/);
});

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

test('members_013_a_member_whose_record_changed_is_read_again_and_their_row_shows_what_it_answers', async () => {
  const shell = await membersOfThree();
  shell.answer('picture', () => pictureBytes('Ada'));
  shell.replies(
    MEMBER,
    memberRead(ADAM, { name: 'Ada King', email: 'ada@example.com', role: 'member', avatar_url: AVATAR_PATH }),
  );

  await sends(shell, memberFrame('member.updated', ADAM));

  await waitFor(() => expect(namesNow()).toEqual(['Mia Member', 'Ada King', 'Olivia OwnerYou']));
  expect((await rowsShown(3))[1]?.slice(0, 3)).toEqual(['Ada King', 'ada@example.com', 'Member']);
  await waitFor(() => expect(pictureShownIn(memberRows()[1])).toMatch(/^blob:/));
  expect(screen.getByText('Ada King').classList.contains('motion-fade-in')).toBe(true);
  expect(screen.getByText('ada@example.com').classList.contains('motion-fade-in')).toBe(true);
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(ADAM)]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
});

test('members_013_the_record_of_a_member_whom_no_row_shows_is_not_read', async () => {
  const shell = await membersOfThree();

  await sends(shell, memberFrame('member.updated', ZOE));
  await settled();

  expect(shell.requestsOf(MEMBER)).toEqual([]);
});

test('members_013_where_there_is_no_such_member_their_row_goes_and_after_another_failure_it_stays', async () => {
  const shell = await membersOfThree();
  // A row that goes would else still show while it fades.
  reduceMotion();
  for (const [index, failure] of FAILURES.entries()) {
    shell.replies(MEMBER, failure);
    await sends(shell, memberFrame('member.updated', ADAM));
    await waitFor(() => expect(shell.requestsOf(MEMBER)).toHaveLength(index + 1));
    await settled();
    expect(namesNow()).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
  }
  shell.replies(MEMBER, NO_SUCH);

  await sends(shell, memberFrame('member.updated', ADAM));

  await waitFor(() => expect(namesNow()).toEqual(['Mia Member', 'Olivia OwnerYou']));
});

test('members_013_frames_during_a_read_of_a_member_have_them_read_once_more_and_its_answer_is_dropped', async () => {
  const shell = await membersOfThree();
  shell.replies(MEMBER, { kind: 'waits' }, { kind: 'waits' });
  await sends(shell, memberFrame('member.updated', ADAM));
  await sends(shell, memberFrame('member.updated', ADAM));
  await sends(shell, memberFrame('member.updated', ADAM));
  expect(shell.requestsOf(MEMBER)).toHaveLength(1);

  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM, { name: 'Ada First' })));
  expect(shell.requestsOf(MEMBER)).toHaveLength(2);
  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM, { name: 'Ada Second' })));

  expect(namesNow()).toEqual(['Mia Member', 'Ada Second', 'Olivia OwnerYou']);
  expect(shell.requestsOf(MEMBER)).toHaveLength(2);
});

test('members_013_what_a_frame_says_during_a_read_of_a_member_holds_over_its_answer', async () => {
  const shell = await membersOfThree();
  reduceMotion();
  shell.replies(MEMBER, { kind: 'waits' }, { kind: 'waits' });
  await sends(shell, memberFrame('member.updated', ADAM));
  await sends(shell, memberFrame('member.updated', MIA));
  await sends(shell, roleChanged(ADAM, 'member'));
  await sends(shell, memberFrame('member.removed', MIA));

  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM, { name: 'Ada King' })));
  await act(async () => shell.answerWaiting(MEMBER, memberRead(MIA)));

  expect(await namesAndRoles(2)).toEqual([
    ['Ada King', 'Member'],
    ['Olivia OwnerYou', 'Owner'],
  ]);
});

test('members_015_a_replay_that_was_cut_short_has_the_first_page_read_again_and_one_that_wasnt_reads_nothing', async () => {
  const shell = await membersOfThree(membersRead(ZOE, OLIVIA));

  await sends(shell, opened(false));
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
  await sends(shell, opened(true));

  await waitFor(() => expect(namesNow()).toEqual(['Zoe Novak', 'Olivia OwnerYou']));
  expect(shell.requestsOf(MEMBERS)).toEqual([membersAsked(), membersAsked()]);
});

test('members_017_a_frame_of_another_workspace_changes_nothing_and_one_of_the_open_one_does_whatever_the_case_of_its_ids', async () => {
  const shell = await membersOfThree();
  reduceMotion();
  const elsewhere: Frame[] = [
    memberFrame('member.joined', ZOE, SIDE_PROJECT.id),
    memberFrame('member.left', ADAM, SIDE_PROJECT.id),
    memberFrame('member.removed', ADAM, SIDE_PROJECT.id),
    memberFrame('member.updated', ADAM, SIDE_PROJECT.id),
    roleChanged(ADAM, 'member', SIDE_PROJECT.id),
    transferredTo(ADAM, OLIVIA, SIDE_PROJECT.id),
  ];
  for (const frame of elsewhere) {
    await sends(shell, frame);
  }
  await settled();
  expect((await rowsShown(3)).map(([, , role]) => role)).toEqual(['Member', 'Admin', 'Owner']);
  expect(shell.requestsOf(MEMBER)).toEqual([]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
  // The same members in Acme, by IDs in capitals.
  const [adam, mia, olivia] = [ADAM, MIA, OLIVIA].map(inCapitals) as [Member, Member, Member];
  const acme = ACME.id.toUpperCase();
  shell.replies(MEMBER, memberRead(MIA, { name: 'Mia King' }));

  await sends(shell, memberFrame('member.updated', mia, acme), roleChanged(mia, 'admin', acme));
  await sends(shell, transferredTo(adam, olivia, acme));
  expect(await namesAndRoles(3)).toEqual([
    ['Mia King', 'Admin'],
    ['Adam Admin', 'Owner'],
    ['Olivia OwnerYou', 'Admin'],
  ]);
  await sends(shell, memberFrame('member.left', adam, acme), memberFrame('member.removed', mia, acme));

  expect(namesNow()).toEqual(['Olivia OwnerYou']);
});

test('members_017_the_ids_that_the_page_holds_in_capitals_are_those_of_the_frames_and_the_session_in_small_letters', async () => {
  const [adam, mia] = [ADAM, MIA].map(inCapitals) as [Member, Member];
  const session = { ...signedIn, session: { ...signedIn.session, user_id: mia.user_id } };
  const workspace = { ...ACME, id: ACME.id.toUpperCase() };
  const shell = await membersDrawnFor({ workspace, session }, membersRead(MIA, adam));
  expect(await namesShown(2)).toEqual(['Mia MemberYou', 'Adam Admin']);

  await sends(shell, roleChanged(ADAM, 'member'));
  expect(await namesAndRoles(2)).toEqual([
    ['Mia MemberYou', 'Member'],
    ['Adam Admin', 'Member'],
  ]);
  await sends(shell, memberFrame('member.left', ADAM));

  expect(rowOf(ADAM)?.classList.contains('motion-row-out')).toBe(true);
  await waitFor(() => expect(namesNow()).toEqual(['Mia MemberYou']));
});

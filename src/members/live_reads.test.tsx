import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { settled, undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ADAM,
  choose,
  MEMBER,
  MEMBERS,
  MIA,
  memberFrame,
  memberRead,
  membersDrawn,
  membersOf,
  membersOfThree,
  membersPage,
  membersRead,
  membersWithNextPage,
  NO_SUCH,
  namesAndRoles,
  namesNow,
  namesShown,
  OLIVIA,
  readOf,
  roleChanged,
  rowOf,
  SECOND,
  sends,
  transferredTo,
  ZOE,
} from '../../tests/window/members';
import { moveClock } from '../../tests/window/page';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import type { Member } from '../contract';

afterEach(() => {
  vi.useRealTimers();
  undrawAndRemoveStandInShell();
});

test('members_016_what_the_frames_say_while_the_first_page_is_read_holds_over_its_answer', async () => {
  const shell = await membersDrawn({ kind: 'waits' });
  shell.replies(MEMBER, memberRead(ZOE), memberRead(OLIVIA, { name: 'Olivia King' }));

  await sends(
    shell,
    memberFrame('member.left', ADAM),
    roleChanged(MIA, 'admin'),
    memberFrame('member.joined', ZOE),
    memberFrame('member.updated', OLIVIA),
  );
  // The page as it was before the frames.
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(MIA, ADAM, OLIVIA)));

  expect(await namesAndRoles(3)).toEqual([
    ['Zoe Novak', 'Member'],
    ['Mia Member', 'Admin'],
    ['Olivia KingYou', 'Owner'],
  ]);
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(ZOE), readOf(OLIVIA)]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
});

test('members_016_a_member_who_joined_and_got_a_role_while_the_first_page_is_read_shows_with_that_role', async () => {
  const shell = await membersDrawn({ kind: 'waits' });
  shell.replies(MEMBER, memberRead(ZOE));

  await sends(shell, memberFrame('member.joined', ZOE), roleChanged(ZOE, 'admin'));
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(MIA)));

  expect(await namesAndRoles(2)).toEqual([
    ['Zoe Novak', 'Admin'],
    ['Mia Member', 'Member'],
  ]);
});

test('members_013_a_frame_during_the_first_read_of_a_member_who_joined_has_them_read_once_more', async () => {
  const shell = await membersOf([MIA]);
  shell.replies(MEMBER, { kind: 'waits' }, memberRead(ZOE, { name: 'Zoe King' }));

  await sends(shell, memberFrame('member.joined', ZOE), memberFrame('member.updated', ZOE));
  await act(async () => shell.answerWaiting(MEMBER, memberRead(ZOE)));

  expect(await namesShown(2)).toEqual(['Zoe King', 'Mia Member']);
  expect(shell.requestsOf(MEMBER)).toHaveLength(2);
});

test('members_016_a_read_of_a_member_changes_nothing_of_a_page_that_was_asked_for_after_it_whichever_answers_first', async () => {
  const queen = membersRead({ ...ADAM, name: 'Ada Queen' });
  const king = memberRead(ADAM, { name: 'Ada King' });
  for (const memberFirst of [true, false]) {
    const shell = await membersOf([ADAM], { kind: 'waits' });
    shell.replies(MEMBER, { kind: 'waits' });
    await sends(shell, memberFrame('member.updated', ADAM), opened(true));

    if (memberFirst) {
      await act(async () => shell.answerWaiting(MEMBER, king));
      expect(await namesShown(1)).toEqual(['Ada King']);
    }
    await act(async () => shell.answerWaiting(MEMBERS, queen));
    if (!memberFirst) {
      await act(async () => shell.answerWaiting(MEMBER, king));
    }

    expect(await namesShown(1)).toEqual(['Ada Queen']);
    undrawAndRemoveStandInShell();
  }
});

test('members_016_a_member_whom_a_page_doesnt_hold_doesnt_come_by_a_read_of_them_that_was_sent_before_it', async () => {
  const shell = await membersOf([MIA], membersRead(MIA, ADAM));
  shell.replies(MEMBER, { kind: 'waits' });
  await sends(shell, memberFrame('member.joined', ZOE), opened(true));
  await namesShown(2);

  await act(async () => shell.answerWaiting(MEMBER, memberRead(ZOE)));

  expect(await namesShown(2)).toEqual(['Mia Member', 'Adam Admin']);
});

test('members_016_a_role_that_a_frame_gave_before_a_page_was_asked_for_doesnt_come_back_as_a_read_of_the_member_ends', async () => {
  const shell = await membersOf([ADAM], membersRead(ADAM));
  shell.replies(MEMBER, { kind: 'waits' });
  await sends(shell, memberFrame('member.updated', ADAM), roleChanged(ADAM, 'member'));
  expect(await namesAndRoles(1)).toEqual([['Adam Admin', 'Member']]);
  await sends(shell, opened(true));
  expect(await namesAndRoles(1)).toEqual([['Adam Admin', 'Admin']]);

  await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM)));

  expect(await namesAndRoles(1)).toEqual([['Adam Admin', 'Admin']]);
});

test('members_016_a_member_whom_a_page_holds_stays_where_a_read_of_them_sent_before_it_says_that_there_is_none', async () => {
  const shell = await membersOf([ADAM], membersRead(ADAM));
  shell.replies(MEMBER, { kind: 'waits' });
  reduceMotion();
  await sends(shell, memberFrame('member.updated', ADAM), opened(true));

  await act(async () => shell.answerWaiting(MEMBER, NO_SUCH));

  expect(await namesShown(1)).toEqual(['Adam Admin']);
});

test('members_016_where_two_pages_hold_a_member_their_row_shows_what_the_later_one_does', async () => {
  const shell = await membersWithNextPage([MIA, ADAM], membersRead({ ...ADAM, name: 'Ada Queen' }, OLIVIA));
  shell.replies(MEMBER, memberRead(ADAM, { name: 'Ada King' }));
  await sends(shell, memberFrame('member.updated', ADAM), roleChanged(ADAM, 'member'));
  expect(await namesAndRoles(2)).toEqual([
    ['Mia Member', 'Member'],
    ['Ada King', 'Member'],
  ]);

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  expect(await namesAndRoles(3)).toEqual([
    ['Mia Member', 'Member'],
    ['Ada Queen', 'Admin'],
    ['Olivia OwnerYou', 'Owner'],
  ]);
});

test('members_016_a_member_who_joined_as_the_last_of_a_page_did_shows_as_the_next_page_holds_them', async () => {
  const zoe: Member = { ...ZOE, joined_at: ADAM.joined_at };
  const shell = await membersDrawn({ kind: 'waits' }, membersRead({ ...zoe, name: 'Zoe Queen' }, OLIVIA));
  shell.replies(MEMBER, memberRead(zoe));
  await sends(shell, memberFrame('member.joined', ZOE));
  await act(async () => shell.answerWaiting(MEMBERS, membersPage(SECOND, MIA, ADAM)));
  expect(await namesShown(3)).toEqual(['Mia Member', 'Zoe Novak', 'Adam Admin']);

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  expect(await namesShown(4)).toEqual(['Mia Member', 'Zoe Queen', 'Adam Admin', 'Olivia OwnerYou']);
});

test('members_016_a_member_who_left_and_joined_again_stands_where_that_has_them_whichever_answers_first', async () => {
  const again = memberRead(ADAM, { joined_at: '2026-12-22T10:00:00Z' });
  for (const memberFirst of [true, false]) {
    const shell = await membersDrawn({ kind: 'waits' });
    shell.replies(MEMBER, { kind: 'waits' });
    await sends(shell, memberFrame('member.left', ADAM), memberFrame('member.joined', ADAM));

    if (memberFirst) {
      await act(async () => shell.answerWaiting(MEMBER, again));
    }
    await act(async () => shell.answerWaiting(MEMBERS, membersRead(MIA, ADAM, OLIVIA)));
    if (!memberFirst) {
      await act(async () => shell.answerWaiting(MEMBER, again));
    }

    expect(await namesShown(3)).toEqual(['Adam Admin', 'Mia Member', 'Olivia OwnerYou']);
    undrawAndRemoveStandInShell();
  }
});

test('members_016_a_member_whose_row_was_going_and_who_comes_to_hold_the_role_of_the_next_filter_stays', async () => {
  const shell = await membersOfThree(membersRead(MIA), { kind: 'waits' });
  await choose('Member');
  await namesShown(1);
  await choose('Admin');
  shell.replies(MEMBER, memberRead(MIA, { role: 'admin' }));
  vi.useFakeTimers();
  await sends(shell, roleChanged(MIA, 'admin'));
  expect(rowOf(MIA)?.classList.contains('motion-row-out')).toBe(true);

  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM)));

  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']);
  expect(rowOf(MIA)?.className).not.toMatch(/motion-row-out/);
  moveClock(400);
  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']);
});

test('members_016_a_member_who_was_removed_and_the_roles_of_a_transfer_hold_over_a_page_that_was_asked_for_before', async () => {
  const shell = await membersDrawn({ kind: 'waits' });

  await sends(shell, memberFrame('member.removed', MIA), transferredTo(ADAM, OLIVIA));
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(MIA, ADAM, OLIVIA)));

  expect(await namesAndRoles(2)).toEqual([
    ['Adam Admin', 'Owner'],
    ['Olivia OwnerYou', 'Admin'],
  ]);
});

test('members_016_while_the_note_shows_and_a_page_is_read_a_frame_has_the_member_read_whom_its_answer_then_shows', async () => {
  const shell = await membersDrawn(INTERNAL_ERROR, { kind: 'waits' });
  await screen.findByText("Couldn't load the members");
  await choose('Member');
  expect(screen.getByText("Couldn't load the members")).toBeDefined();
  shell.replies(MEMBER, memberRead(ZOE));

  await sends(shell, memberFrame('member.joined', ZOE));
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(ZOE)]);
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(MIA)));

  expect(await namesShown(2)).toEqual(['Zoe Novak', 'Mia Member']);
});

test('members_016_a_role_that_a_frame_gave_while_a_page_is_read_holds_also_where_a_read_of_the_member_after_it_fails', async () => {
  const shell = await membersDrawn({ kind: 'waits' });
  shell.replies(MEMBER, INTERNAL_ERROR);

  await sends(shell, roleChanged(MIA, 'admin'), memberFrame('member.updated', MIA));
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(MIA)]);
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(MIA)));

  expect(await namesAndRoles(1)).toEqual([['Mia Member', 'Admin']]);
});

test('members_016_an_answer_to_a_read_sent_after_a_frame_holds_over_what_the_frame_said', async () => {
  const shell = await membersOf([MIA, ADAM], membersRead(MIA), membersRead(MIA, ADAM));
  reduceMotion();
  await sends(shell, roleChanged(MIA, 'admin'), memberFrame('member.left', ADAM));
  expect(await namesAndRoles(1)).toEqual([['Mia Member', 'Admin']]);

  // Each change was undone since, by frames that the page has yet to take.
  await choose('Member');
  expect(await namesAndRoles(1)).toEqual([['Mia Member', 'Member']]);
  await choose('All');

  expect(await namesAndRoles(2)).toEqual([
    ['Mia Member', 'Member'],
    ['Adam Admin', 'Admin'],
  ]);
});

test('members_016_a_role_that_a_frame_gives_leaves_the_rest_of_a_row_as_a_page_read_after_the_read_of_the_member_answered', async () => {
  const shell = await membersOf([ADAM], { kind: 'waits' });
  shell.replies(MEMBER, memberRead(ADAM, { name: 'Ada King' }));
  await sends(shell, memberFrame('member.updated', ADAM));
  expect(await namesShown(1)).toEqual(['Ada King']);

  // The name changed again while the stream was cut, and the role while the page was read, whose
  // answer holds the role before.
  await sends(shell, opened(true), roleChanged(ADAM, 'member'));
  await act(async () => shell.answerWaiting(MEMBERS, membersRead({ ...ADAM, name: 'Ada Queen' })));
  expect(await namesAndRoles(1)).toEqual([['Ada Queen', 'Member']]);
  await sends(shell, roleChanged(ADAM, 'admin'));

  expect(await namesAndRoles(1)).toEqual([['Ada Queen', 'Admin']]);
  expect(shell.requestsOf(MEMBER)).toHaveLength(1);
});

test('members_016_a_member_whom_a_page_read_after_they_left_holds_stays_also_where_their_row_was_going', async () => {
  const shell = await membersOf([MIA, ADAM], membersRead(MIA, ADAM));
  vi.useFakeTimers();
  await sends(shell, memberFrame('member.left', ADAM));
  expect(rowOf(ADAM)?.classList.contains('motion-row-out')).toBe(true);

  // Adam joined again before the page was read, by a frame that the page has yet to take.
  await sends(shell, opened(true));
  expect(rowOf(ADAM)?.className).not.toMatch(/motion-row/);
  moveClock(400);

  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']);
});

test('members_011_a_first_page_that_doesnt_hold_a_member_whose_row_was_going_takes_its_place_at_once', async () => {
  const shell = await membersOf([MIA, ADAM], membersRead(MIA));
  vi.useFakeTimers();

  await sends(shell, memberFrame('member.left', ADAM), opened(true));

  expect(namesNow()).toEqual(['Mia Member']);
});

test('members_016_what_the_frames_say_while_a_next_page_is_read_holds_over_its_answer_and_the_rows_that_show', async () => {
  const shell = await membersWithNextPage([MIA], { kind: 'waits' });
  reduceMotion();
  shell.replies(MEMBER, memberRead(ZOE), memberRead(OLIVIA, { name: 'Olivia King' }));
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  await sends(
    shell,
    memberFrame('member.left', ADAM),
    memberFrame('member.joined', ZOE),
    roleChanged(MIA, 'admin'),
    memberFrame('member.updated', OLIVIA),
  );
  expect(await namesAndRoles(2)).toEqual([
    ['Zoe Novak', 'Member'],
    ['Mia Member', 'Admin'],
  ]);
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM, OLIVIA)));

  expect(await namesAndRoles(3)).toEqual([
    ['Zoe Novak', 'Member'],
    ['Mia Member', 'Admin'],
    ['Olivia KingYou', 'Owner'],
  ]);
});

test('members_016_a_member_whom_the_rows_show_and_a_next_page_holds_too_has_one_row', async () => {
  const shell = await membersWithNextPage([MIA, ADAM], membersRead(ADAM, OLIVIA));

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  expect(await namesShown(3)).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(2);
});

test('members_016_a_member_who_comes_to_hold_the_role_of_the_filter_while_its_first_page_is_read_is_read_and_shows', async () => {
  const shell = await membersOf([MIA, ADAM], { kind: 'waits' });
  shell.replies(MEMBER, memberRead(MIA, { role: 'admin' }));
  await choose('Admin');

  await sends(shell, roleChanged(MIA, 'admin'));
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM)));

  expect(await namesShown(2)).toEqual(['Mia Member', 'Adam Admin']);
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(MIA)]);
});

test('members_016_while_the_note_shows_and_no_page_is_read_a_frame_reads_nothing', async () => {
  const shell = await membersDrawn(INTERNAL_ERROR, INTERNAL_ERROR);
  await screen.findByText("Couldn't load the members");

  await sends(
    shell,
    memberFrame('member.joined', ZOE),
    memberFrame('member.updated', ADAM),
    roleChanged(ADAM, 'member'),
  );

  expect(shell.requestsOf(MEMBER)).toEqual([]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
  expect(screen.getByText("Couldn't load the members")).toBeDefined();

  // Nor does a frame that gives a member the role that the filter chose.
  await choose('Admin');
  await waitFor(() => expect(screen.queryByText('Searching')).toBeNull());
  await sends(shell, roleChanged(MIA, 'admin'));
  expect(shell.requestsOf(MEMBER)).toEqual([]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(2);
});

test('members_013_once_the_page_went_no_member_is_read_again', async () => {
  const shell = await membersOf([MIA]);
  shell.replies(MEMBER, { kind: 'waits' });
  await sends(shell, memberFrame('member.updated', MIA), memberFrame('member.updated', MIA));
  await waitFor(() => expect(shell.requestsOf(MEMBER)).toHaveLength(1));

  undraw();
  shell.answerWaiting(MEMBER, memberRead(MIA));
  await settled();

  expect(shell.requestsOf(MEMBER)).toHaveLength(1);
});

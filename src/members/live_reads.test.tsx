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
  membersPage,
  membersRead,
  namesAndRoles,
  namesNow,
  namesShown,
  OLIVIA,
  readOf,
  roleChanged,
  rowOf,
  SECOND,
  sends,
  ZOE,
} from '../../tests/window/members';
import { moveClock } from '../../tests/window/page';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';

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

test('members_016_an_answer_to_a_read_sent_after_a_frame_holds_over_what_the_frame_said', async () => {
  const shell = await membersDrawn(membersRead(MIA, ADAM), membersRead(MIA), membersRead(MIA, ADAM));
  await namesShown(2);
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
  const queen = { ...ADAM, name: 'Ada Queen' };
  const shell = await membersDrawn(membersRead(ADAM), membersRead(queen), { kind: 'waits' });
  await namesShown(1);
  shell.replies(MEMBER, memberRead(ADAM, { name: 'Ada King' }));
  await sends(shell, memberFrame('member.updated', ADAM));
  expect(await namesShown(1)).toEqual(['Ada King']);

  // The name changed again since, by a frame that came while the stream was cut.
  await sends(shell, opened(true));
  expect(await namesShown(1)).toEqual(['Ada Queen']);
  await sends(shell, roleChanged(ADAM, 'member'));
  expect(await namesAndRoles(1)).toEqual([['Ada Queen', 'Member']]);

  // The same where the frame comes while a page is read, whose answer holds the role before it.
  await sends(shell, opened(true), roleChanged(ADAM, 'member'));
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(queen)));
  expect(await namesAndRoles(1)).toEqual([['Ada Queen', 'Member']]);
  expect(shell.requestsOf(MEMBER)).toHaveLength(1);
});

test('members_016_a_member_whom_a_page_read_after_they_left_holds_stays_also_where_their_row_was_going', async () => {
  const shell = await membersDrawn(membersRead(MIA, ADAM), membersRead(MIA, ADAM));
  await namesShown(2);
  vi.useFakeTimers();
  await sends(shell, memberFrame('member.left', ADAM));
  expect(rowOf(ADAM)?.classList.contains('motion-row-out')).toBe(true);

  // Adam joined again before the page was read, by a frame that the page has yet to take.
  await sends(shell, opened(true));
  expect(rowOf(ADAM)?.className).not.toMatch(/motion-row/);
  moveClock(400);

  expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']);
});

test('members_016_what_the_frames_say_while_a_next_page_is_read_holds_over_its_answer_and_the_rows_that_show', async () => {
  const shell = await membersDrawn(membersPage(SECOND, MIA), { kind: 'waits' });
  await namesShown(1);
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
  const shell = await membersDrawn(membersPage(SECOND, MIA, ADAM), membersRead(ADAM, OLIVIA));
  await namesShown(2);

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  expect(await namesShown(3)).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(2);
});

test('members_016_a_member_who_comes_to_hold_the_role_of_the_filter_while_its_first_page_is_read_is_read_and_shows', async () => {
  const shell = await membersDrawn(membersRead(MIA, ADAM), { kind: 'waits' });
  await namesShown(2);
  shell.replies(MEMBER, memberRead(MIA, { role: 'admin' }));
  await choose('Admin');

  await sends(shell, roleChanged(MIA, 'admin'));
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM)));

  expect(await namesShown(2)).toEqual(['Mia Member', 'Adam Admin']);
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(MIA)]);
});

test('members_016_while_the_note_shows_and_no_page_is_read_a_frame_reads_nothing', async () => {
  const shell = await membersDrawn(INTERNAL_ERROR);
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
});

test('members_013_once_the_page_went_no_member_is_read_again', async () => {
  const shell = await membersDrawn(membersRead(MIA));
  await namesShown(1);
  shell.replies(MEMBER, { kind: 'waits' });
  await sends(shell, memberFrame('member.updated', MIA), memberFrame('member.updated', MIA));
  await waitFor(() => expect(shell.requestsOf(MEMBER)).toHaveLength(1));

  undraw();
  shell.answerWaiting(MEMBER, memberRead(MIA));
  await settled();

  expect(shell.requestsOf(MEMBER)).toHaveLength(1);
});

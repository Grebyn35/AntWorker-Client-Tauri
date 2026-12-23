import { waitFor } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { typeInWhileTheSearchWaits } from '../../tests/window/list';
import {
  ADAM,
  choose,
  field,
  MEMBER,
  MEMBERS,
  MIA,
  memberFrame,
  memberRead,
  membersAsked,
  membersOfThree,
  membersRead,
  namesAndRoles,
  namesNow,
  namesShown,
  roleChanged,
  searchFor,
  sends,
  ZOE,
} from '../../tests/window/members';
import { reduceMotion } from '../../tests/window/system';

afterEach(() => {
  vi.useRealTimers();
  undrawAndRemoveStandInShell();
});

test('members_014_where_a_search_holds_a_member_who_joins_or_changes_has_the_first_page_read_again_with_it', async () => {
  const shell = await membersOfThree(
    membersRead(ADAM),
    membersRead(ZOE, ADAM),
    membersRead(ADAM),
    membersRead(MIA, ADAM),
  );
  await searchFor('a');
  await namesShown(1);

  await sends(shell, memberFrame('member.joined', ZOE));
  await waitFor(() => expect(namesNow()).toEqual(['Zoe Novak', 'Adam Admin']));
  await sends(shell, memberFrame('member.updated', ZOE));

  await waitFor(() => expect(namesNow()).toEqual(['Adam Admin']));
  // No row shows Mia, whose name the search found no more until it changed.
  await sends(shell, memberFrame('member.updated', MIA));

  await waitFor(() => expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']));
  expect(shell.requestsOf(MEMBERS).slice(1)).toEqual([
    membersAsked({ search: 'a' }),
    membersAsked({ search: 'a' }),
    membersAsked({ search: 'a' }),
    membersAsked({ search: 'a' }),
  ]);
  expect(shell.requestsOf(MEMBER)).toEqual([]);
});

test('members_014_where_a_search_holds_a_member_who_comes_to_hold_the_role_of_the_filter_has_the_first_page_read_again', async () => {
  const shell = await membersOfThree(
    membersRead(ADAM),
    membersRead(ADAM),
    membersRead({ ...MIA, role: 'admin' }, ADAM),
  );
  await searchFor('a');
  await choose('Admin');
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(3));
  await namesShown(1);

  await sends(shell, roleChanged(MIA, 'admin'));

  await waitFor(() => expect(namesNow()).toEqual(['Mia Member', 'Adam Admin']));
  expect(shell.requestsOf(MEMBERS).at(-1)).toEqual(membersAsked({ search: 'a', role: 'admin' }));
  expect(shell.requestsOf(MEMBER)).toEqual([]);
});

test('members_014_where_a_search_holds_a_row_that_shows_changes_its_role_and_goes_with_no_read', async () => {
  const shell = await membersOfThree(membersRead(MIA, ADAM));
  await searchFor('m');
  await namesShown(2);
  reduceMotion();

  await sends(shell, roleChanged(MIA, 'admin'));
  await sends(shell, memberFrame('member.left', ADAM));

  expect(await namesAndRoles(1)).toEqual([['Mia Member', 'Admin']]);
  expect(shell.requestsOf(MEMBERS)).toHaveLength(2);
  expect(shell.requestsOf(MEMBER)).toEqual([]);
});

test('members_014_a_frame_that_comes_before_the_search_was_read_has_the_first_page_read_with_the_words_of_the_field', async () => {
  const shell = await membersOfThree(membersRead(ZOE));
  await typeInWhileTheSearchWaits(field(), 'z');

  await sends(shell, memberFrame('member.joined', ZOE));

  await waitFor(() => expect(namesNow()).toEqual(['Zoe Novak']));
  expect(shell.requestsOf(MEMBERS)).toEqual([membersAsked(), membersAsked({ search: 'z' })]);
  expect(shell.requestsOf(MEMBER)).toEqual([]);
});

test('members_014_a_member_who_is_read_once_more_while_a_search_holds_enters_no_row_that_the_search_didnt_find', async () => {
  const shell = await membersOfThree(membersRead(ADAM));
  shell.replies(MEMBER, { kind: 'waits' }, memberRead(ZOE));
  await sends(shell, memberFrame('member.joined', ZOE), memberFrame('member.updated', ZOE));
  await searchFor('ada');
  await namesShown(1);

  await act(async () => shell.answerWaiting(MEMBER, memberRead(ZOE)));
  await waitFor(() => expect(shell.requestsOf(MEMBER)).toHaveLength(2));
  await settled();

  expect(namesNow()).toEqual(['Adam Admin']);
});

test('members_014_a_member_whose_read_ends_once_a_search_holds_enters_no_row_that_the_search_didnt_find', async () => {
  const shell = await membersOfThree(membersRead(ADAM));
  shell.replies(MEMBER, { kind: 'waits' });
  await sends(shell, memberFrame('member.joined', ZOE));
  await searchFor('ada');
  await namesShown(1);

  await act(async () => shell.answerWaiting(MEMBER, memberRead(ZOE)));

  expect(namesNow()).toEqual(['Adam Admin']);
});

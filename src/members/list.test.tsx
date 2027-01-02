import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { pressByKey } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { changeTheSearch, FAILURES } from '../../tests/window/list';
import {
  ADAM,
  choose,
  chosen,
  field,
  filter,
  MEMBER,
  MEMBERS,
  MIA,
  memberFrame,
  memberRead,
  memberRows,
  membersAsked,
  membersDrawn,
  membersOf,
  membersPage,
  membersRead,
  membersWithNextPage,
  namesShown,
  OLIVIA,
  rowOf,
  rowsShown,
  SECOND,
  searchFor,
  table,
} from '../../tests/window/members';
import {
  expectAccessible,
  expectNoBars,
  expectRightBeside,
  expectRightUnder,
  expectStillBars,
} from '../../tests/window/page';
import { AVATAR_PATH, pictureBytes, pictureShownIn } from '../../tests/window/pictures';
import { answersHeld } from '../../tests/window/shows_picture';
import { columnsOf, focusRowOfBars } from '../../tests/window/table';
import { followRegion } from '../components';

/** The toolbar of the page, which holds the search field and the role filter. */
function toolbar(): Element {
  return filter().parentElement as Element;
}

/** The columns of the table of the members, and of the one of the bars in its place. */
const COLUMNS = ['Name', 'Email', 'Role', 'Joined', 'Actions'];

test('members_002_the_page_shows_its_title_over_a_row_of_each_member_in_the_answers_order', async () => {
  followRegion('SE');
  const shell = await membersDrawn(membersRead(MIA, ADAM, OLIVIA));

  expect(await rowsShown(3)).toEqual([
    ['Mia Member', 'member@example.com', 'Member', '19 May 2026', ''],
    ['Adam Admin', 'admin@example.com', 'Admin', '2 Apr 2026', ''],
    ['Olivia OwnerYou', 'owner@example.com', 'Owner', '12 Mar 2026', ''],
  ]);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Members');
  expect(columnsOf(table())).toEqual(COLUMNS);
  expect(within(table()).getByText('Actions').className).toBe('sr-only');
  expect(shell.requestsOf(MEMBERS)).toEqual([membersAsked()]);
});

test('members_002_members_who_joined_at_the_same_time_show_in_the_answers_order', async () => {
  const together = { joined_at: MIA.joined_at };
  await membersDrawn(membersRead(MIA, { ...ADAM, ...together }, { ...OLIVIA, ...together }));

  expect(await namesShown(3)).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
});

test('members_017_you_stands_beside_the_persons_name_whatever_the_case_of_the_letters_of_their_id', async () => {
  await membersDrawn(membersRead(ADAM, { ...OLIVIA, user_id: OLIVIA.user_id.toUpperCase() }));

  expect(await namesShown(2)).toEqual(['Adam Admin', 'Olivia OwnerYou']);
});

test('members_003_a_row_shows_the_members_picture_once_the_window_holds_it_and_their_initials_until_then', async () => {
  const shell = await membersDrawn({ kind: 'waits' });
  const answers = answersHeld(shell);
  await act(async () => shell.answerWaiting(MEMBERS, membersRead({ ...MIA, avatar_url: AVATAR_PATH }, ADAM)));
  await namesShown(2);
  const [mia, adam] = memberRows();

  expect(pictureShownIn(mia)).toBeUndefined();
  expect(mia?.querySelector('.avatar')?.textContent).toBe('MM');
  expect(adam?.querySelector('.avatar')?.textContent).toBe('AA');
  await act(async () => answers.get(AVATAR_PATH).resolve(pictureBytes('Mia')));

  await waitFor(() => expect(pictureShownIn(mia)).toMatch(/^blob:/));
  expect(pictureShownIn(adam)).toBeUndefined();
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
});

test('members_003_a_row_shows_the_initials_where_the_window_couldnt_draw_the_picture', async () => {
  const shell = await membersDrawn({ kind: 'waits' });
  shell.answer('picture', () => Promise.reject({ kind: 'no_answer' }));
  await act(async () => shell.answerWaiting(MEMBERS, membersRead({ ...MIA, avatar_url: AVATAR_PATH })));
  await namesShown(1);
  await waitFor(() => expect(shell.inputsOf('picture')).toHaveLength(1));

  expect(pictureShownIn(memberRows()[0])).toBeUndefined();
  expect(memberRows()[0]?.querySelector('.avatar')?.textContent).toBe('MM');
});

test('members_004_while_the_first_page_is_read_three_rows_of_still_bars_stand_under_the_title_and_nothing_can_be_pressed', async () => {
  const shell = await membersDrawn({ kind: 'waits' });

  const loading = screen.getByRole('grid', { name: 'Members, loading' });
  expect(columnsOf(loading)).toEqual(COLUMNS);
  const rows = within(loading).getAllByRole('row').slice(1);
  expect(rows).toHaveLength(3);
  for (const row of rows) {
    expect(within(row).getByRole('rowheader').textContent).toBe('Loading');
    expect(within(row).getAllByRole('gridcell')).toHaveLength(4);
    expect(row.querySelectorAll('.skeleton')).toHaveLength(5);
    expectStillBars(row);
  }
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Members');
  // Over the table, one bar in the place of the search field, and one in that of the role filter.
  const place = screen.getByRole('heading', { level: 1 }).closest('main') as Element;
  expectStillBars(place);
  expect([...place.querySelectorAll('.skeleton')].filter((bar) => !loading.contains(bar))).toHaveLength(2);
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(screen.queryByRole('group', { name: 'Role' })).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  await expectAccessible(screen.getByRole('main'));
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM)));
  await namesShown(1);
  expectNoBars(screen.getByRole('main'));
  // What takes the bars' place fades in (UI-09).
  expect(toolbar().closest('.motion-fade-in')).not.toBeNull();
});

test('members_004_a_failure_of_each_kind_shows_the_note_whose_try_again_reads_the_first_page_again', async () => {
  for (const failure of FAILURES) {
    const shell = await membersDrawn(failure, membersRead(ADAM));

    const note = await screen.findByText("Couldn't load the members");
    expect(screen.queryByRole('grid')).toBeNull();
    expect(toolbar().contains(field())).toBe(true);
    expectRightUnder(note.closest('.empty-state') as Element, toolbar());
    await expectAccessible(screen.getByRole('main'));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await namesShown(1)).toEqual(['Adam Admin']);
    expect(shell.requestsOf(MEMBERS)).toEqual([membersAsked(), membersAsked()]);
    undrawAndRemoveStandInShell();
  }
});

test('members_004_a_press_of_try_again_gives_focus_to_that_of_the_note_that_shows_again_and_then_to_the_search_field', async () => {
  await membersDrawn(INTERNAL_ERROR, INTERNAL_ERROR, membersRead(ADAM));

  await pressByKey(await screen.findByRole('button', { name: 'Try again' }));
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.queryByRole('button', { name: 'Try again' })),
  );
  await userEvent.keyboard('{Enter}');

  await namesShown(1);
  expect(document.activeElement).toBe(field());
});

test('members_005_load_more_stands_under_the_rows_and_reads_the_next_page_with_the_search_and_the_role', async () => {
  const shell = await membersOf(
    [ADAM],
    membersRead(ADAM),
    membersPage(SECOND, MIA),
    membersRead({ ...ADAM, role: 'member' }),
  );
  expect(document.querySelector('.table__footer')).toBeNull();
  await searchFor('a');
  await choose('Member');
  expect(await namesShown(1)).toEqual(['Mia Member']);

  const more = screen.getByRole('button', { name: 'Load more' });
  expectRightUnder(
    more.closest('.table__footer') as Element,
    table().closest('.table__scroll-container') as Element,
  );
  await expectAccessible(screen.getByRole('main'));
  await userEvent.click(more);

  expect(await namesShown(2)).toEqual(['Mia Member', 'Adam Admin']);
  expect(shell.requestsOf(MEMBERS).at(-1)).toEqual(
    membersAsked({ search: 'a', role: 'member', cursor: SECOND }),
  );
  expect(document.querySelector('.table__footer')).toBeNull();
});

test('members_005_once_the_last_page_came_focus_goes_from_load_more_to_the_row_of_the_first_member_that_it_added', async () => {
  await membersWithNextPage([MIA], membersRead(ADAM, OLIVIA));

  await pressByKey(screen.getByRole('button', { name: 'Load more' }));

  expect(await namesShown(3)).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
  expect(document.activeElement).toBe(rowOf(ADAM));
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(rowOf(OLIVIA));
});

test('members_006_a_change_of_the_search_reads_the_first_page_with_it_and_searching_stands_beside_the_filter', async () => {
  const shell = await membersOf([MIA, ADAM], { kind: 'waits' }, membersRead(MIA, ADAM));
  expect([field().value, field().placeholder]).toEqual(['', 'Search members']);

  await searchFor('ada');

  expectRightBeside(filter(), screen.getByText('Searching').closest('[role="status"]') as Element);
  expect(await namesShown(2)).toEqual(['Mia Member', 'Adam Admin']);
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(ADAM)));
  expect(await namesShown(1)).toEqual(['Adam Admin']);
  expect(screen.queryByText('Searching')).toBeNull();
  await changeTheSearch((person) => person.clear(field()));
  expect(await namesShown(2)).toEqual(['Mia Member', 'Adam Admin']);
  expect(shell.requestsOf(MEMBERS)).toEqual([
    membersAsked(),
    membersAsked({ search: 'ada' }),
    membersAsked(),
  ]);
});

test('members_007_the_role_filter_offers_each_role_and_a_choice_reads_the_first_page_of_it_at_once', async () => {
  const shell = await membersOf(
    [MIA, ADAM, OLIVIA],
    membersRead(OLIVIA),
    membersRead(ADAM),
    membersRead(MIA),
    membersRead(MIA, ADAM, OLIVIA),
  );
  expect(
    within(filter())
      .getAllByRole('tab')
      .map((option) => option.textContent),
  ).toEqual(['All', 'Owner', 'Admin', 'Member']);
  expect(chosen()).toBe('All');
  expectRightBeside(field().closest('.search-field') as Element, filter());

  await choose('Owner');
  expect(await namesShown(1)).toEqual(['Olivia OwnerYou']);
  await choose('Admin');
  expect(chosen()).toBe('Admin');
  await waitFor(async () => expect(await namesShown(1)).toEqual(['Adam Admin']));
  await choose('Member');
  await waitFor(async () => expect(await namesShown(1)).toEqual(['Mia Member']));
  await choose('All');

  expect(await namesShown(3)).toHaveLength(3);
  expect(shell.requestsOf(MEMBERS)).toEqual([
    membersAsked(),
    membersAsked({ role: 'owner' }),
    membersAsked({ role: 'admin' }),
    membersAsked({ role: 'member' }),
    membersAsked(),
  ]);
});

test('members_007_a_press_of_the_role_that_is_chosen_reads_nothing', async () => {
  const shell = await membersOf([MIA, ADAM], membersRead(ADAM));

  await choose('All');
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
  await choose('Admin');
  await namesShown(1);
  await choose('Admin');

  expect(shell.requestsOf(MEMBERS)).toHaveLength(2);
});

test('members_008_a_search_that_finds_nobody_says_what_was_searched_for_whichever_role_is_chosen_and_clear_search_empties_the_field', async () => {
  const shell = await membersOf([ADAM], membersRead(), membersRead(), membersRead(ADAM));
  await searchFor('zoe');
  expect(await screen.findByText('No members match “zoe”')).toBeDefined();
  await choose('Admin');
  await waitFor(() => expect(shell.requestsOf(MEMBERS)).toHaveLength(3));
  await settled();

  expect(screen.getByText('No members match “zoe”')).toBeDefined();
  expect(screen.queryByText('Nothing matches this filter')).toBeNull();
  expect(screen.queryByRole('grid')).toBeNull();
  await expectAccessible(screen.getByRole('main'));
  // By its words, since the search field's own button, which shows no words, has the same name.
  await changeTheSearch((person) => person.click(screen.getByText('Clear search')));

  expect(field().value).toBe('');
  expect(document.activeElement).toBe(field());
  expect(await namesShown(1)).toEqual(['Adam Admin']);
  expect(shell.requestsOf(MEMBERS).at(-1)).toEqual(membersAsked({ role: 'admin' }));
});

test('members_008_a_role_that_nobody_has_says_so_and_clear_filter_chooses_all', async () => {
  const shell = await membersOf([MIA], membersRead(), { kind: 'waits' });

  await choose('Admin');

  expect(await screen.findByText('Nothing matches this filter')).toBeDefined();
  const line = screen.getByText('Choose another role, or clear the filter.');
  expect(line.closest('[role="status"]')?.contains(screen.getByText('Nothing matches this filter'))).toBe(
    true,
  );
  expect(screen.queryByText(/No members match/)).toBeNull();
  expect(screen.queryByRole('grid')).toBeNull();
  expectRightUnder(
    screen.getByText('Nothing matches this filter').closest('.empty-state') as Element,
    toolbar(),
  );
  await expectAccessible(screen.getByRole('main'));
  await userEvent.click(screen.getByRole('button', { name: 'Clear filter' }));

  expect(chosen()).toBe('All');
  // While the button still shows, which gives the field its focus as it goes too.
  expect(screen.getByRole('button', { name: 'Clear filter' })).toBeDefined();
  expect(document.activeElement).toBe(field());
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(MIA)));
  expect(await namesShown(1)).toEqual(['Mia Member']);
  expect(shell.requestsOf(MEMBERS).at(-1)).toEqual(membersAsked());
});

/** Waits until the table of the members shows no row, and fails unless `Load more` stands in its foot then. */
async function expectNoRowOverTheFoot(): Promise<void> {
  const more = await screen.findByRole('button', { name: 'Load more' });
  await waitFor(() => expect(memberRows()).toEqual([]));
  expect(more.closest('.table__footer')).not.toBeNull();
}

test('members_008_clear_filter_that_goes_as_a_member_of_the_role_joins_gives_the_search_field_its_focus', async () => {
  const shell = await membersOf([MIA], membersRead());
  shell.replies(MEMBER, memberRead(ADAM));
  await choose('Admin');
  const clear = await screen.findByRole('button', { name: 'Clear filter' });
  act(() => clear.focus());

  await act(async () => shell.frame(memberFrame('member.joined', ADAM)));

  expect(await namesShown(1)).toEqual(['Adam Admin']);
  expect(document.activeElement).toBe(field());
});

test('members_008_a_page_with_no_member_that_has_a_next_page_stands_as_the_table_over_its_foot', async () => {
  await membersOf([MIA], membersPage(SECOND), membersRead(ADAM));

  await choose('Admin');

  await expectNoRowOverTheFoot();
  expect(screen.queryByText('Nothing matches this filter')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  expect(await namesShown(1)).toEqual(['Adam Admin']);
});

test('members_008_where_the_next_page_which_is_the_last_holds_no_member_either_nothing_matches', async () => {
  await membersOf([MIA], membersPage(SECOND), membersRead());
  await choose('Admin');

  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));

  expect(await screen.findByText('Nothing matches this filter')).toBeDefined();
  expect(screen.queryByRole('grid')).toBeNull();
});

test('members_008_while_another_search_or_role_is_read_the_words_stay_those_of_the_read_before', async () => {
  const shell = await membersOf([ADAM], membersRead(), { kind: 'waits' });
  await searchFor('zoe');
  await screen.findByText('No members match “zoe”');

  await searchFor('y');
  expect(field().value).toBe('zoey');
  expect(screen.getByText('Searching')).toBeDefined();
  expect(screen.getByText('No members match “zoe”')).toBeDefined();
  undrawAndRemoveStandInShell();

  await membersOf([ADAM], membersRead(), { kind: 'waits' });
  await choose('Admin');
  await screen.findByText('Nothing matches this filter');

  await choose('All');
  expect(chosen()).toBe('All');
  expect(screen.getByText('Searching')).toBeDefined();
  expect(screen.getByText('Nothing matches this filter')).toBeDefined();
  expect(shell.requestsOf(MEMBERS)).toHaveLength(3);
});

test('members_008_a_search_that_finds_nobody_on_a_page_that_has_a_next_one_shows_the_table_over_its_foot', async () => {
  await membersOf([ADAM], membersPage(SECOND), membersRead());
  await searchFor('zoe');

  await expectNoRowOverTheFoot();
  expect(screen.queryByText('No members match “zoe”')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  expect(await screen.findByText('No members match “zoe”')).toBeDefined();
});

test('members_008_with_no_search_and_no_role_an_answer_of_no_member_shows_the_table_with_no_row', async () => {
  await membersDrawn(membersRead());

  expect(await screen.findByRole('grid', { name: 'Members' })).toBeDefined();
  expect(memberRows()).toEqual([]);
  expect(screen.queryByText('Nothing matches this filter')).toBeNull();
  expect(screen.queryByText(/No members match/)).toBeNull();
});

test('shell_161_the_focus_of_a_row_of_the_bars_goes_to_the_search_field_as_the_list_shows_or_a_note_does', async () => {
  for (const answer of [membersRead(MIA), INTERNAL_ERROR]) {
    const shell = await membersDrawn({ kind: 'waits' });
    await screen.findByRole('grid', { name: /loading$/ });
    focusRowOfBars();

    await act(async () => shell.answerWaiting(MEMBERS, answer));

    await waitFor(() => expect(document.activeElement).toBe(field()));
    undrawAndRemoveStandInShell();
  }
});

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { closedFading, focusComesBackTo, pressByKey } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  barsOf,
  expectAccessible,
  expectNoBars,
  expectRightUnder,
  expectStillBars,
} from '../../tests/window/page';
import {
  changeTheSearch,
  control,
  drawControl,
  FIRST_PAGE,
  field,
  focusComesBack,
  openSwitcher,
  opensMeanwhile,
  row,
  rowsShown,
  rowTiles,
  searchFor,
  searchThatFindsNone,
  switcherOf,
  switcherOfTwo,
  switcherOpened,
} from '../../tests/window/switcher';
import { ACME, ACME_LABS, SIDE_PROJECT, workspacesRead } from '../../tests/window/window_frame_reads';
import { FAILURES, LIST, shellReplying } from '../../tests/window/workspace_again';
import { NORTHWIND } from '../../tests/window/workspaces';

test('workspaces_004_a_press_opens_the_switcher_whose_focus_starts_on_its_empty_search_field', async () => {
  const { shell, switcher } = await switcherOpened(workspacesRead(ACME, SIDE_PROJECT));

  expect(document.activeElement).toBe(field());
  expect(field().value).toBe('');
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  const label = within(switcher).getByText('Workspaces').parentElement as Element;
  expectRightUnder(label, field().closest('.search-field') as Element);
  expectRightUnder(screen.getByRole('listbox', { name: 'Workspaces' }), label);
  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE]);
  expect(control().getAttribute('aria-expanded')).toBe('true');
});

test('workspaces_004_enter_and_space_on_the_control_open_the_switcher', async () => {
  for (const key of ['{Enter}', ' ']) {
    const shell = shellReplying(workspacesRead(ACME));
    await drawControl(shell);

    await pressByKey(control(), key);

    expect(await screen.findByRole('dialog', { name: 'Switch workspace' })).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_004_each_row_shows_its_names_first_letter_in_capitals_and_the_open_workspaces_row_is_chosen', async () => {
  const { switcher } = await switcherOf([NORTHWIND, ACME, SIDE_PROJECT, ACME_LABS]);

  const rows = within(switcher).getAllByRole('option');
  expect(rowTiles(switcher).map((tile) => tile?.textContent)).toEqual(['N', 'A', 'S', 'A']);
  expect(rows.map((option) => option.getAttribute('aria-selected'))).toEqual([
    'false',
    'true',
    'false',
    'false',
  ]);
  expect(
    rows.map((option) => option.querySelector('.list-box-item__indicator')?.hasAttribute('data-visible')),
  ).toEqual([false, true, false, false]);
});

test('components_016_a_typed_letter_in_the_list_moves_to_the_workspace_whose_name_starts_with_it', async () => {
  const { switcher } = await switcherOf([NORTHWIND, ACME, SIDE_PROJECT, ACME_LABS]);
  act(() => within(switcher).getByRole('option', { name: ACME.name }).focus());

  await userEvent.keyboard('s');

  expect(document.activeElement).toBe(within(switcher).getByRole('option', { name: SIDE_PROJECT.name }));
});

test('workspaces_004_where_another_workspace_opens_while_the_switcher_is_open_its_row_is_chosen', async () => {
  const { switcher } = await switcherOfTwo();
  const chosen = () =>
    within(switcher)
      .getAllByRole('option')
      .map((option) => option.getAttribute('aria-selected'));
  expect(chosen()).toEqual(['true', 'false']);

  opensMeanwhile(SIDE_PROJECT);

  expect(chosen()).toEqual(['false', 'true']);
});

test('workspaces_004_a_screen_reader_hears_the_lists_name_and_not_the_label_workspaces', async () => {
  const { switcher } = await switcherOfTwo();

  expect(within(switcher).getByRole('listbox', { name: 'Workspaces' })).toBeDefined();
  expect(within(switcher).getByText('Workspaces').closest('[aria-hidden="true"]')).not.toBeNull();
});

test('workspaces_004_the_rows_stand_in_the_answers_order', async () => {
  await switcherOf([NORTHWIND, ACME, ACME_LABS]);

  expect(await rowsShown(3)).toEqual(['Northwind', 'Acme', 'acme labs']);
});

test('workspaces_002_the_control_says_that_the_switcher_is_open_while_it_is', async () => {
  const shell = shellReplying(workspacesRead(ACME));
  await drawControl(shell);
  expect(control().getAttribute('aria-expanded')).toBe('false');

  await openSwitcher();

  expect(control().getAttribute('aria-expanded')).toBe('true');
  await userEvent.keyboard('{Escape}');
  await focusComesBack();
  expect(control().getAttribute('aria-expanded')).toBe('false');
});

test('workspaces_004_the_switcher_reads_the_list_each_time_it_opens_with_its_search_field_empty', async () => {
  const { shell } = await switcherOfTwo(workspacesRead(ACME), workspacesRead(SIDE_PROJECT));
  await searchFor('A');
  await rowsShown(1);

  await userEvent.click(row('Acme'));
  await focusComesBack();
  await openSwitcher();

  expect(field().value).toBe('');
  expect(await rowsShown(1)).toEqual(['Side Project']);
  expect(shell.requestsOf(LIST).at(-1)).toEqual(FIRST_PAGE);
});

test('workspaces_004_esc_in_the_empty_search_field_closes_the_switcher_and_in_one_with_words_empties_it', async () => {
  const { shell } = await switcherOfTwo(workspacesRead(ACME), workspacesRead(ACME, SIDE_PROJECT));
  await searchFor('A');
  await rowsShown(1);

  await changeTheSearch((person) => person.keyboard('{Escape}'));

  expect(field().value).toBe('');
  expect(screen.getByRole('dialog', { name: 'Switch workspace' })).toBeDefined();
  expect(shell.requestsOf(LIST).at(-1)).toEqual(FIRST_PAGE);
  await rowsShown(2);

  await userEvent.keyboard('{Escape}');

  await focusComesBack();
  expect(control().getAttribute('aria-expanded')).toBe('false');
});

test('workspaces_005_a_press_of_another_workspaces_row_opens_it_and_closes_the_switcher', async () => {
  const { opened } = await switcherOf([NORTHWIND, ACME]);

  await userEvent.click(row('Northwind'));

  await focusComesBack();
  expect(opened).toEqual([NORTHWIND]);
});

test('workspaces_005_enter_and_space_on_a_row_open_its_workspace', async () => {
  for (const key of ['{Enter}', ' ']) {
    const { opened } = await switcherOf([NORTHWIND, ACME]);

    // Tab goes from the search field to the list's chosen row, and ↑ to the one above it.
    await userEvent.tab();
    expect(document.activeElement).toBe(row('Acme'));
    await userEvent.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(row('Northwind'));
    await userEvent.keyboard(key);

    await focusComesBack();
    expect(opened).toEqual([NORTHWIND]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_005_where_the_person_is_in_no_workspace_a_press_of_a_row_opens_its_workspace', async () => {
  const opened = await drawControl(shellReplying(workspacesRead(ACME)), null);
  const placeholder = () => screen.getByRole('button', { name: 'No workspace', hidden: true });
  const switcher = await openSwitcher(placeholder());
  expect(await rowsShown(1)).toEqual(['Acme']);
  expect(within(switcher).getByRole('option').getAttribute('aria-selected')).toBe('false');

  await userEvent.click(row('Acme'));

  await focusComesBackTo(placeholder);
  expect(opened).toEqual([ACME]);
});

test('workspaces_004_the_open_workspaces_row_is_chosen_and_its_press_opens_nothing_also_where_the_list_gives_its_id_in_capitals', async () => {
  const inCapitals = { ...ACME, id: ACME.id.toUpperCase() };
  const { opened } = await switcherOf([NORTHWIND, inCapitals]);
  const chosen = () => [row('Northwind'), row('Acme')].map((each) => each.getAttribute('aria-selected'));
  expect(chosen()).toEqual(['false', 'true']);

  await userEvent.click(row('Acme'));

  await focusComesBack();
  expect(opened).toEqual([]);
});

test('workspaces_005_a_press_of_the_open_workspaces_row_closes_the_switcher_and_opens_nothing', async () => {
  const { shell, opened } = await switcherOf([NORTHWIND, ACME]);

  await userEvent.click(row('Acme'));

  await focusComesBack();
  expect(opened).toEqual([]);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
});

test('workspaces_006_while_the_first_page_is_read_three_rows_of_still_bars_stand_in_the_lists_place', async () => {
  const { shell, switcher } = await switcherOpened({ kind: 'waits' });

  const bars = barsOf(switcher);
  expect(bars.children).toHaveLength(3);
  for (const bar of bars.children) {
    expect(bar.querySelectorAll('.skeleton')).toHaveLength(2);
    expectStillBars(bar);
  }
  expect(screen.queryByRole('listbox')).toBeNull();
  await expectAccessible(switcher);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));
  await rowsShown(1);
  expectNoBars(switcher);
});

test('workspaces_006_a_failure_of_each_kind_shows_the_note_whose_try_again_reads_the_first_page_again_with_bars', async () => {
  for (const failure of FAILURES) {
    const { shell, switcher } = await switcherOpened(failure, { kind: 'waits' });

    expect(await within(switcher).findByText("Couldn't load your workspaces")).toBeDefined();
    expect(screen.queryByRole('listbox')).toBeNull();
    await expectAccessible(switcher);
    await userEvent.click(within(switcher).getByRole('button', { name: 'Try again' }));

    expect(barsOf(switcher).children).toHaveLength(3);
    expect(within(switcher).queryByText("Couldn't load your workspaces")).toBeNull();
    await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));
    expect(await rowsShown(1)).toEqual(['Acme']);
    expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, FIRST_PAGE]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_006_a_press_of_try_again_gives_focus_to_the_search_field_which_shows_while_the_list_reads', async () => {
  const { switcher } = await switcherOpened(INTERNAL_ERROR, { kind: 'waits' });

  await pressByKey(await within(switcher).findByRole('button', { name: 'Try again' }));

  expect(barsOf(switcher).children).toHaveLength(3);
  expect(document.activeElement).toBe(field());
});

test('workspaces_010_a_search_that_finds_none_says_what_was_searched_for_and_clear_search_empties_the_field', async () => {
  const { shell, switcher } = await searchThatFindsNone(workspacesRead(ACME));

  expect(await within(switcher).findByText('No workspaces match “zoe”')).toBeDefined();
  expect(within(switcher).getByText('Check the spelling, or clear the search.')).toBeDefined();
  expect(screen.queryByRole('listbox')).toBeNull();
  await expectAccessible(switcher);
  // By its words, since the search field's own button, which shows no words, has the same name.
  await changeTheSearch((person) => person.click(within(switcher).getByText('Clear search')));

  expect(field().value).toBe('');
  expect(document.activeElement).toBe(field());
  expect(await rowsShown(1)).toEqual(['Acme']);
  expect(shell.requestsOf(LIST).at(-1)).toEqual(FIRST_PAGE);
});

test('workspaces_010_the_words_that_it_says_are_those_of_the_search_that_the_read_was_sent_with', async () => {
  const { switcher } = await searchThatFindsNone({ kind: 'waits' });
  await within(switcher).findByText('No workspaces match “zoe”');

  // The field then holds words whose read is under way.
  await searchFor('y');

  expect(field().value).toBe('zoey');
  expect(within(switcher).getByText('Searching')).toBeDefined();
  expect(within(switcher).getByText('No workspaces match “zoe”')).toBeDefined();
  expect(within(switcher).queryByText('No workspaces match “zoey”')).toBeNull();
});

test('workspaces_010_a_list_read_with_no_search_that_holds_none_says_youre_not_in_a_workspace', async () => {
  const shell = shellReplying(workspacesRead(), { kind: 'waits' });
  await drawControl(shell, null);

  const switcher = await openSwitcher(screen.getByRole('button', { name: 'No workspace' }));

  expect(await within(switcher).findByText("You're not in a workspace")).toBeDefined();
  expect(within(switcher).queryByText(/No workspaces match/)).toBeNull();
  expect(within(switcher).queryByText('Clear search')).toBeNull();
  await expectAccessible(switcher);
  // The field holds words while their read is under way: the answer shown was read with none.
  await searchFor('z');
  expect(within(switcher).getByText('Searching')).toBeDefined();
  expect(within(switcher).getByText("You're not in a workspace")).toBeDefined();
  expect(within(switcher).queryByText(/No workspaces match/)).toBeNull();
});

test('workspaces_004_the_switcher_is_drawn_anew_where_it_opens_again_while_it_fades_out', async () => {
  const { shell } = await switcherOpened(workspacesRead(ACME, SIDE_PROJECT));
  const before = shell.requestsOf(LIST).length;
  const faded = await closedFading(() => userEvent.keyboard('{Escape}'));

  await openSwitcher();

  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(before + 1));
  await waitFor(() => expect(document.activeElement).toBe(field()));
  await faded();
});

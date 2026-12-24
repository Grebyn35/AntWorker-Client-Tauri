import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  button,
  filterNames,
  namesField,
  namesFirstReadUnderWay,
  namesFollow,
  namesHeld,
  namesOfTwo,
  namesShown,
  namesWithNextPage,
  SECOND,
  searchNames,
  settleNames,
  typeInWhileTheSearchWaits,
} from '../../tests/window/list';
import type { StandInShell } from '../../tests/window/shell';
import {
  ACME,
  ACME_LABS,
  LIST,
  NORTHWIND,
  SIDE_PROJECT,
  workspacesPage,
  workspacesRead,
} from '../../tests/window/workspaces';

afterEach(() => {
  settleNames();
  undrawAndRemoveStandInShell();
});

test('shell_100_the_rows_that_an_area_changes_show_at_once_with_no_read', async () => {
  const shell = await namesOfTwo();

  act(() => namesHeld().change(({ rows }) => [NORTHWIND, ...rows.slice(1)]));

  expect(await namesShown(2)).toEqual(['Northwind', 'Side Project']);
  expect(shell.requestsOf(LIST)).toHaveLength(1);
});

test('shell_100_while_the_bars_or_the_note_show_a_change_does_nothing', async () => {
  const shell = await namesFirstReadUnderWay();
  const how = vi.fn(() => [NORTHWIND]);

  act(() => namesHeld().change(how));
  expect(screen.getByText('Bars')).toBeDefined();
  await act(async () => shell.answerWaiting(LIST, INTERNAL_ERROR));
  await screen.findByText("Couldn't load the names");
  act(() => namesHeld().change(how));

  expect(how).not.toHaveBeenCalled();
  expect(screen.getByText("Couldn't load the names")).toBeDefined();
  expect(screen.queryByText('Northwind')).toBeNull();
});

test('shell_100_the_rows_change_also_while_the_read_of_a_search_or_of_a_filter_is_under_way', async () => {
  for (const readAgain of [() => searchNames('S'), filterNames]) {
    const shell = await namesOfTwo({ kind: 'waits' });
    await readAgain();
    expect(screen.getByText('Searching')).toBeDefined();

    act(() => namesHeld().change(({ rows }) => rows.slice(1)));

    expect(await namesShown(1)).toEqual(['Side Project']);
    expect(shell.requestsOf(LIST)).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});

test('shell_100_rows_that_changed_while_a_frames_read_was_under_way_stay_so_once_that_read_failed', async () => {
  const shell = await namesOfTwo({ kind: 'waits' });
  await namesFollow(shell);
  act(() => namesHeld().change(({ rows }) => rows.slice(1)));

  await act(async () => shell.answerWaiting(LIST, INTERNAL_ERROR));

  expect(await namesShown(1)).toEqual(['Side Project']);
});

/**
 * Has the list on `shell`, whose next page's read waits, read that page by `Load more`, puts Northwind
 * in the place of the list's first row while it is read, and then has the page answer acme labs.
 */
async function changedWhileTheNextPageIsRead(shell: StandInShell): Promise<void> {
  await userEvent.click(button('Load more'));
  act(() => namesHeld().change(({ rows }) => [NORTHWIND, ...rows.slice(1)]));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));
}

test('shell_100_a_next_page_comes_under_the_rows_as_they_were_changed_while_it_was_read', async () => {
  const shell = await namesWithNextPage([ACME, SIDE_PROJECT], { kind: 'waits' });

  await changedWhileTheNextPageIsRead(shell);

  expect(await namesShown(3)).toEqual(['Northwind', 'Side Project', 'acme labs']);
});

test('shell_100_a_page_that_says_what_becomes_of_the_rows_has_the_list_show_it_a_first_and_a_next', async () => {
  settleNames((rows) => [...rows].reverse().filter(({ id }) => id !== ACME.id));
  const shell = await namesFirstReadUnderWay(workspacesRead(ACME_LABS));

  await act(async () => shell.answerWaiting(LIST, workspacesPage(SECOND, NORTHWIND, ACME, SIDE_PROJECT)));
  expect(await namesShown(2)).toEqual(['Side Project', 'Northwind']);
  await userEvent.click(button('Load more'));

  expect(await namesShown(3)).toEqual(['acme labs', 'Northwind', 'Side Project']);
});

test('shell_100_what_the_area_makes_of_the_rows_as_a_next_page_comes_is_made_of_them_as_they_were_changed_meanwhile', async () => {
  const shell = await namesWithNextPage([ACME, SIDE_PROJECT], { kind: 'waits' });
  settleNames((rows) => [...rows].reverse());

  await changedWhileTheNextPageIsRead(shell);

  expect(await namesShown(3)).toEqual(['acme labs', 'Side Project', 'Northwind']);
});

test('shell_100_the_list_says_what_it_shows_and_what_it_is_asked_for_at_that_moment', async () => {
  await namesOfTwo({ kind: 'waits' });
  expect(namesHeld().now()).toMatchObject({ shown: { kind: 'rows' }, asks: { search: '', limit: 50 } });

  await typeInWhileTheSearchWaits(namesField(), 'ac');
  expect(namesHeld().now()).toMatchObject({
    shown: { asks: { search: '', limit: 50 } },
    asks: { search: 'ac', limit: 50 },
  });
  await filterNames();
  vi.useRealTimers();

  expect(namesHeld().now().asks).toEqual({ search: 'ac', limit: 100 });
});

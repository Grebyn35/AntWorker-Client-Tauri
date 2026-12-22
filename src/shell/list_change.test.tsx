import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  filterNames,
  namesDrawn,
  namesField,
  namesHeld,
  namesOfTwo,
  namesShown,
  namesWithNextPage,
  settleNames,
  typeInWhileTheSearchWaits,
} from '../../tests/window/list';
import {
  ACME,
  ACME_LABS,
  LIST,
  NORTHWIND,
  SIDE_PROJECT,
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
  const shell = namesDrawn({ kind: 'waits' });
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(1));

  act(() => namesHeld().change(() => [NORTHWIND]));
  expect(screen.getByText('Bars')).toBeDefined();
  await act(async () => shell.answerWaiting(LIST, INTERNAL_ERROR));
  await screen.findByText("Couldn't load the names");
  act(() => namesHeld().change(() => [NORTHWIND]));

  expect(screen.getByText("Couldn't load the names")).toBeDefined();
  expect(screen.queryByText('Northwind')).toBeNull();
});

test('shell_100_a_next_page_comes_under_the_rows_as_they_were_changed_while_it_was_read', async () => {
  const shell = await namesWithNextPage([ACME, SIDE_PROJECT], { kind: 'waits' });
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  act(() => namesHeld().change(({ rows }) => [NORTHWIND, ...rows.slice(1)]));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));

  expect(await namesShown(3)).toEqual(['Northwind', 'Side Project', 'acme labs']);
});

test('shell_100_a_page_that_says_what_becomes_of_the_rows_has_the_list_show_it_a_first_and_a_next', async () => {
  settleNames((rows) => [...rows].reverse().filter(({ id }) => id !== ACME.id));
  const shell = namesDrawn({ kind: 'waits' }, workspacesRead(ACME_LABS));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(1));

  await act(async () =>
    shell.answerWaiting(LIST, {
      kind: 'success',
      status: 200,
      body: { items: [ACME, SIDE_PROJECT, NORTHWIND], next_cursor: 'cursor_of_the_second_page_of_the_list1' },
    }),
  );
  expect(await namesShown(2)).toEqual(['Northwind', 'Side Project']);
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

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

import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  expectAccessible,
  expectNoBars,
  expectRightBeside,
  expectRightUnder,
  expectWorking,
  moveClock,
  pressByKey,
} from '../../tests/window/page';
import {
  changeTheSearch,
  FIRST_PAGE,
  field,
  focusComesBack,
  NEXT_PAGE,
  row,
  rowsShown,
  searchOf,
  switcherOfTwo,
  switcherWithNextPage,
  THIRD,
  typeWhileTheSearchWaits,
} from '../../tests/window/switcher';
import {
  ACME,
  ACME_LABS,
  SIDE_PROJECT,
  workspacesPage,
  workspacesRead,
} from '../../tests/window/window_frame_reads';
import { LIST } from '../../tests/window/workspace_again';

afterEach(undrawAndRemoveStandInShell);

test('workspaces_007_load_more_reads_the_next_page_and_adds_its_rows_under_those_there', async () => {
  const { shell, switcher } = await switcherWithNextPage(
    [ACME],
    workspacesPage(THIRD, SIDE_PROJECT),
    workspacesRead(ACME_LABS),
  );
  await expectAccessible(switcher);

  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expectRightUnder(within(switcher).getByRole('button', { name: 'Load more' }), screen.getByRole('listbox'));
  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));

  expect(await rowsShown(3)).toEqual(['Acme', 'Side Project', 'acme labs']);
  expect(within(switcher).queryByRole('button', { name: 'Load more' })).toBeNull();
  expect(shell.requestsOf(LIST)).toEqual([
    FIRST_PAGE,
    NEXT_PAGE,
    { operation: LIST, query: { limit: 50, cursor: THIRD } },
  ]);
  await expectAccessible(switcher);
});

test('workspaces_007_while_load_more_reads_it_shows_loading_and_takes_no_press_and_the_rows_take_one', async () => {
  const { shell, switcher, opened } = await switcherWithNextPage([ACME, SIDE_PROJECT], { kind: 'waits' });
  const more = within(switcher).getByRole('button', { name: 'Load more' });

  await userEvent.click(more);

  const loading = within(switcher).getByRole('button', { name: 'Loading' });
  expect(loading).toBe(more);
  expectWorking(loading, true);
  await expectAccessible(switcher);
  // Enter, since a pointer's press of a button that turned disabled within it stays held.
  loading.focus();
  await userEvent.keyboard('{Enter}');
  expect(shell.requestsOf(LIST)).toHaveLength(2);
  await userEvent.click(row('Side Project'));
  await focusComesBack();
  expect(opened).toEqual([SIDE_PROJECT]);
});

test('workspaces_007_once_the_last_page_came_focus_goes_from_load_more_to_the_row_of_the_first_workspace_that_it_added', async () => {
  const { switcher } = await switcherWithNextPage([ACME], workspacesRead(SIDE_PROJECT, ACME_LABS));

  await pressByKey(within(switcher).getByRole('button', { name: 'Load more' }));

  await rowsShown(3);
  expect(document.activeElement).toBe(row('Side Project'));
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(row('acme labs'));
});

test('workspaces_009_a_change_of_the_search_reads_the_first_page_with_it_and_without_it_once_empty', async () => {
  const { shell } = await switcherOfTwo(workspacesRead(SIDE_PROJECT), workspacesRead(ACME, SIDE_PROJECT));

  await changeTheSearch((person) => person.type(field(), 'S'));
  expect(await rowsShown(1)).toEqual(['Side Project']);
  await changeTheSearch((person) => person.clear(field()));

  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('S'), FIRST_PAGE]);
});

test('workspaces_009_a_change_of_the_search_reads_nothing_where_the_switcher_closes_before_300_milliseconds_pass', async () => {
  const { shell } = await switcherOfTwo();
  const person = await typeWhileTheSearchWaits('S');

  // Esc empties the field, which is a change of its words too, and closes the switcher once it is
  // empty (WORKSPACES-004).
  await person.keyboard('{Escape}');
  await person.keyboard('{Escape}');
  moveClock(300);
  vi.useRealTimers();
  await focusComesBack();
  await settled();

  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE]);
});

test('workspaces_009_while_a_search_is_read_the_rows_stay_with_searching_as_a_status', async () => {
  const { shell, switcher } = await switcherOfTwo({ kind: 'waits' });
  expect(within(switcher).queryByText('Searching')).toBeNull();

  await changeTheSearch((person) => person.type(field(), 'S'));
  expect(shell.requestsOf(LIST)).toHaveLength(2);

  const searching = within(switcher).getByText('Searching');
  const status = searching.closest('[role="status"]') as HTMLElement;
  expect(status).not.toBeNull();
  expect(within(status).queryByRole('status', { hidden: true })).not.toBeNull();
  // The spinner's own status, which a screen reader doesn't hear beside `Searching`.
  expect(within(status).queryByRole('status')).toBeNull();
  expectRightBeside(within(switcher).getByText('Workspaces'), status);
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expectNoBars(switcher);
  await expectAccessible(switcher);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await rowsShown(1)).toEqual(['Side Project']);
  expect(within(switcher).queryByText('Searching')).toBeNull();
  expect(within(status).queryByRole('status', { hidden: true })).toBeNull();
});

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  expectAccessible,
  expectNoBars,
  expectNoPressTaken,
  expectRightBeside,
  expectRightUnder,
  expectWorking,
  holderOf,
  moveClock,
  personWithTimers,
} from '../../tests/window/page';
import type { Reply } from '../../tests/window/shell';
import {
  changeTheSearch,
  FIRST_PAGE,
  field,
  focusComesBack,
  NEXT_PAGE,
  row,
  rowsShown,
  SECOND,
  searchOf,
  searchUnderWay,
  switcherOf,
  switcherOfTwo,
  switcherOpened,
  switcherWithNextPage,
  THIRD,
  typeWhileTheSearchWaits,
} from '../../tests/window/switcher';
import {
  ACME,
  ACME_LABS,
  membershipCreated,
  SIDE_PROJECT,
  streamClosed,
  workspacesPage,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { FAILURES, LIST } from '../../tests/window/workspace_again';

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

test('workspaces_007_where_the_first_page_holds_no_next_cursor_no_load_more_shows', async () => {
  const { switcher } = await switcherOf([ACME]);

  expect(within(switcher).queryByRole('button', { name: 'Load more' })).toBeNull();
});

test('workspaces_007_while_the_first_page_is_read_and_where_its_read_failed_no_load_more_shows', async () => {
  const { shell, switcher } = await switcherOpened({ kind: 'waits' });
  await waitFor(() => expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE]));

  expect(within(switcher).queryByRole('button', { name: 'Load more' })).toBeNull();
  await act(async () => shell.answerWaiting(LIST, INTERNAL_ERROR));
  expect(await within(switcher).findByText("Couldn't load your workspaces")).toBeDefined();
  expect(within(switcher).queryByRole('button', { name: 'Load more' })).toBeNull();
});

test('workspaces_007_enter_and_space_on_load_more_read_the_next_page', async () => {
  for (const key of ['{Enter}', ' ']) {
    const { switcher } = await switcherWithNextPage([ACME], workspacesRead(SIDE_PROJECT));
    within(switcher).getByRole('button', { name: 'Load more' }).focus();

    await userEvent.keyboard(key);

    expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
    undrawAndRemoveStandInShell();
  }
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

test('workspaces_007_load_more_reads_with_the_search_that_the_field_held_as_the_first_page_was_read', async () => {
  const { shell, switcher } = await searchUnderWay('Ac');
  await act(async () => shell.answerWaiting(LIST, workspacesPage(SECOND, ACME)));
  await rowsShown(1);
  // A later search, which waits, so that the field holds words that the rows were not read with.
  const person = await typeWhileTheSearchWaits('x');

  await person.click(within(switcher).getByRole('button', { name: 'Load more' }));

  expect(shell.requestsOf(LIST).at(-1)).toEqual(searchOf('Ac', SECOND));
  vi.useRealTimers();
});

test('workspaces_008_after_a_refusal_that_asks_to_wait_load_more_waits_with_its_line_under_it', async () => {
  const { shell, switcher } = await switcherWithNextPage(
    [ACME],
    { kind: 'waits' },
    workspacesRead(SIDE_PROJECT),
  );
  const more = within(switcher).getByRole('button', { name: 'Load more' });
  const person = personWithTimers();

  await person.click(more);
  await act(async () =>
    shell.answerWaiting(LIST, {
      kind: 'refusal',
      status: 429,
      code: 'request.rate_limited',
      retry_after: 720,
    }),
  );

  const line = within(switcher).getByText('Too many tries. You can try again in 12 minutes.');
  expect(line.getAttribute('role')).toBe('status');
  expectRightUnder(line, more);
  expect(more.hasAttribute('disabled') || more.getAttribute('aria-disabled') === 'true').toBe(true);
  expect(within(switcher).queryByText("Couldn't load more.")).toBeNull();
  await expectAccessible(switcher);
  const reads = () => shell.requestsOf(LIST);
  await expectNoPressTaken(person, more, reads, [FIRST_PAGE, NEXT_PAGE]);
  moveClock(719_999);
  expectRightUnder(within(switcher).getByText('Too many tries. You can try again in 1 minute.'), more);
  expect(more.hasAttribute('disabled') || more.getAttribute('aria-disabled') === 'true').toBe(true);
  await expectNoPressTaken(person, more, reads, [FIRST_PAGE, NEXT_PAGE]);
  moveClock(1);
  expect(within(switcher).queryByText(/Too many tries/)).toBeNull();
  vi.useRealTimers();
  // A pointer that comes onto the button, as `tests/window/page.ts` says.
  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, NEXT_PAGE, NEXT_PAGE]);
});

test('workspaces_008_another_failure_shows_couldnt_load_more_whose_try_again_reads_the_next_page_again', async () => {
  // Each failure of another kind than an answered one, and a refusal of `request.rate_limited`
  // that asks for no wait.
  const failures: Reply[] = [
    ...FAILURES.filter((failure) => failure.kind !== 'answered'),
    { kind: 'refusal', status: 429, code: 'request.rate_limited' },
  ];
  for (const failure of failures) {
    const { shell, switcher } = await switcherWithNextPage([ACME], failure, workspacesRead(SIDE_PROJECT));

    await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));

    const line = await within(switcher).findByRole('alert');
    expect(line.textContent).toBe("Couldn't load more.");
    // In `Load more`'s place: what holds the line and `Try again` stands right under the rows.
    const foot = holderOf(line, within(switcher).getByRole('button', { name: 'Try again' }));
    expectRightUnder(foot, screen.getByRole('listbox', { name: 'Workspaces' }));
    expect(within(switcher).queryByRole('button', { name: 'Load more' })).toBeNull();
    expect(await rowsShown(1)).toEqual(['Acme']);
    await expectAccessible(switcher);
    await userEvent.click(within(switcher).getByRole('button', { name: 'Try again' }));
    expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
    expect(shell.requestsOf(LIST).slice(1)).toEqual([NEXT_PAGE, NEXT_PAGE]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_008_an_answered_failure_shows_load_more_again_and_says_nothing', async () => {
  const { shell, switcher } = await switcherWithNextPage([ACME], {
    kind: 'answered',
    code: 'request.second_factor_setup_required',
  });

  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  await waitFor(() =>
    expect(
      within(switcher).getByRole('button', { name: 'Load more' }).getAttribute('aria-disabled'),
    ).toBeNull(),
  );
  expect(within(switcher).queryByRole('alert')).toBeNull();
  expect(within(switcher).queryByText(/Too many tries/)).toBeNull();
  expect(await rowsShown(1)).toEqual(['Acme']);
});

test('workspaces_009_a_change_of_the_search_reads_the_first_page_with_it_and_without_it_once_empty', async () => {
  const { shell } = await switcherOfTwo(workspacesRead(SIDE_PROJECT), workspacesRead(ACME, SIDE_PROJECT));

  await changeTheSearch((person) => person.type(field(), 'S'));
  expect(await rowsShown(1)).toEqual(['Side Project']);
  await changeTheSearch((person) => person.clear(field()));

  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('S'), FIRST_PAGE]);
});

test('workspaces_009_a_search_reads_once_300_milliseconds_after_the_last_change_of_the_field', async () => {
  const { shell, switcher } = await switcherOfTwo(workspacesRead(ACME));
  const person = personWithTimers();

  await person.type(field(), 'acm');
  moveClock(250);
  await person.type(field(), 'e');
  moveClock(299);

  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE]);
  expect(within(switcher).getByText('Searching')).toBeDefined();
  moveClock(1);
  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('acme')]);
  vi.useRealTimers();
  expect(await rowsShown(1)).toEqual(['Acme']);
});

test('workspaces_009_where_a_frame_reads_the_first_page_with_the_changed_search_before_the_wait_ends_searching_shows_until_that_read_ends', async () => {
  const { shell, switcher } = await switcherOfTwo({ kind: 'waits' });
  await typeWhileTheSearchWaits('ac');
  expect(within(switcher).getByText('Searching')).toBeDefined();

  await act(() => shell.frame(streamClosed('access_changed')));

  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('ac')]);
  expect(within(switcher).getByText('Searching')).toBeDefined();
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));
  expect(await rowsShown(1)).toEqual(['acme labs']);
  expect(within(switcher).queryByText('Searching')).toBeNull();
  vi.useRealTimers();
});

test('workspaces_009_where_a_frame_reads_the_first_page_again_while_the_read_of_a_changed_search_is_under_way_searching_shows_until_the_frames_read_ends', async () => {
  const { shell, switcher } = await searchUnderWay('S');

  await act(() => shell.frame(streamClosed('access_changed')));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(3));

  expect(within(switcher).getByText('Searching')).toBeDefined();
  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await rowsShown(1)).toEqual(['Side Project']);
  expect(within(switcher).queryByText('Searching')).toBeNull();
  expect(shell.requestsOf(LIST).slice(1)).toEqual([searchOf('S'), searchOf('S')]);
});

test('workspaces_009_the_answer_of_a_read_sent_before_a_change_of_the_field_is_dropped', async () => {
  const { shell, switcher } = await searchUnderWay('S');
  await typeWhileTheSearchWaits('x');

  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expect(within(switcher).getByText('Searching')).toBeDefined();
  expect(shell.requestsOf(LIST)).toHaveLength(2);
  vi.useRealTimers();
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

test('workspaces_009_a_failure_of_a_read_sent_before_a_change_of_the_field_is_dropped', async () => {
  for (const failure of FAILURES) {
    const { shell, switcher } = await searchUnderWay('S');
    await typeWhileTheSearchWaits('x');

    await act(async () => shell.answerWaiting(LIST, failure));

    expect(within(switcher).queryByText("Couldn't load your workspaces")).toBeNull();
    expect(within(switcher).getByText('Searching')).toBeDefined();
    expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
    expect(shell.requestsOf(LIST)).toHaveLength(2);
    vi.useRealTimers();
    undrawAndRemoveStandInShell();
  }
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

test('workspaces_009_searching_goes_once_the_read_of_a_search_ends_with_a_failure', async () => {
  const { shell, switcher } = await searchUnderWay('S');
  expect(within(switcher).getByText('Searching')).toBeDefined();

  await act(async () => shell.answerWaiting(LIST, { kind: 'no_answer' }));

  expect(await within(switcher).findByText("Couldn't load your workspaces")).toBeDefined();
  expect(within(switcher).queryByText('Searching')).toBeNull();
});

test('workspaces_009_the_answer_of_a_first_page_read_before_a_later_one_is_dropped', async () => {
  const { shell } = await searchUnderWay('a');
  await changeTheSearch((person) => person.type(field(), 'c'));
  expect(shell.requestsOf(LIST)).toHaveLength(3);

  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(ACME)));
  expect(await rowsShown(1)).toEqual(['Acme']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME, SIDE_PROJECT, ACME_LABS)));

  expect(await rowsShown(1)).toEqual(['Acme']);
});

test('workspaces_009_the_answer_of_a_first_page_read_before_another_read_of_it_with_the_same_words_is_dropped', async () => {
  const { shell } = await switcherOfTwo({ kind: 'waits' });
  // A frame that may change the person's workspaces reads the first page again with the field's
  // words, which stay as they were (WORKSPACES-019).
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));
  await act(() => shell.frame(membershipCreated(ACME_LABS.id)));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(3));

  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await rowsShown(1)).toEqual(['Side Project']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));

  expect(await rowsShown(1)).toEqual(['Side Project']);
  expect(shell.requestsOf(LIST).slice(1)).toEqual([FIRST_PAGE, FIRST_PAGE]);
});

test('workspaces_009_the_answer_of_a_next_page_that_follows_a_first_page_read_before_a_later_one_is_dropped', async () => {
  const { shell, switcher } = await switcherWithNextPage([ACME], { kind: 'waits' });
  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));
  await changeTheSearch((person) => person.type(field(), 'S'));
  expect(shell.requestsOf(LIST)).toHaveLength(3);

  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await rowsShown(1)).toEqual(['Side Project']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));

  expect(await rowsShown(1)).toEqual(['Side Project']);
});

test('workspaces_009_a_failure_of_a_next_page_that_follows_a_first_page_read_before_a_later_one_is_dropped', async () => {
  for (const failure of FAILURES) {
    const { shell, switcher } = await switcherWithNextPage([ACME], { kind: 'waits' });
    await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));
    await changeTheSearch((person) => person.type(field(), 'S'));
    expect(shell.requestsOf(LIST)).toHaveLength(3);
    await act(async () => shell.answerNewestWaiting(LIST, workspacesPage(SECOND, SIDE_PROJECT)));
    expect(await rowsShown(1)).toEqual(['Side Project']);

    await act(async () => shell.answerWaiting(LIST, failure));

    expect(within(switcher).queryByRole('alert')).toBeNull();
    expect(
      within(switcher).getByRole('button', { name: 'Load more' }).getAttribute('aria-disabled'),
    ).toBeNull();
    expect(await rowsShown(1)).toEqual(['Side Project']);
    undrawAndRemoveStandInShell();
  }
});

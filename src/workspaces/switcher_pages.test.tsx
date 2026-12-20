import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME,
  ACME_LABS,
  membershipCreated,
  SIDE_PROJECT,
  workspacesPage,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/frame_reads';
import {
  expectAccessible,
  expectNoBars,
  expectRightBeside,
  expectRightUnder,
  moveClock,
} from '../../tests/window/page';
import type { Reply } from '../../tests/window/shell';
import {
  drawControl,
  FIRST_PAGE,
  field,
  focusComesBack,
  openSwitcher,
  row,
  rowsShown,
  SECOND,
  shellReplying,
  THIRD,
} from '../../tests/window/switcher';

afterEach(undrawAndRemoveStandInShell);

test('workspaces_007_load_more_reads_the_next_page_and_adds_its_rows_under_those_there', async () => {
  const shell = shellReplying(
    workspacesPage(SECOND, ACME),
    workspacesPage(THIRD, SIDE_PROJECT),
    workspacesRead(ACME_LABS),
  );
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(1);

  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  const foot = within(switcher).getByRole('button', { name: 'Load more' }).parentElement as Element;
  expectRightUnder(foot, screen.getByRole('listbox'));
  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));

  expect(await rowsShown(3)).toEqual(['Acme', 'Side Project', 'acme labs']);
  expect(within(switcher).queryByRole('button', { name: 'Load more' })).toBeNull();
  expect(shell.requestsOf('GET /v1/workspaces')).toEqual([
    FIRST_PAGE,
    { operation: 'GET /v1/workspaces', query: { limit: 50, cursor: SECOND } },
    { operation: 'GET /v1/workspaces', query: { limit: 50, cursor: THIRD } },
  ]);
  await expectAccessible(switcher);
});

test('workspaces_007_where_the_first_page_holds_no_next_cursor_no_load_more_shows', async () => {
  const shell = shellReplying(workspacesRead(ACME));
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(1);

  expect(within(switcher).queryByRole('button', { name: 'Load more' })).toBeNull();
});

test('workspaces_007_enter_and_space_on_load_more_read_the_next_page', async () => {
  for (const key of ['{Enter}', ' ']) {
    const shell = shellReplying(workspacesPage(SECOND, ACME), workspacesRead(SIDE_PROJECT));
    await drawControl(shell);
    const switcher = await openSwitcher();
    await rowsShown(1);
    within(switcher).getByRole('button', { name: 'Load more' }).focus();

    await userEvent.keyboard(key);

    expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_007_while_load_more_reads_it_shows_loading_and_takes_no_press_and_the_rows_take_one', async () => {
  const shell = shellReplying(workspacesPage(SECOND, ACME, SIDE_PROJECT), { kind: 'waits' });
  const opened = await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(2);
  const more = within(switcher).getByRole('button', { name: 'Load more' });

  await userEvent.click(more);

  const loading = within(switcher).getByRole('button', { name: 'Loading' });
  expect(loading).toBe(more);
  expect(within(loading).queryByRole('status', { hidden: true })).not.toBeNull();
  expect(loading.getAttribute('aria-disabled')).toBe('true');
  await expectAccessible(switcher);
  // Enter, since a pointer's press of a button that turned disabled within it stays held.
  loading.focus();
  await userEvent.keyboard('{Enter}');
  expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2);
  await userEvent.click(row('Side Project'));
  await focusComesBack();
  expect(opened).toEqual([SIDE_PROJECT]);
});

test('workspaces_007_load_more_reads_with_the_search_that_the_field_held_as_the_first_page_was_read', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT), { kind: 'waits' });
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(2);
  await userEvent.type(field(), 'Ac');
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2));
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesPage(SECOND, ACME)));
  await rowsShown(1);
  // A later search, which waits, so that the field holds words that the rows were not read with.
  await userEvent.type(field(), 'x');

  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));

  expect(shell.requestsOf('GET /v1/workspaces').at(-1)).toEqual({
    operation: 'GET /v1/workspaces',
    query: { limit: 50, search: 'Ac', cursor: SECOND },
  });
});

test('workspaces_008_after_a_refusal_that_asks_to_wait_load_more_waits_with_its_line_under_it', async () => {
  const shell = shellReplying(workspacesPage(SECOND, ACME), { kind: 'waits' }, workspacesRead(SIDE_PROJECT));
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(1);
  const more = within(switcher).getByRole('button', { name: 'Load more' });
  // The clock of the wait, and not the frames of animation, which React Aria's focus waits for.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  const person = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  await person.click(more);
  await act(async () =>
    shell.answerWaiting('GET /v1/workspaces', {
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
  moveClock(719_999);
  expect(more.hasAttribute('disabled') || more.getAttribute('aria-disabled') === 'true').toBe(true);
  moveClock(1);
  expect(within(switcher).queryByText(/Too many tries/)).toBeNull();
  vi.useRealTimers();
  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
});

test('workspaces_008_another_failure_shows_couldnt_load_more_whose_try_again_reads_the_next_page_again', async () => {
  const failures: Reply[] = [
    { kind: 'refusal', status: 500, code: 'request.internal_error' },
    { kind: 'refusal', status: 429, code: 'request.rate_limited' },
    { kind: 'no_answer' },
    { kind: 'undocumented' },
  ];
  for (const failure of failures) {
    const shell = shellReplying(workspacesPage(SECOND, ACME), failure, workspacesRead(SIDE_PROJECT));
    await drawControl(shell);
    const switcher = await openSwitcher();
    await rowsShown(1);

    await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));

    const line = await within(switcher).findByRole('alert');
    expect(line.textContent).toBe("Couldn't load more.");
    // In `Load more`'s place: the foot that holds the line and `Try again` stands right under the rows.
    expectRightUnder(line.closest('div') as Element, screen.getByRole('listbox', { name: 'Workspaces' }));
    expect(within(switcher).queryByRole('button', { name: 'Load more' })).toBeNull();
    expect(await rowsShown(1)).toEqual(['Acme']);
    await expectAccessible(switcher);
    await userEvent.click(within(switcher).getByRole('button', { name: 'Try again' }));
    expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
    expect(shell.requestsOf('GET /v1/workspaces').slice(1)).toEqual([
      { operation: 'GET /v1/workspaces', query: { limit: 50, cursor: SECOND } },
      { operation: 'GET /v1/workspaces', query: { limit: 50, cursor: SECOND } },
    ]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_008_an_answered_failure_shows_load_more_again_and_says_nothing', async () => {
  const shell = shellReplying(workspacesPage(SECOND, ACME), {
    kind: 'answered',
    code: 'request.second_factor_setup_required',
  });
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(1);

  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2));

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
  const shell = shellReplying(
    workspacesRead(ACME, SIDE_PROJECT),
    workspacesRead(SIDE_PROJECT),
    workspacesRead(ACME, SIDE_PROJECT),
  );
  await drawControl(shell);
  await openSwitcher();
  await rowsShown(2);

  await userEvent.type(field(), 'S');
  expect(await rowsShown(1)).toEqual(['Side Project']);
  await userEvent.clear(field());

  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf('GET /v1/workspaces')).toEqual([
    FIRST_PAGE,
    { operation: 'GET /v1/workspaces', query: { limit: 50, search: 'S' } },
    FIRST_PAGE,
  ]);
});

test('workspaces_009_a_search_reads_once_300_milliseconds_after_the_last_change_of_the_field', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT), workspacesRead(ACME));
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(2);
  // The clock of the wait, and not the frames of animation, which React Aria's focus waits for.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  const person = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  await person.type(field(), 'acm');
  moveClock(250);
  await person.type(field(), 'e');
  moveClock(299);

  expect(shell.requestsOf('GET /v1/workspaces')).toEqual([FIRST_PAGE]);
  expect(within(switcher).getByText('Searching')).toBeDefined();
  moveClock(1);
  expect(shell.requestsOf('GET /v1/workspaces')).toEqual([
    FIRST_PAGE,
    { operation: 'GET /v1/workspaces', query: { limit: 50, search: 'acme' } },
  ]);
  vi.useRealTimers();
  expect(await rowsShown(1)).toEqual(['Acme']);
});

test('workspaces_009_the_answer_of_a_read_sent_before_a_change_of_the_field_is_dropped', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT), { kind: 'waits' });
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(2);
  await userEvent.type(field(), 'S');
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  const person = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await person.type(field(), 'x');

  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(SIDE_PROJECT)));

  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expect(within(switcher).getByText('Searching')).toBeDefined();
  expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2);
  vi.useRealTimers();
});

test('workspaces_009_while_a_search_is_read_the_rows_stay_with_searching_as_a_status', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT), { kind: 'waits' });
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(2);
  expect(within(switcher).queryByText('Searching')).toBeNull();

  await userEvent.type(field(), 'S');
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2));

  const searching = within(switcher).getByText('Searching');
  const status = searching.closest('[role="status"]') as HTMLElement;
  expect(status).not.toBeNull();
  expect(within(status).queryByRole('status', { hidden: true })).not.toBeNull();
  expectRightBeside(within(switcher).getByText('Workspaces'), status);
  expect(await rowsShown(2)).toEqual(['Acme', 'Side Project']);
  expectNoBars(switcher);
  await expectAccessible(switcher);
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(SIDE_PROJECT)));
  expect(await rowsShown(1)).toEqual(['Side Project']);
  expect(within(switcher).queryByText('Searching')).toBeNull();
  expect(within(status).queryByRole('status', { hidden: true })).toBeNull();
});

test('workspaces_009_searching_goes_once_the_read_of_a_search_ends_with_a_failure', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT), { kind: 'waits' });
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(2);
  await userEvent.type(field(), 'S');
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2));
  expect(within(switcher).getByText('Searching')).toBeDefined();

  await act(async () => shell.answerWaiting('GET /v1/workspaces', { kind: 'no_answer' }));

  expect(await within(switcher).findByText("Couldn't load your workspaces")).toBeDefined();
  expect(within(switcher).queryByText('Searching')).toBeNull();
});

test('workspaces_009_the_answer_of_a_first_page_read_before_a_later_one_is_dropped', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT), { kind: 'waits' });
  await drawControl(shell);
  await openSwitcher();
  await rowsShown(2);
  await userEvent.type(field(), 'a');
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2));
  await userEvent.type(field(), 'c');
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(3));

  await act(async () => shell.answerNewestWaiting('GET /v1/workspaces', workspacesRead(ACME)));
  expect(await rowsShown(1)).toEqual(['Acme']);
  await act(async () =>
    shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT, ACME_LABS)),
  );

  expect(await rowsShown(1)).toEqual(['Acme']);
});

test('workspaces_009_the_answer_of_a_first_page_read_before_another_read_of_it_with_the_same_words_is_dropped', async () => {
  const shell = shellReplying(workspacesRead(ACME, SIDE_PROJECT), { kind: 'waits' });
  await drawControl(shell);
  await openSwitcher();
  await rowsShown(2);
  // A frame that may change the person's workspaces reads the first page again with the field's
  // words, which stay as they were (WORKSPACES-019).
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2));
  await act(() => shell.frame(membershipCreated(ACME_LABS.id)));
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(3));

  await act(async () => shell.answerNewestWaiting('GET /v1/workspaces', workspacesRead(SIDE_PROJECT)));
  expect(await rowsShown(1)).toEqual(['Side Project']);
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME_LABS)));

  expect(await rowsShown(1)).toEqual(['Side Project']);
  expect(shell.requestsOf('GET /v1/workspaces').slice(1)).toEqual([FIRST_PAGE, FIRST_PAGE]);
});

test('workspaces_009_the_answer_of_a_next_page_that_follows_a_first_page_read_before_a_later_one_is_dropped', async () => {
  const shell = shellReplying(workspacesPage(SECOND, ACME), { kind: 'waits' });
  await drawControl(shell);
  const switcher = await openSwitcher();
  await rowsShown(1);
  await userEvent.click(within(switcher).getByRole('button', { name: 'Load more' }));
  await userEvent.type(field(), 'S');
  await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(3));

  await act(async () => shell.answerNewestWaiting('GET /v1/workspaces', workspacesRead(SIDE_PROJECT)));
  expect(await rowsShown(1)).toEqual(['Side Project']);
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME_LABS)));

  expect(await rowsShown(1)).toEqual(['Side Project']);
});

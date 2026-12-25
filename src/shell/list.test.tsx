import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { expectNoPressTaken, expectWaiting, expectWorking, pressByKey } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  button,
  expectBarsUntilAnswered,
  FAILURES,
  FIRST_PAGE,
  filterNames,
  NEXT_PAGE,
  namesDrawn,
  namesFailed,
  namesField,
  namesFirstReadUnderWay,
  namesFollow,
  namesOf,
  namesOfTwo,
  namesShown,
  namesWithNextPage,
  SECOND,
  searchNames,
  searchOf,
  THIRD,
  typeInWhileTheSearchWaits,
} from '../../tests/window/list';
import { expectAccessible, expectRightUnder, holderOf } from '../../tests/window/page';
import type { Reply } from '../../tests/window/shell';
import {
  ACME,
  ACME_LABS,
  LIST,
  NORTHWIND,
  SIDE_PROJECT,
  workspacesPage,
  workspacesRead,
} from '../../tests/window/workspaces';

test('shell_092_a_list_reads_its_first_page_as_it_is_drawn_with_no_search_and_shows_its_rows_in_the_answers_order', async () => {
  const shell = await namesFirstReadUnderWay();
  expect(screen.getByText('Bars')).toBeDefined();

  await act(async () => shell.answerWaiting(LIST, workspacesRead(NORTHWIND, ACME)));

  expect(await namesShown(2)).toEqual(['Northwind', 'Acme']);
  expect(screen.queryByText('Bars')).toBeNull();
  expect(shell.requestsOf(LIST)).toHaveLength(1);
});

test('shell_092_a_failure_of_each_kind_shows_the_note_whose_try_again_reads_the_first_page_again_with_bars', async () => {
  for (const failure of FAILURES) {
    const shell = namesDrawn(failure, { kind: 'waits' });
    expect(await screen.findByText("Couldn't load the names")).toBeDefined();
    expect(screen.queryByText('Bars')).toBeNull();

    await userEvent.click(button('Try again'));

    await expectBarsUntilAnswered(shell);
    expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, FIRST_PAGE]);
    undrawAndRemoveStandInShell();
  }
});

test('shell_092_where_the_note_shows_another_read_of_the_first_page_that_fails_has_it_say_that_failure', async () => {
  for (const readAgain of [namesFollow, () => searchNames('S'), filterNames]) {
    const shell = await namesFailed({ kind: 'no_answer' });
    expect(screen.getByRole('alert').textContent).toContain('quote reference');

    await readAgain(shell);

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe(
        "Couldn't load the namesCheck your connection, then try again.",
      ),
    );
    undrawAndRemoveStandInShell();
  }
});

test('shell_092_try_again_reads_the_first_page_with_the_search_that_the_field_holds', async () => {
  const shell = await namesOfTwo(INTERNAL_ERROR, workspacesRead(SIDE_PROJECT));
  await searchNames('S');
  await screen.findByText("Couldn't load the names");

  await userEvent.click(button('Try again'));

  expect(await namesShown(1)).toEqual(['Side Project']);
  expect(shell.requestsOf(LIST).at(-1)).toEqual(searchOf('S'));
});

test('shell_092_try_again_during_the_wait_after_a_change_of_the_search_reads_at_once_in_the_place_of_the_waits_read', async () => {
  const shell = await namesFailed({ kind: 'waits' });
  const person = await typeInWhileTheSearchWaits(namesField(), 'S');

  await person.click(button('Try again'));

  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('S')]);
  moveClock(300);
  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('S')]);
  vi.useRealTimers();
});

test('shell_093_an_item_that_two_pages_or_one_page_hold_twice_shows_in_one_row_where_the_last_has_it', async () => {
  const joinedBefore = { ...ACME, joined_at: '2026-01-01T10:00:00Z' };
  await namesWithNextPage([ACME, SIDE_PROJECT], workspacesRead(joinedBefore));
  await userEvent.click(button('Load more'));
  expect(await namesShown(2)).toEqual(['Side Project', 'Acme']);
  undrawAndRemoveStandInShell();

  namesDrawn(workspacesRead(ACME, ACME, SIDE_PROJECT));

  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
});

test('shell_093_load_more_reads_the_next_page_and_adds_its_rows_under_those_there', async () => {
  const shell = await namesWithNextPage(
    [NORTHWIND],
    workspacesPage(THIRD, ACME, SIDE_PROJECT),
    workspacesRead(ACME_LABS),
  );
  await expectAccessible(screen.getByRole('main'));

  await userEvent.click(button('Load more'));
  expect(await namesShown(3)).toEqual(['Northwind', 'Acme', 'Side Project']);
  expectRightUnder(button('Load more'), screen.getByRole('list', { name: 'Names' }));
  await userEvent.click(button('Load more'));

  expect(await namesShown(4)).toEqual(['Northwind', 'Acme', 'Side Project', 'acme labs']);
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  expect(shell.requestsOf(LIST)).toEqual([
    FIRST_PAGE,
    NEXT_PAGE,
    { operation: LIST, query: { limit: 50, cursor: THIRD } },
  ]);
});

test('shell_093_where_the_first_page_holds_no_next_cursor_no_load_more_shows', async () => {
  await namesOf([ACME]);

  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
});

test('shell_093_while_the_first_page_is_read_and_where_its_read_failed_no_load_more_shows', async () => {
  const shell = await namesFirstReadUnderWay();

  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  await act(async () => shell.answerWaiting(LIST, INTERNAL_ERROR));
  expect(await screen.findByText("Couldn't load the names")).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
});

test('shell_093_enter_and_space_on_load_more_read_the_next_page', async () => {
  for (const key of ['{Enter}', ' ']) {
    await namesWithNextPage([ACME], workspacesRead(SIDE_PROJECT));

    await pressByKey(button('Load more'), key);

    expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
    undrawAndRemoveStandInShell();
  }
});

test('shell_093_while_load_more_reads_it_shows_loading_and_takes_no_press_and_the_rows_stay', async () => {
  const shell = await namesWithNextPage([ACME, SIDE_PROJECT], { kind: 'waits' });
  const more = button('Load more');

  await userEvent.click(more);

  const loading = button('Loading');
  expect(loading).toBe(more);
  expectWorking(loading, true);
  await expectAccessible(screen.getByRole('main'));
  await expectNoPressTaken(userEvent.setup(), loading, () => shell.requestsOf(LIST), [FIRST_PAGE, NEXT_PAGE]);
  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
});

test('shell_093_load_more_reads_with_the_search_that_the_field_held_as_the_first_page_was_read', async () => {
  const shell = await namesOfTwo(workspacesPage(SECOND, ACME), { kind: 'waits' });
  await searchNames('Ac');
  await namesShown(1);
  // A later search, which waits, so that the field holds words that the rows were not read with.
  const person = await typeInWhileTheSearchWaits(namesField(), 'x');

  await person.click(button('Load more'));

  expect(shell.requestsOf(LIST).at(-1)).toEqual(searchOf('Ac', SECOND));
  vi.useRealTimers();
});

test('shell_094_after_a_refusal_that_asks_to_wait_load_more_waits_with_its_line_under_it', async () => {
  const shell = await namesWithNextPage([ACME], { kind: 'waits' }, workspacesRead(SIDE_PROJECT));
  const more = button('Load more');
  const person = personWithClock();

  await person.click(more);
  await act(async () => shell.answerWaiting(LIST, TOO_MANY));

  const line = screen.getByText('Too many tries. You can try again in 12 minutes.');
  expect(line.getAttribute('role')).toBe('status');
  expectRightUnder(line, more);
  expectWaiting(more, true);
  expect(screen.queryByText("Couldn't load more.")).toBeNull();
  await expectAccessible(screen.getByRole('main'));
  const reads = () => shell.requestsOf(LIST);
  await expectNoPressTaken(person, more, reads, [FIRST_PAGE, NEXT_PAGE]);
  moveClock(719_999);
  expectRightUnder(screen.getByText('Too many tries. You can try again in 1 minute.'), more);
  expectWaiting(more, true);
  await expectNoPressTaken(person, more, reads, [FIRST_PAGE, NEXT_PAGE]);
  moveClock(1);
  expect(screen.queryByText(/Too many tries/)).toBeNull();
  expectWaiting(more, false);
  vi.useRealTimers();
  await userEvent.click(button('Load more'));
  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, NEXT_PAGE, NEXT_PAGE]);
});

test('shell_094_another_failure_shows_couldnt_load_more_whose_try_again_reads_the_next_page_again', async () => {
  // Each failure of another kind than an answered one, and a refusal of `request.rate_limited`
  // that asks for no wait.
  const failures: Reply[] = [
    ...FAILURES.filter((failure) => failure.kind !== 'answered'),
    { kind: 'refusal', status: 429, code: 'request.rate_limited' },
  ];
  for (const failure of failures) {
    const shell = await namesWithNextPage([ACME, SIDE_PROJECT], failure, workspacesRead(ACME_LABS));

    await userEvent.click(button('Load more'));

    const line = await screen.findByRole('alert');
    expect(line.textContent).toBe("Couldn't load more.");
    // In `Load more`'s place: what holds the line and `Try again` stands right under the rows.
    expectRightUnder(holderOf(line, button('Try again')), screen.getByRole('list', { name: 'Names' }));
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
    await expectAccessible(screen.getByRole('main'));
    await userEvent.click(button('Try again'));
    expect(await namesShown(3)).toEqual(['Acme', 'Side Project', 'acme labs']);
    expect(shell.requestsOf(LIST).slice(1)).toEqual([NEXT_PAGE, NEXT_PAGE]);
    undrawAndRemoveStandInShell();
  }
});

test('shell_093_a_first_page_read_after_a_next_page_failed_shows_load_more_in_the_place_of_couldnt_load_more_once_it_answers', async () => {
  for (const readAgain of [namesFollow, () => searchNames('S'), filterNames]) {
    const shell = await namesWithNextPage([ACME], INTERNAL_ERROR, { kind: 'waits' });
    await userEvent.click(button('Load more'));
    await screen.findByText("Couldn't load more.");

    await readAgain(shell);

    expect(screen.getByText("Couldn't load more.")).toBeDefined();
    await act(async () => shell.answerWaiting(LIST, workspacesPage(THIRD, SIDE_PROJECT)));
    expect(await namesShown(1)).toEqual(['Side Project']);
    expect(screen.queryByText("Couldn't load more.")).toBeNull();
    expectWorking(button('Load more'), false);
    undrawAndRemoveStandInShell();
  }
});

test('shell_094_an_answered_failure_shows_load_more_again_and_says_nothing', async () => {
  const shell = await namesWithNextPage([ACME], {
    kind: 'answered',
    code: 'request.second_factor_setup_required',
  });

  await userEvent.click(button('Load more'));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  await waitFor(() => expectWorking(button('Load more'), false));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByText(/Too many tries/)).toBeNull();
  expect(await namesShown(1)).toEqual(['Acme']);
});

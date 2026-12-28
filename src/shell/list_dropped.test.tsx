import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { expectWorking } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  button,
  expectBarsUntilAnswered,
  FAILURES,
  FIRST_PAGE,
  filterNames,
  NEXT_PAGE,
  namesFailed,
  namesField,
  namesFirstReadUnderWay,
  namesFollow,
  namesOfTwo,
  namesSearchUnderWay,
  namesShown,
  namesWithNextPage,
  SECOND,
  searchNames,
  searchOf,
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

/** What sends another read of the first page, with the words of the search that the one before it held. */
const LATER: readonly ((shell: StandInShell) => Promise<void>)[] = [namesFollow, filterNames];

/**
 * Draws the list of Acme with a next page, whose read waits, presses `Load more` and searches for
 * `S`: gives the stand-in, which then holds the read of the next page and, after it, the search's.
 */
async function nextPageReadThenSearched(): Promise<StandInShell> {
  const shell = await namesWithNextPage([ACME], { kind: 'waits' });
  await userEvent.click(button('Load more'));
  await searchNames('S');
  expect(shell.requestsOf(LIST)).toHaveLength(3);
  return shell;
}

/**
 * Draws the list of Acme and Side Project, whose reads after the first wait, and has it follow a
 * frame twice: gives the stand-in, which then holds two reads of the first page.
 */
async function namesOfTwoReadTwiceMore(): Promise<StandInShell> {
  const shell = await namesOfTwo({ kind: 'waits' });
  await namesFollow(shell);
  await namesFollow(shell);
  return shell;
}

test('shell_095_the_answer_of_a_read_sent_before_a_change_of_the_field_is_dropped', async () => {
  const shell = await namesSearchUnderWay('S');
  await typeInWhileTheSearchWaits(namesField(), 'x');

  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(screen.getByText('Searching')).toBeDefined();
  expect(shell.requestsOf(LIST)).toHaveLength(2);
  vi.useRealTimers();
});

test('shell_095_a_failure_of_a_read_sent_before_a_change_of_the_field_is_dropped', async () => {
  for (const failure of FAILURES) {
    const shell = await namesSearchUnderWay('S');
    await typeInWhileTheSearchWaits(namesField(), 'x');

    await act(async () => shell.answerWaiting(LIST, failure));

    expect(screen.queryByText("Couldn't load the names")).toBeNull();
    expect(screen.getByText('Searching')).toBeDefined();
    expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
    expect(shell.requestsOf(LIST)).toHaveLength(2);
    vi.useRealTimers();
    undrawAndRemoveStandInShell();
  }
});

test('shell_095_the_answer_of_a_first_page_read_before_a_later_one_is_dropped', async () => {
  const shell = await namesSearchUnderWay('e');
  await searchNames('c');
  expect(shell.requestsOf(LIST)).toHaveLength(3);

  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await namesShown(1)).toEqual(['Side Project']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME, SIDE_PROJECT, ACME_LABS)));

  expect(await namesShown(1)).toEqual(['Side Project']);
});

/** Answers the newest read that waits, and then the one that was sent first, and fails unless the names stay the newest's. */
async function expectTheOlderReadDropped(shell: StandInShell): Promise<void> {
  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await namesShown(1)).toEqual(['Side Project']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));
  expect(await namesShown(1)).toEqual(['Side Project']);
}

test('shell_095_the_answer_of_a_first_page_read_before_another_read_of_it_with_the_same_words_is_dropped', async () => {
  const shell = await namesOfTwoReadTwiceMore();

  await expectTheOlderReadDropped(shell);
  expect(shell.requestsOf(LIST).slice(1)).toEqual([FIRST_PAGE, FIRST_PAGE]);
});

test('shell_095_the_answer_of_a_first_page_read_before_another_read_of_it_that_is_under_way_is_dropped', async () => {
  const shell = await namesOfTwoReadTwiceMore();

  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));

  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await namesShown(1)).toEqual(['Side Project']);
});

test('shell_095_the_answer_of_a_next_page_that_follows_a_first_page_read_before_a_later_one_is_dropped', async () => {
  const shell = await nextPageReadThenSearched();

  await expectTheOlderReadDropped(shell);
});

test('shell_095_a_failure_of_a_next_page_that_follows_a_first_page_read_before_a_later_one_is_dropped', async () => {
  for (const failure of [...FAILURES, TOO_MANY]) {
    const shell = await nextPageReadThenSearched();
    await act(async () => shell.answerNewestWaiting(LIST, workspacesPage(SECOND, SIDE_PROJECT)));
    expect(await namesShown(1)).toEqual(['Side Project']);

    await act(async () => shell.answerWaiting(LIST, failure));

    expect(screen.queryByRole('alert')).toBeNull();
    expectWorking(button('Load more'), false);
    expect(await namesShown(1)).toEqual(['Side Project']);
    undrawAndRemoveStandInShell();
  }
});

test('shell_096_the_answer_of_a_search_sent_before_that_read_is_dropped', async () => {
  const shell = await namesSearchUnderWay('e');

  await namesFollow(shell);
  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(ACME_LABS)));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await namesShown(1)).toEqual(['acme labs']);
  expect(screen.queryByText('Searching')).toBeNull();
});

test('shell_098_the_answer_of_a_read_sent_before_a_choice_is_dropped', async () => {
  const shell = await namesSearchUnderWay('e');
  await filterNames();

  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(ACME)));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await namesShown(1)).toEqual(['Acme']);
});

test('shell_095_a_failure_of_a_first_page_read_before_another_read_of_it_is_dropped', async () => {
  for (const later of LATER) {
    for (const failure of FAILURES) {
      const shell = await namesFirstReadUnderWay();
      await later(shell);
      expect(shell.requestsOf(LIST)).toHaveLength(2);

      await act(async () => shell.answerWaiting(LIST, failure));

      await expectBarsUntilAnswered(shell);
      undrawAndRemoveStandInShell();
    }
  }
});

test('shell_095_the_answer_and_the_failure_of_a_next_page_that_was_asked_for_before_another_read_of_the_first_are_dropped', async () => {
  for (const later of LATER) {
    for (const next of [workspacesRead(ACME_LABS), INTERNAL_ERROR]) {
      const shell = await namesWithNextPage([ACME], { kind: 'waits' }, { kind: 'waits' });
      await userEvent.click(button('Load more'));
      await later(shell);
      expect(shell.requestsOf(LIST)).toHaveLength(3);
      await act(async () => shell.answerNewestWaiting(LIST, workspacesPage(SECOND, SIDE_PROJECT)));
      expect(await namesShown(1)).toEqual(['Side Project']);

      await act(async () => shell.answerWaiting(LIST, next));

      expect(await namesShown(1)).toEqual(['Side Project']);
      expect(screen.queryByRole('alert')).toBeNull();
      expectWorking(button('Load more'), false);
      undrawAndRemoveStandInShell();
    }
  }
});

test('shell_095_the_answer_and_the_failure_of_a_next_page_that_come_during_the_wait_after_a_change_of_the_search_or_while_a_later_first_page_is_read_are_dropped', async () => {
  const changes: readonly ((shell: StandInShell) => Promise<unknown>)[] = [
    () => typeInWhileTheSearchWaits(namesField(), 'S'),
    ...LATER,
  ];
  for (const change of changes) {
    for (const next of [workspacesRead(ACME_LABS), INTERNAL_ERROR, TOO_MANY]) {
      const shell = await namesWithNextPage([ACME], { kind: 'waits' });
      await userEvent.click(button('Load more'));
      await change(shell);

      await act(async () => shell.answerWaiting(LIST, next));

      expect(await namesShown(1)).toEqual(['Acme']);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByText(/Too many tries/)).toBeNull();
      vi.useRealTimers();
      undrawAndRemoveStandInShell();
    }
  }
});

test('shell_095_a_next_page_read_before_a_frames_read_that_failed_is_dropped_and_one_read_after_it_adds_its_rows', async () => {
  for (const older of [workspacesRead(ACME_LABS), INTERNAL_ERROR, TOO_MANY]) {
    const shell = await namesWithNextPage([ACME], { kind: 'waits' });
    await userEvent.click(button('Load more'));
    await namesFollow(shell);
    await act(async () => shell.answerNewestWaiting(LIST, INTERNAL_ERROR));

    await act(async () => shell.answerWaiting(LIST, older));

    expect(await namesShown(1)).toEqual(['Acme']);
    expect(screen.queryByRole('alert')).toBeNull();
    expectWorking(button('Load more'), false);
    shell.replies(LIST, workspacesRead(SIDE_PROJECT));
    await userEvent.click(button('Load more'));
    expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
    undrawAndRemoveStandInShell();
  }
});

test('shell_095_the_answer_of_a_first_page_that_comes_once_a_later_read_of_it_failed_is_dropped', async () => {
  const shell = await namesOfTwoReadTwiceMore();
  await act(async () => shell.answerNewestWaiting(LIST, INTERNAL_ERROR));

  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));

  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
});

test('shell_095_the_failure_of_a_first_page_that_comes_once_a_later_read_of_it_answered_or_failed_is_dropped', async () => {
  for (const [later, shows] of [
    [workspacesRead(), 'No names'],
    [{ kind: 'no_answer' }, 'Check your connection, then try again.'],
  ] as const) {
    const shell = await namesFirstReadUnderWay();
    await namesFollow(shell);
    await act(async () => shell.answerNewestWaiting(LIST, later));
    await screen.findByText(shows);

    await act(async () => shell.answerWaiting(LIST, INTERNAL_ERROR));

    expect(screen.getByText(shows)).toBeDefined();
    expect(screen.queryByText(/quote reference/)).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('shell_095_the_foot_says_loading_on_where_the_search_or_a_filter_changes_while_a_next_page_is_read', async () => {
  const changes = [() => typeInWhileTheSearchWaits(namesField(), 'S'), () => searchNames('S'), filterNames];
  for (const change of changes) {
    await namesWithNextPage([ACME], { kind: 'waits' });
    await userEvent.click(button('Load more'));

    await change();

    expectWorking(button('Loading'), true);
    expect(screen.getByText('Searching')).toBeDefined();
    vi.useRealTimers();
    undrawAndRemoveStandInShell();
  }
});

test('shell_095_a_change_of_the_search_while_the_bars_of_the_first_read_stand_has_searching_beside_them_and_drops_that_read', async () => {
  for (const answer of [workspacesRead(ACME), INTERNAL_ERROR]) {
    const shell = await namesFirstReadUnderWay();
    await typeInWhileTheSearchWaits(namesField(), 'S');
    expect(screen.getByText('Bars')).toBeDefined();
    expect(screen.getByText('Searching')).toBeDefined();

    await act(async () => shell.answerWaiting(LIST, answer));

    expect(screen.getByText('Bars')).toBeDefined();
    moveClock(200);
    vi.useRealTimers();
    await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
    expect(await namesShown(1)).toEqual(['Side Project']);
    expect(screen.queryByText('Searching')).toBeNull();
    expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('S')]);
    undrawAndRemoveStandInShell();
  }
});

test('shell_098_a_choice_of_a_filter_while_the_bars_of_the_first_read_stand_has_searching_beside_them_and_drops_that_read', async () => {
  const shell = await namesFirstReadUnderWay();

  await filterNames();

  expect(screen.getByText('Bars')).toBeDefined();
  expect(screen.getByText('Searching')).toBeDefined();
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));
  expect(screen.getByText('Bars')).toBeDefined();
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await namesShown(1)).toEqual(['Side Project']);
  expect(screen.queryByText('Searching')).toBeNull();
});

/** Answers the newest waiting read of the list on `shell` with `next`, and fails unless the list of Acme shows nothing of it. */
async function expectNextPageDropped(
  shell: StandInShell,
  next: Parameters<StandInShell['answerNewestWaiting']>[1],
): Promise<void> {
  await act(async () => shell.answerNewestWaiting(LIST, next));

  expect(await namesShown(1)).toEqual(['Acme']);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByText(/Too many tries/)).toBeNull();
}

test('shell_095_a_next_page_that_is_asked_for_during_the_wait_after_a_change_of_the_search_or_while_a_later_first_page_is_read_is_dropped', async () => {
  for (const next of [workspacesRead(ACME_LABS), INTERNAL_ERROR, TOO_MANY]) {
    const searched = await namesWithNextPage([ACME], { kind: 'waits' });
    const person = await typeInWhileTheSearchWaits(namesField(), 'S');
    await person.click(button('Load more'));
    expect(searched.requestsOf(LIST).at(-1)).toEqual(NEXT_PAGE);
    await expectNextPageDropped(searched, next);
    vi.useRealTimers();
    undrawAndRemoveStandInShell();

    for (const later of LATER) {
      const shell = await namesWithNextPage([ACME], { kind: 'waits' });
      await later(shell);
      await userEvent.click(button('Load more'));
      expect(shell.requestsOf(LIST).at(-1)).toEqual(NEXT_PAGE);
      await expectNextPageDropped(shell, next);
      undrawAndRemoveStandInShell();
    }
  }
});

test('shell_095_a_read_of_a_frame_or_of_a_search_that_a_press_of_try_again_follows_is_dropped', async () => {
  for (const older of [namesFollow, () => searchNames('S')]) {
    for (const answer of [workspacesRead(SIDE_PROJECT), { kind: 'no_answer' } as const]) {
      const shell = await namesFailed({ kind: 'waits' });
      await older(shell);
      await userEvent.click(button('Try again'));
      expect(shell.requestsOf(LIST)).toHaveLength(3);

      await act(async () => shell.answerWaiting(LIST, answer));

      expect(screen.getByText('Bars')).toBeDefined();
      expect(screen.queryByText("Couldn't load the names")).toBeNull();
      await act(async () => shell.answerWaiting(LIST, workspacesRead({ ...NORTHWIND, name: 'Northwinds' })));
      expect(await namesShown(1)).toEqual(['Northwinds']);
      undrawAndRemoveStandInShell();
    }
  }
});

test('shell_093_a_press_of_load_more_as_a_read_answers_the_last_page_before_the_list_shows_it_reads_nothing', async () => {
  const shell = await namesWithNextPage([ACME], { kind: 'waits' });
  await namesFollow(shell);
  const loadMore = button('Load more');

  await act(async () => {
    shell.answerWaiting(LIST, workspacesRead(ACME, SIDE_PROJECT));
    await settled();
    loadMore.click();
  });

  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf(LIST)).toHaveLength(2);
});

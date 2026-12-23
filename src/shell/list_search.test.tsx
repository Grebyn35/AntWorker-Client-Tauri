import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  changeTheSearch,
  FAILURES,
  FIRST_PAGE,
  filteredBy,
  filterNames,
  NEXT_PAGE,
  namesDrawn,
  namesField,
  namesFollow,
  namesOf,
  namesOfTwo,
  namesSearchUnderWay,
  namesShown,
  namesWithNextPage,
  SECOND,
  searchNames,
  searchOf,
  typeInWhileTheSearchWaits,
} from '../../tests/window/list';
import { expectAccessible, expectWorking, moveClock, personWithTimers } from '../../tests/window/page';
import {
  ACME,
  ACME_LABS,
  LIST,
  SIDE_PROJECT,
  workspacesPage,
  workspacesRead,
} from '../../tests/window/workspaces';

afterEach(undrawAndRemoveStandInShell);

/** The button named `name`. */
function button(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

test('shell_095_a_change_of_the_search_reads_the_first_page_with_it_and_without_it_once_empty', async () => {
  const shell = await namesOfTwo(workspacesRead(SIDE_PROJECT), workspacesRead(ACME, SIDE_PROJECT));

  await searchNames('S');
  expect(await namesShown(1)).toEqual(['Side Project']);
  await changeTheSearch((person) => person.clear(namesField()));

  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('S'), FIRST_PAGE]);
});

test('shell_095_a_search_reads_once_300_milliseconds_after_the_last_change_of_the_field', async () => {
  const shell = await namesOfTwo(workspacesRead(ACME));
  const person = personWithTimers();

  await person.type(namesField(), 'acm');
  moveClock(250);
  await person.type(namesField(), 'e');
  moveClock(299);

  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE]);
  expect(screen.getByText('Searching')).toBeDefined();
  moveClock(1);
  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('acme')]);
  vi.useRealTimers();
  expect(await namesShown(1)).toEqual(['Acme']);
});

test('shell_095_a_change_of_the_search_reads_nothing_where_the_list_goes_before_300_milliseconds_pass', async () => {
  const shell = await namesOfTwo();
  await typeInWhileTheSearchWaits(namesField(), 'S');

  // The stand-in stays, so that it would hold a read that the wait sent after the list went.
  undraw();
  moveClock(300);
  vi.useRealTimers();

  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE]);
});

test('shell_095_while_a_search_is_read_the_rows_stay_with_searching_as_a_status', async () => {
  const shell = await namesOfTwo({ kind: 'waits' });
  expect(screen.queryByText('Searching')).toBeNull();

  await searchNames('S');
  expect(shell.requestsOf(LIST)).toHaveLength(2);

  const status = screen.getByText('Searching').closest('[role="status"]') as HTMLElement;
  expect(status).not.toBeNull();
  expect(within(status).queryByRole('status', { hidden: true })).not.toBeNull();
  // The spinner's own status, which a screen reader doesn't hear beside `Searching`.
  expect(within(status).queryByRole('status')).toBeNull();
  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(screen.queryByText('Bars')).toBeNull();
  await expectAccessible(screen.getByRole('main'));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await namesShown(1)).toEqual(['Side Project']);
  expect(screen.queryByText('Searching')).toBeNull();
  expect(within(status).queryByRole('status', { hidden: true })).toBeNull();
});

test('shell_095_searching_goes_once_the_read_of_a_search_ends_with_a_failure', async () => {
  const shell = await namesSearchUnderWay('S');
  expect(screen.getByText('Searching')).toBeDefined();

  await act(async () => shell.answerWaiting(LIST, { kind: 'no_answer' }));

  expect(await screen.findByText("Couldn't load the names")).toBeDefined();
  expect(screen.queryByText('Searching')).toBeNull();
});

test('shell_095_where_try_again_sends_the_read_of_a_changed_search_the_bars_show_in_the_place_of_searching', async () => {
  namesDrawn(INTERNAL_ERROR, { kind: 'waits' });
  await screen.findByText("Couldn't load the names");
  const person = await typeInWhileTheSearchWaits(namesField(), 'S');
  expect(screen.getByText('Searching')).toBeDefined();

  await person.click(button('Try again'));

  expect(screen.getByText('Bars')).toBeDefined();
  expect(screen.queryByText('Searching')).toBeNull();
  vi.useRealTimers();
});

test('shell_095_where_a_frame_reads_the_first_page_with_the_changed_search_before_the_wait_ends_searching_shows_until_that_read_ends', async () => {
  const shell = await namesOfTwo({ kind: 'waits' });
  await typeInWhileTheSearchWaits(namesField(), 'ac');
  expect(screen.getByText('Searching')).toBeDefined();

  await namesFollow(shell);

  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('ac')]);
  expect(screen.getByText('Searching')).toBeDefined();
  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));
  expect(await namesShown(1)).toEqual(['acme labs']);
  expect(screen.queryByText('Searching')).toBeNull();
  vi.useRealTimers();
});

test('shell_095_where_a_frame_reads_the_first_page_again_while_the_read_of_a_changed_search_is_under_way_searching_shows_until_the_frames_read_ends', async () => {
  const shell = await namesSearchUnderWay('S');

  await namesFollow(shell);

  expect(screen.getByText('Searching')).toBeDefined();
  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await namesShown(1)).toEqual(['Side Project']);
  expect(screen.queryByText('Searching')).toBeNull();
  expect(shell.requestsOf(LIST).slice(1)).toEqual([searchOf('S'), searchOf('S')]);
});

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
  const shell = await namesSearchUnderWay('a');
  await searchNames('c');
  expect(shell.requestsOf(LIST)).toHaveLength(3);

  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(ACME)));
  expect(await namesShown(1)).toEqual(['Acme']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME, SIDE_PROJECT, ACME_LABS)));

  expect(await namesShown(1)).toEqual(['Acme']);
});

test('shell_095_the_answer_of_a_first_page_read_before_another_read_of_it_with_the_same_words_is_dropped', async () => {
  const shell = await namesOfTwo({ kind: 'waits' });
  await namesFollow(shell);
  await namesFollow(shell);

  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await namesShown(1)).toEqual(['Side Project']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));

  expect(await namesShown(1)).toEqual(['Side Project']);
  expect(shell.requestsOf(LIST).slice(1)).toEqual([FIRST_PAGE, FIRST_PAGE]);
});

test('shell_095_the_answer_of_a_next_page_that_follows_a_first_page_read_before_a_later_one_is_dropped', async () => {
  const shell = await namesWithNextPage([ACME], { kind: 'waits' });
  await userEvent.click(button('Load more'));
  await searchNames('S');
  expect(shell.requestsOf(LIST)).toHaveLength(3);

  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(SIDE_PROJECT)));
  expect(await namesShown(1)).toEqual(['Side Project']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME_LABS)));

  expect(await namesShown(1)).toEqual(['Side Project']);
});

test('shell_095_a_failure_of_a_next_page_that_follows_a_first_page_read_before_a_later_one_is_dropped', async () => {
  for (const failure of FAILURES) {
    const shell = await namesWithNextPage([ACME], { kind: 'waits' });
    await userEvent.click(button('Load more'));
    await searchNames('S');
    expect(shell.requestsOf(LIST)).toHaveLength(3);
    await act(async () => shell.answerNewestWaiting(LIST, workspacesPage(SECOND, SIDE_PROJECT)));
    expect(await namesShown(1)).toEqual(['Side Project']);

    await act(async () => shell.answerWaiting(LIST, failure));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(button('Load more').getAttribute('aria-disabled')).toBeNull();
    expect(await namesShown(1)).toEqual(['Side Project']);
    undrawAndRemoveStandInShell();
  }
});

test('shell_096_a_list_that_follows_a_frame_reads_its_first_page_with_the_search_that_the_field_holds', async () => {
  const shell = await namesOfTwo(workspacesRead(ACME), workspacesRead(ACME, ACME_LABS));
  await searchNames('ac');
  await namesShown(1);

  await namesFollow(shell);

  expect(await namesShown(2)).toEqual(['Acme', 'acme labs']);
  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('ac'), searchOf('ac')]);
});

test('shell_096_during_the_wait_after_a_change_of_the_search_it_reads_with_the_fields_words_in_its_place', async () => {
  const shell = await namesOfTwo();
  await typeInWhileTheSearchWaits(namesField(), 'ac');

  await namesFollow(shell);

  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, searchOf('ac')]);
  moveClock(300);
  expect(shell.requestsOf(LIST)).toHaveLength(2);
  vi.useRealTimers();
});

test('shell_096_while_that_read_is_under_way_the_list_shows_what_it_showed', async () => {
  const shell = await namesOfTwo({ kind: 'waits' });

  await namesFollow(shell);

  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(screen.queryByText('Searching')).toBeNull();
  expect(screen.queryByText('Bars')).toBeNull();
});

test('shell_096_its_rows_take_the_place_of_every_row_that_showed_those_that_load_more_added_among_them', async () => {
  const shell = await namesWithNextPage([ACME], workspacesRead(SIDE_PROJECT), workspacesRead(ACME_LABS));
  await userEvent.click(button('Load more'));
  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);

  await namesFollow(shell);

  expect(await namesShown(1)).toEqual(['acme labs']);
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
});

test('shell_096_the_answer_of_a_search_sent_before_that_read_is_dropped', async () => {
  const shell = await namesSearchUnderWay('a');

  await namesFollow(shell);
  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(ACME_LABS)));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await namesShown(1)).toEqual(['acme labs']);
  expect(screen.queryByText('Searching')).toBeNull();
});

test('shell_096_where_that_read_fails_of_any_kind_the_rows_that_showed_stay', async () => {
  const shell = await namesOfTwo();

  for (const failure of FAILURES) {
    shell.replies(LIST, failure);
    await namesFollow(shell);
    await act(async () => undefined);

    expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
    expect(screen.queryByText("Couldn't load the names")).toBeNull();
  }
});

test('shell_096_where_that_read_fails_after_the_search_or_a_filter_changed_the_list_shows_the_note_in_place_of_the_rows_of_the_one_before', async () => {
  const changes = [() => searchNames('S'), filterNames];
  for (const change of changes) {
    const shell = await namesOfTwo({ kind: 'waits' }, { kind: 'no_answer' });
    await change();
    expect(screen.getByText('Searching')).toBeDefined();

    await namesFollow(shell);

    expect(await screen.findByText("Couldn't load the names")).toBeDefined();
    expect(screen.queryByText('Acme')).toBeNull();
    expect(screen.queryByText('Searching')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('shell_096_where_that_read_fails_while_load_more_read_load_more_takes_a_press_again', async () => {
  const shell = await namesWithNextPage([ACME], { kind: 'waits' });
  await userEvent.click(button('Load more'));
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(2));

  await namesFollow(shell);
  await act(async () => shell.answerNewestWaiting(LIST, { kind: 'no_answer' }));

  const loadMore = await screen.findByRole('button', { name: 'Load more' });
  expectWorking(loadMore, false);
  expect(await namesShown(1)).toEqual(['Acme']);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  await userEvent.click(loadMore);
  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf(LIST).at(-1)).toEqual(NEXT_PAGE);
});

test('shell_096_where_that_read_fails_load_more_pressed_after_it_adds_the_next_pages_rows', async () => {
  const shell = await namesWithNextPage([ACME], { kind: 'no_answer' }, workspacesRead(SIDE_PROJECT));
  await namesFollow(shell);
  await act(async () => undefined);

  await userEvent.click(button('Load more'));

  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(screen.queryByRole('button', { name: 'Loading' })).toBeNull();
  expect(shell.requestsOf(LIST).at(-1)).toEqual(NEXT_PAGE);
});

test('shell_096_where_that_read_fails_after_a_next_page_failed_couldnt_load_more_stays_under_the_rows_and_its_try_again_adds_the_next_pages_rows', async () => {
  const shell = await namesWithNextPage([ACME], { kind: 'no_answer' });
  await userEvent.click(button('Load more'));
  expect(await screen.findByText("Couldn't load more.")).toBeDefined();

  await namesFollow(shell);
  await act(async () => undefined);

  expect(screen.getByText("Couldn't load more.")).toBeDefined();
  expect(await namesShown(1)).toEqual(['Acme']);
  shell.replies(LIST, workspacesRead(SIDE_PROJECT));
  await userEvent.click(button('Try again'));
  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  expect(shell.requestsOf(LIST).at(-1)).toEqual(NEXT_PAGE);
});

test('shell_096_where_that_read_fails_where_no_rows_showed_the_list_shows_the_note', async () => {
  const shell = namesDrawn({ kind: 'waits' });
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(1));

  await namesFollow(shell);
  await act(async () => shell.answerNewestWaiting(LIST, { kind: 'no_answer' }));

  expect(await screen.findByText("Couldn't load the names")).toBeDefined();
});

test('shell_096_where_that_read_fails_after_an_answer_that_held_no_item_the_list_shows_the_note', async () => {
  const shell = await namesOfNone();

  await namesFollow(shell);

  expect(await screen.findByText("Couldn't load the names")).toBeDefined();
  expect(screen.queryByText('No names')).toBeNull();
});

/** Draws the list of the names whose first read answers none, and whose reads after it get no answer, once it says so. */
async function namesOfNone() {
  const shell = namesDrawn(workspacesRead(), { kind: 'no_answer' });
  expect(await screen.findByText('No names')).toBeDefined();
  return shell;
}

test('shell_098_a_choice_of_a_filter_reads_the_first_page_with_it_at_once_and_with_the_fields_words', async () => {
  const shell = await namesOfTwo(workspacesRead(ACME), workspacesRead(ACME_LABS));
  await searchNames('ac');
  await namesShown(1);

  await filterNames();

  expect(shell.requestsOf(LIST).at(-1)).toEqual(filteredBy({ search: 'ac' }));
  expect(await namesShown(1)).toEqual(['acme labs']);
  expect(shell.requestsOf(LIST)).toHaveLength(3);
});

test('shell_098_a_choice_during_the_wait_after_a_change_of_the_search_reads_with_both_in_the_place_of_the_waits_read', async () => {
  const shell = await namesOfTwo({ kind: 'waits' });
  await typeInWhileTheSearchWaits(namesField(), 'ac');

  await filterNames();

  expect(shell.requestsOf(LIST)).toEqual([FIRST_PAGE, filteredBy({ search: 'ac' })]);
  moveClock(300);
  expect(shell.requestsOf(LIST)).toHaveLength(2);
  vi.useRealTimers();
});

test('shell_098_while_that_read_is_under_way_the_rows_stay_with_searching', async () => {
  const shell = await namesOfTwo({ kind: 'waits' });

  await filterNames();

  expect(screen.getByText('Searching')).toBeDefined();
  expect(await namesShown(2)).toEqual(['Acme', 'Side Project']);
  await act(async () => shell.answerWaiting(LIST, workspacesRead(ACME)));
  expect(await namesShown(1)).toEqual(['Acme']);
  expect(screen.queryByText('Searching')).toBeNull();
});

test('shell_098_the_answer_of_a_read_sent_before_a_choice_is_dropped', async () => {
  const shell = await namesSearchUnderWay('a');
  await filterNames();

  await act(async () => shell.answerNewestWaiting(LIST, workspacesRead(ACME)));
  await act(async () => shell.answerWaiting(LIST, workspacesRead(SIDE_PROJECT)));

  expect(await namesShown(1)).toEqual(['Acme']);
});

test('shell_098_each_read_after_a_choice_holds_it_a_next_page_a_search_try_again_and_a_frames', async () => {
  const shell = await namesOfTwo(
    workspacesPage(SECOND, ACME),
    workspacesRead(ACME_LABS),
    { kind: 'no_answer' },
    workspacesRead(ACME),
    workspacesRead(SIDE_PROJECT),
  );
  await filterNames();
  await namesShown(1);

  await userEvent.click(button('Load more'));
  await namesShown(2);
  await searchNames('a');
  await screen.findByText("Couldn't load the names");
  await userEvent.click(button('Try again'));
  await namesShown(1);
  await namesFollow(shell);

  expect(await namesShown(1)).toEqual(['Side Project']);
  expect(shell.requestsOf(LIST)).toEqual([
    FIRST_PAGE,
    filteredBy(),
    filteredBy({ cursor: SECOND }),
    filteredBy({ search: 'a' }),
    filteredBy({ search: 'a' }),
    filteredBy({ search: 'a' }),
  ]);
});

test('shell_097_a_search_that_finds_nothing_says_so_and_clear_search_does_what_the_area_gives_it', async () => {
  await namesOf([ACME], workspacesRead(), workspacesRead(ACME));
  await changeTheSearch(async (person) => {
    namesField().focus();
    await person.paste('zoe');
  });

  const title = await screen.findByText('No names match “zoe”');
  const line = screen.getByText('Check the spelling, or clear the search.');
  expect(title.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  await expectAccessible(screen.getByRole('main'));
  await changeTheSearch((person) => person.click(button('Clear search')));

  expect(namesField().value).toBe('');
  expect(await namesShown(1)).toEqual(['Acme']);
});

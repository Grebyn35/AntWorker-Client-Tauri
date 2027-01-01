import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, INTERNAL_ERROR } from '../../tests/window/answers';
import { expectTheNextTryAgainToTakeFocus } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  answers,
  asked,
  chooses,
  closes,
  entry,
  filter,
  LOG,
  logDrawn,
  logPage,
  logRead,
  logShown,
  opens,
  rows,
  wordsOfRows,
} from '../../tests/window/entry_list';
import { SECOND } from '../../tests/window/list';
import { expectInOrder, expectNoBars, expectStillBars } from '../../tests/window/page';
import { columnsOf, focusRowOfBars } from '../../tests/window/table';
import { followRegion } from '../components';

/** The table of the log. */
const table = (): HTMLElement => screen.getByRole('grid', { name: 'Activity' });

test('entry_list_001_a_row_of_each_entry_says_when_what_and_from_where_in_the_answers_order', async () => {
  followRegion('SE');

  const shell = await logShown([logRead(entry(1), entry(0, { action: 'sign_in.failed' }))]);

  const title = screen.getByRole('heading', { level: 1 });
  expect(title.textContent).toBe('Activity');
  expectInOrder(title, filter('All actions'), table());
  expect(columnsOf(table())).toEqual(['When', 'What', 'From', 'Details']);
  expect(within(table()).getByText('Details').className).toBe('sr-only');
  expect(wordsOfRows()).toEqual([
    ['3 Dec 2026, 13:02', 'It says sessionsession.created', '203.0.113.7', ''],
    ['3 Dec 2026, 14:02', 'It says sign_insign_in.failed', '203.0.113.7', ''],
  ]);
  expect(asked(shell)).toEqual([{ limit: 50 }]);
});

test('entry_list_001_the_areas_column_of_who_did_it_stands_between_when_and_what', async () => {
  await logShown([logRead(entry(0), entry(1, { actor_user_id: null }))], true);

  expect(columnsOf(table())).toEqual(['When', 'Who', 'What', 'From', 'Details']);
  expect(wordsOfRows().map((row) => row[1])).toEqual(['Somebody', 'Nobody']);
});

test('entry_list_001_an_entry_whose_sentence_waits_shows_a_bar_over_the_name_of_its_action', async () => {
  await logShown([logRead(entry(0, { resource_type: 'reading' }), entry(1))]);

  const [first, second] = rows() as [HTMLElement, HTMLElement];

  expect(within(first).getByRole('rowheader').textContent).toBe('session.created');
  expect(first.querySelectorAll('.skeleton')).toHaveLength(1);
  expectInOrder(first.querySelector('.skeleton') as Element, within(first).getByText('session.created'));
  // No typed letter finds it by the name of its action.
  act(() => second.focus());
  await userEvent.keyboard('se');
  expect(document.activeElement).toBe(second);
  expect(second.querySelector('.skeleton')).toBeNull();
});

test('entry_list_001_an_entry_of_an_action_that_the_area_has_no_words_for_is_passed_over', async () => {
  // Names of an object's own properties, too, which no action has.
  const others = ['export.requested', 'toString', '__proto__'].map((action, at) => entry(at, { action }));

  await logShown([logRead(...others, entry(4))]);

  expect(rows()).toHaveLength(1);
});

test('entry_list_002_the_client_reads_as_its_address_and_the_program_and_the_system_that_it_names', async () => {
  const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)';
  const clients: [string | null, string][] = [
    [`${windows} Chrome/131.0.0.0 Safari/537.36`, ' · Chrome, Windows'],
    [`${windows} Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0`, ' · Edge, Windows'],
    [`${windows} Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0`, ' · Opera, Windows'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0', ' · Firefox, Linux'],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
      ' · Safari, macOS',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
      ' · Chrome, iOS',
    ],
    [
      'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15',
      ' · Firefox, iOS',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 EdgiOS/131.0 Mobile/15E148 Safari/604.1',
      ' · Edge, iOS',
    ],
    [
      'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.0.0',
      ' · Edge, Android',
    ],
    ['Mozilla/5.0 (Android 15; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0', ' · Firefox, Android'],
    ['curl/8.5.0', ''],
    ['Acme-Notes/1.4.2 (Desktop; Windows)', ' · Desktop app, Windows'],
    ['Acme/1.4.2 (Desktop; macOS)', ' · Desktop app, macOS'],
    ['Acme/1.4.2 (Desktop; Linux)', ' · Desktop app, Linux'],
    ['Windows-Planner/1.4.2 (Desktop; macOS)', ' · Desktop app, macOS'],
    ['Acme-Edge/1.4.2 (Desktop; macOS)', ' · Desktop app, macOS'],
    [`${windows} Chrome/64.0.3282.140 Safari/537.36 Edge/18.19045`, ' · Edge, Windows'],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      ' · Safari, iOS',
    ],
    ['Acme/1.4.2 (Windows)', ' · Windows'],
    ['Desktop/1.4.2 (Linux)', ' · Linux'],
    ['Firefox/133.0', ' · Firefox'],
    ['', ''],
    [null, ''],
  ];
  const entries = clients.map(([userAgent], at) =>
    entry(at, { client: { ip: '203.0.113.7', user_agent: userAgent } }),
  );

  await logShown([logRead(...entries, entry(clients.length, { client: null }))]);

  const shown = wordsOfRows().map((row) => row[2]);
  expect(shown).toEqual([...clients.map(([, client]) => `203.0.113.7${client}`), '']);
});

test('entry_list_002_a_log_whose_entries_hold_no_client_has_no_column_of_it_until_one_does', async () => {
  await logShown([logPage(SECOND, entry(0, { client: null })), logRead(entry(1))]);
  expect(columnsOf(table())).toEqual(['When', 'What', 'Details']);

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  await waitFor(() => expect(columnsOf(table())).toEqual(['When', 'What', 'From', 'Details']));
  expect(wordsOfRows().map((row) => row[2])).toEqual(['', '203.0.113.7']);
});

test('entry_list_003_the_next_page_comes_under_the_rows_with_the_focus_on_its_first', async () => {
  const shell = await logShown([logPage(SECOND, entry(0)), logRead(entry(1), entry(2))]);
  expectInOrder(rows()[0] as HTMLElement, screen.getByRole('button', { name: 'Load more' }));

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  await waitFor(() => expect(rows()).toHaveLength(3));
  expect(document.activeElement).toBe(rows()[1]);
  expect(asked(shell)).toEqual([{ limit: 50 }, { limit: 50, cursor: SECOND }]);
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
});

test('entry_list_003_where_the_last_page_leaves_no_row_the_focus_of_the_foot_goes_to_the_first_filter', async () => {
  const passedOver = (number: number) => entry(number, { action: 'export.requested' });
  await logShown([logPage(SECOND, passedOver(0)), logRead(passedOver(1))]);

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull());
  expect(rows()).toEqual([]);
  expect(document.activeElement).toBe(filter('All actions'));
});

test('entry_list_004_still_bars_stand_in_the_place_of_the_filters_and_of_the_rows_while_the_log_is_read', async () => {
  for (const hasWho of [false, true]) {
    const shell = logDrawn([{ kind: 'waits' }], hasWho);
    const loading = await screen.findByRole('grid', { name: 'Activity, loading' });
    expect(columnsOf(loading)).toEqual(['When', ...(hasWho ? ['Who'] : []), 'What', 'From', 'Details']);
    expectStillBars(loading);
    expectInOrder(screen.getByRole('heading', { level: 1 }), loading);
    const heard = within(loading).getAllByRole('rowheader');
    expect(heard.map(({ textContent }) => textContent)).toEqual(['Loading', 'Loading', 'Loading']);
    expect(screen.queryAllByRole('button')).toEqual([]);
    const ofFilters = [...document.querySelectorAll('.h-8.skeleton')];
    expect(ofFilters).toHaveLength(hasWho ? 3 : 2);
    expect(ofFilters.every((bar) => bar.classList.contains('skeleton--none'))).toBe(true);
    expectInOrder(screen.getByRole('heading', { level: 1 }), ...ofFilters, loading);

    await answers(shell, entry(0));

    expectNoBars(document.body);
    undrawAndRemoveStandInShell();
  }
});

test('entry_list_004_a_failed_read_shows_the_note_under_the_filters_whose_try_again_reads_again', async () => {
  for (const failure of failuresOfEachKind('request.second_factor_setup_required')) {
    const shell = logDrawn([failure, failure, { kind: 'waits' }]);
    const note = await screen.findByText("Couldn't load the log");
    expectInOrder(screen.getByRole('heading', { level: 1 }), filter('All actions'), note);
    await expectTheNextTryAgainToTakeFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await act(async () => shell.answerWaiting(LOG, logRead(entry(0))));

    expect(rows()).toHaveLength(1);
    expect(document.activeElement).toBe(filter('All actions'));
    undrawAndRemoveStandInShell();
  }
});

test('entry_list_001_a_typed_word_goes_to_the_row_whose_sentence_starts_with_it', async () => {
  await logShown([logRead(entry(0), entry(1, { action: 'sign_in.failed' }))]);
  act(() => rows()[0]?.focus());
  expect(document.activeElement).toBe(rows()[0]);

  await userEvent.keyboard('It says si');

  expect(document.activeElement).toBe(rows()[1]);
});

test('entry_list_001_a_typed_letter_passes_over_what_an_open_entry_holds', async () => {
  await logShown([logRead(entry(0), entry(1))]);
  const first = rows()[0] as HTMLElement;
  await userEvent.click(within(first).getByRole('button'));
  expect(rows()).toHaveLength(3);
  act(() => first.focus());

  // The words of the lines begin with `Action`, and the column of the button is `Details`.
  await userEvent.keyboard('d');
  await userEvent.keyboard('a');

  expect(document.activeElement).toBe(first);
});

test('shell_161_the_focus_of_a_row_of_the_bars_goes_to_the_first_filter_as_the_list_shows_or_a_note_does', async () => {
  for (const answer of [logRead(entry(0)), INTERNAL_ERROR]) {
    const shell = logDrawn([{ kind: 'waits' }]);
    await screen.findByRole('grid', { name: /loading$/ });
    focusRowOfBars();

    await act(async () => shell.answerWaiting(LOG, answer));

    await waitFor(() => expect(document.activeElement).toBe(filter('All actions')));
    undrawAndRemoveStandInShell();
  }
});

test('shell_161_the_focus_of_a_row_goes_to_the_first_filter_as_what_says_that_nothing_matches_or_a_note_takes_the_rows_place', async () => {
  for (const answer of [logRead(), INTERNAL_ERROR]) {
    const shell = await logShown([logRead(entry(0)), { kind: 'waits' }]);
    await opens('All actions', 'Actions');
    await chooses('Signed in');
    await closes();
    act(() => rows()[0]?.focus());
    expect(document.activeElement).toBe(rows()[0]);

    await act(async () => shell.answerWaiting(LOG, answer));

    await waitFor(() => expect(document.activeElement).toBe(filter('1 action')));
    undrawAndRemoveStandInShell();
  }
});

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { pressByKey } from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  field,
  fileRows,
  filesDrawn,
  filesDrawnFor,
  filesNow,
  filesOf,
  filesOfTwo,
  filesShown,
  filesWithNextPage,
  OWN_FILES,
  OWN_HANDBOOK,
  OWN_LOGO,
  OWN_NOTES,
  OWN_REPORT,
  ownAsked,
  ownPage,
  ownRead,
  rowOf,
  rowsShown,
  SECOND,
  searchFor,
} from '../../tests/window/file_list';
import { changeTheSearch, FAILURES } from '../../tests/window/list';
import {
  expectAccessible,
  expectNoBars,
  expectRightBeside,
  expectRightUnder,
  expectStillBars,
} from '../../tests/window/page';
import { columnsOf, focusRowOfBars } from '../../tests/window/table';
import { followRegion } from '../components';

/** The columns of the table of the files, and of the one of the bars in its place, where the area adds none. */
const COLUMNS = ['Name', 'Size', 'Added', 'Visibility', 'Actions'];

/** The columns with the area's, `Kind`. */
const WITH_KIND = ['Name', 'Size', 'Kind', 'Added', 'Visibility', 'Actions'];

/** The table of the files. */
function table(): HTMLElement {
  return screen.getByRole('grid', { name: 'Files' });
}

/** Fails unless the table's foot, which holds `Load more`, stands right under its rows. */
function expectTheFootUnderTheRows(): void {
  const foot = screen.getByRole('button', { name: 'Load more' }).closest('.table__footer');
  const rows = screen.getByRole('grid', { name: 'Files' }).closest('.table__scroll-container');
  expectRightUnder(foot as Element, rows as Element);
}

test('file_list_001_the_page_shows_its_title_over_a_row_of_each_file_in_the_answers_order', async () => {
  followRegion('SE');
  const shell = await filesOf([OWN_REPORT, OWN_LOGO, OWN_NOTES, OWN_HANDBOOK]);

  const rows = await rowsShown(4);

  expect(rows.map((row) => row.slice(0, 4))).toEqual([
    ['Q3 report.pdf', '1,2 MB', '2 Dec 2026', 'Private'],
    ['logo.png', '48 KB', '28 Nov 2026', 'Public'],
    ['notes.txt', '2 KB', '20 Nov 2026', 'Private'],
    ['handbook.pdf', '3,4 MB', '14 Jun 2026', 'Private'],
  ]);
  expect(columnsOf(table())).toEqual(COLUMNS);
  const hidden = [...table().querySelectorAll('[role="columnheader"] .sr-only')];
  expect(hidden.map((words) => words.textContent)).toEqual(['Actions']);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Files');
  expect(shell.requestsOf(OWN_FILES)).toEqual([ownAsked()]);
});

test('file_list_001_the_column_that_the_area_adds_stands_between_the_size_and_the_day_also_among_the_bars', async () => {
  followRegion('SE');
  const shell = await filesDrawnFor({ column: true }, { kind: 'waits' });
  expect(columnsOf(screen.getByRole('grid', { name: 'Files, loading' }))).toEqual(WITH_KIND);

  await act(async () => shell.answerWaiting(OWN_FILES, ownRead(OWN_REPORT, OWN_LOGO)));

  expect((await rowsShown(2)).map((row) => row.slice(0, 5))).toEqual([
    ['Q3 report.pdf', '1,2 MB', 'application/pdf', '2 Dec 2026', 'Private'],
    ['logo.png', '48 KB', 'image/png', '28 Nov 2026', 'Public'],
  ]);
  expect(columnsOf(table())).toEqual(WITH_KIND);
});

test('file_list_002_while_the_files_are_read_the_page_shows_its_title_over_still_bars_and_nothing_can_be_pressed', async () => {
  const shell = await filesDrawn({ kind: 'waits' });

  const loading = screen.getByRole('grid', { name: 'Files, loading' });

  expect(columnsOf(loading)).toEqual(COLUMNS);
  expect(within(loading).getAllByRole('rowheader', { name: 'Loading' })).toHaveLength(3);
  expectStillBars(screen.getByRole('main'));
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Files');
  const [field] = screen.getByRole('main').querySelectorAll('.skeleton');
  expectRightUnder(field as Element, screen.getByRole('heading', { level: 1 }).parentElement as Element);
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  await expectAccessible(screen.getByRole('main'));
  await act(async () => shell.answerWaiting(OWN_FILES, ownRead(OWN_HANDBOOK)));
  await filesShown(1);
  expectNoBars(screen.getByRole('main'));
});

test('file_list_002_where_the_first_read_fails_the_note_stands_under_the_search_field_and_try_again_reads_it_again', async () => {
  const shell = await filesDrawn(...FAILURES, ownRead(OWN_REPORT));
  for (const [index] of FAILURES.entries()) {
    const title = await screen.findByText("Couldn't load the files");
    expectRightUnder(
      title.closest('.empty-state') as Element,
      field().closest('.search-field')?.parentElement as Element,
    );
    expect(shell.requestsOf(OWN_FILES)).toHaveLength(index + 1);

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  }

  expect(await filesShown(1)).toEqual(['Q3 report.pdf']);
});

test('file_list_002_the_focus_that_try_again_held_goes_to_the_one_that_shows_again_and_then_to_the_search_field', async () => {
  await filesDrawn(INTERNAL_ERROR, INTERNAL_ERROR, ownRead(OWN_REPORT));
  const tryAgain = () => screen.findByRole('button', { name: 'Try again' });

  await pressByKey(await tryAgain());
  await waitFor(async () => expect(document.activeElement).toBe(await tryAgain()));
  await userEvent.keyboard('{Enter}');
  await filesShown(1);

  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('file_list_003_load_more_adds_the_next_page_read_with_the_search_and_focus_goes_to_its_first_row', async () => {
  const shell = await filesDrawn(
    ownRead(OWN_REPORT),
    ownPage(SECOND, OWN_REPORT),
    ownRead(OWN_LOGO, OWN_NOTES),
  );
  await filesShown(1);
  expect(document.querySelector('.table__footer')).toBeNull();
  await searchFor('o');
  const more = await screen.findByRole('button', { name: 'Load more' });
  expectTheFootUnderTheRows();

  await pressByKey(more);

  expect(await filesShown(3)).toEqual(['Q3 report.pdf', 'logo.png', 'notes.txt']);
  expect(shell.requestsOf(OWN_FILES).slice(1)).toEqual([
    ownAsked({ search: 'o' }),
    ownAsked({ search: 'o', cursor: SECOND }),
  ]);
  expect(document.activeElement).toBe(rowOf(OWN_LOGO));
  expect(document.querySelector('.table__footer')).toBeNull();
});

test('file_list_004_a_change_of_the_search_reads_the_first_page_with_it_and_searching_stands_beside_the_field', async () => {
  const shell = await filesOfTwo({ kind: 'waits' }, ownRead(OWN_REPORT, OWN_LOGO));

  await searchFor('logo');

  expectRightBeside(
    field().closest('.search-field') as Element,
    screen.getByText('Searching').closest('[role="status"]') as Element,
  );
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  await act(async () => shell.answerWaiting(OWN_FILES, ownRead(OWN_LOGO)));
  expect(await filesShown(1)).toEqual(['logo.png']);
  expect(screen.queryByText('Searching')).toBeNull();
  await changeTheSearch((person) => person.clear(field()));
  expect(await filesShown(2)).toHaveLength(2);
  expect(shell.requestsOf(OWN_FILES)).toEqual([ownAsked(), ownAsked({ search: 'logo' }), ownAsked()]);
});

test('file_list_005_a_list_with_no_file_says_what_will_show_there', async () => {
  await filesDrawn(ownRead());

  const title = await screen.findByText('No files yet');

  const status = title.closest('[role="status"]');
  expect(status?.textContent).toBe('No files yetThe files show up here.');
  expect(screen.queryByRole('grid')).toBeNull();
  await expectAccessible(screen.getByRole('main'));
});

test('file_list_005_a_search_that_finds_none_says_what_was_searched_for_and_clear_search_empties_the_field', async () => {
  const shell = await filesOf([OWN_REPORT], ownRead(), ownRead(OWN_REPORT));

  await searchFor('invoice');

  expect(await screen.findByText('No files match “invoice”')).toBeDefined();
  expect(screen.queryByText('No files yet')).toBeNull();
  // By its words, since the search field's own button, which shows no words, has the same name.
  await changeTheSearch((person) => person.click(screen.getByText('Clear search')));
  expect(field().value).toBe('');
  expect(document.activeElement).toBe(field());
  expect(await filesShown(1)).toEqual(['Q3 report.pdf']);
  expect(shell.requestsOf(OWN_FILES).at(-1)).toEqual(ownAsked());
});

test('file_list_005_the_place_speaks_of_the_search_that_the_list_was_read_with_and_not_of_the_fields_words', async () => {
  const shell = await filesDrawn(ownRead(), { kind: 'waits' }, { kind: 'waits' });
  await screen.findByText('No files yet');
  await searchFor('invoice');
  expect(screen.getByText('No files yet')).toBeDefined();
  await act(async () => shell.answerWaiting(OWN_FILES, ownRead()));
  expect(await screen.findByText('No files match “invoice”')).toBeDefined();

  await changeTheSearch((person) => person.click(screen.getByText('Clear search')));

  expect(field().value).toBe('');
  expect(screen.getByText('No files match “invoice”')).toBeDefined();
  await act(async () => shell.answerWaiting(OWN_FILES, ownRead()));
  expect(await screen.findByText('No files yet')).toBeDefined();
});

test('file_list_005_a_page_with_no_file_that_has_a_next_one_stands_as_the_table_over_its_foot', async () => {
  await filesWithNextPage([], ownRead());

  const more = await screen.findByRole('button', { name: 'Load more' });

  expectTheFootUnderTheRows();
  expect(fileRows()).toEqual([]);
  expect(screen.queryByText('No files yet')).toBeNull();
  await userEvent.click(more);
  expect(await screen.findByText('No files yet')).toBeDefined();
});

test('shell_161_the_focus_of_a_row_of_the_bars_goes_to_the_search_field_as_the_list_shows_or_a_note_does', async () => {
  for (const answer of [ownRead(OWN_HANDBOOK), INTERNAL_ERROR]) {
    const shell = await filesDrawn({ kind: 'waits' });
    await screen.findByRole('grid', { name: /loading$/ });
    focusRowOfBars();

    await act(async () => shell.answerWaiting(OWN_FILES, answer));

    await waitFor(() => expect(document.activeElement).toBe(field()));
    undrawAndRemoveStandInShell();
  }
});

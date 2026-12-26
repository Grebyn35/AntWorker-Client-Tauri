import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { pressByKey } from '../../tests/window/controls';
import {
  ADAM,
  FILES,
  field,
  fileRows,
  filesAsked,
  filesDrawn,
  filesNow,
  filesOf,
  filesOfTwo,
  filesPage,
  filesRead,
  filesShown,
  filesWithNextPage,
  HANDBOOK,
  LOGO,
  MEMBER,
  MIA,
  memberRead,
  NOTES,
  OLIVIA,
  REPORT,
  rowOf,
  rowsShown,
  SECOND,
  searchFor,
} from '../../tests/window/files';
import { changeTheSearch, FAILURES } from '../../tests/window/list';
import {
  expectAccessible,
  expectNoBars,
  expectRightBeside,
  expectRightUnder,
  expectStillBars,
} from '../../tests/window/page';
import { columnsOf } from '../../tests/window/workspace_page';
import { followRegion } from '../components';

/** The columns of the table of the files, and of the one of the bars in its place. */
const COLUMNS = ['Name', 'Size', 'Added by', 'Added', 'Visibility', 'Actions'];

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

test('workspace_files_002_the_page_shows_its_title_over_a_row_of_each_file_in_the_answers_order', async () => {
  followRegion('SE');
  const shell = await filesDrawn({ kind: 'waits' });
  shell.replies(MEMBER, memberRead(OLIVIA), memberRead(ADAM), memberRead(MIA));

  await act(async () => shell.answerWaiting(FILES, filesRead(REPORT, LOGO, NOTES, HANDBOOK)));

  await waitFor(async () =>
    expect((await rowsShown(4)).map((row) => row.slice(0, 5))).toEqual([
      ['Q3 report.pdf', '1,2 MB', 'Olivia Owner', '2 Dec 2026', 'Private'],
      ['logo.png', '48 KB', 'Adam Admin', '28 Nov 2026', 'Public'],
      ['notes.txt', '2 KB', 'Mia Member', '20 Nov 2026', 'Private'],
      ['handbook.pdf', '3,4 MB', 'Someone who left', '14 Jun 2026', 'Private'],
    ]),
  );
  expect(columnsOf(table())).toEqual(COLUMNS);
  const hidden = [...table().querySelectorAll('[role="columnheader"] .sr-only')];
  expect(hidden.map((words) => words.textContent)).toEqual(['Actions']);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Files');
  expect(shell.requestsOf(FILES)).toEqual([filesAsked()]);
});

test('workspace_files_004_while_the_files_are_read_the_page_shows_its_title_over_still_bars_and_nothing_can_be_pressed', async () => {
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
  await act(async () => shell.answerWaiting(FILES, filesRead(HANDBOOK)));
  await filesShown(1);
  expectNoBars(screen.getByRole('main'));
});

test('workspace_files_004_where_the_first_read_fails_the_note_stands_under_the_search_field_and_try_again_reads_it_again', async () => {
  const shell = await filesDrawn(...FAILURES, filesRead(REPORT));
  for (const [index] of FAILURES.entries()) {
    const title = await screen.findByText("Couldn't load the files");
    expectRightUnder(
      title.closest('.empty-state') as Element,
      field().closest('.search-field')?.parentElement as Element,
    );
    expect(shell.requestsOf(FILES)).toHaveLength(index + 1);

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  }

  expect(await filesShown(1)).toEqual(['Q3 report.pdf']);
});

test('workspace_files_004_the_focus_that_try_again_held_goes_to_the_one_that_shows_again_and_then_to_the_search_field', async () => {
  await filesDrawn(INTERNAL_ERROR, INTERNAL_ERROR, filesRead(REPORT));
  const tryAgain = () => screen.findByRole('button', { name: 'Try again' });

  await pressByKey(await tryAgain());
  await waitFor(async () => expect(document.activeElement).toBe(await tryAgain()));
  await userEvent.keyboard('{Enter}');
  await filesShown(1);

  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('workspace_files_005_load_more_adds_the_next_page_read_with_the_search_and_focus_goes_to_its_first_row', async () => {
  const shell = await filesDrawn(filesRead(REPORT), filesPage(SECOND, REPORT), filesRead(LOGO, NOTES));
  await filesShown(1);
  expect(document.querySelector('.table__footer')).toBeNull();
  await searchFor('o');
  const more = await screen.findByRole('button', { name: 'Load more' });
  expectTheFootUnderTheRows();

  await pressByKey(more);

  expect(await filesShown(3)).toEqual(['Q3 report.pdf', 'logo.png', 'notes.txt']);
  expect(shell.requestsOf(FILES).slice(1)).toEqual([
    filesAsked({ search: 'o' }),
    filesAsked({ search: 'o', cursor: SECOND }),
  ]);
  expect(document.activeElement).toBe(rowOf(LOGO));
  expect(document.querySelector('.table__footer')).toBeNull();
});

test('workspace_files_006_a_change_of_the_search_reads_the_first_page_with_it_and_searching_stands_beside_the_field', async () => {
  const shell = await filesOfTwo({ kind: 'waits' }, filesRead(REPORT, LOGO));

  await searchFor('logo');

  expectRightBeside(
    field().closest('.search-field') as Element,
    screen.getByText('Searching').closest('[role="status"]') as Element,
  );
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  await act(async () => shell.answerWaiting(FILES, filesRead(LOGO)));
  expect(await filesShown(1)).toEqual(['logo.png']);
  expect(screen.queryByText('Searching')).toBeNull();
  await changeTheSearch((person) => person.clear(field()));
  expect(await filesShown(2)).toHaveLength(2);
  expect(shell.requestsOf(FILES)).toEqual([filesAsked(), filesAsked({ search: 'logo' }), filesAsked()]);
});

test('workspace_files_007_a_workspace_with_no_file_says_what_will_show_there', async () => {
  await filesDrawn(filesRead());

  const title = await screen.findByText('No files yet');

  const status = title.closest('[role="status"]');
  expect(status?.textContent).toBe('No files yetFiles that members upload show up here.');
  expect(screen.queryByRole('grid')).toBeNull();
  await expectAccessible(screen.getByRole('main'));
});

test('workspace_files_007_a_search_that_finds_none_says_what_was_searched_for_and_clear_search_empties_the_field', async () => {
  const shell = await filesOf([REPORT], filesRead(), filesRead(REPORT));

  await searchFor('invoice');

  expect(await screen.findByText('No files match “invoice”')).toBeDefined();
  expect(screen.queryByText('No files yet')).toBeNull();
  // By its words, since the search field's own button, which shows no words, has the same name.
  await changeTheSearch((person) => person.click(screen.getByText('Clear search')));
  expect(field().value).toBe('');
  expect(document.activeElement).toBe(field());
  expect(await filesShown(1)).toEqual(['Q3 report.pdf']);
  expect(shell.requestsOf(FILES).at(-1)).toEqual(filesAsked());
});

test('workspace_files_007_the_place_speaks_of_the_search_that_the_list_was_read_with_and_not_of_the_fields_words', async () => {
  const shell = await filesDrawn(filesRead(), { kind: 'waits' }, { kind: 'waits' });
  await screen.findByText('No files yet');
  await searchFor('invoice');
  expect(screen.getByText('No files yet')).toBeDefined();
  await act(async () => shell.answerWaiting(FILES, filesRead()));
  expect(await screen.findByText('No files match “invoice”')).toBeDefined();

  await changeTheSearch((person) => person.click(screen.getByText('Clear search')));

  expect(field().value).toBe('');
  expect(screen.getByText('No files match “invoice”')).toBeDefined();
  await act(async () => shell.answerWaiting(FILES, filesRead()));
  expect(await screen.findByText('No files yet')).toBeDefined();
});

test('workspace_files_007_a_page_with_no_file_that_has_a_next_one_stands_as_the_table_over_its_foot', async () => {
  await filesWithNextPage([], filesRead());

  const more = await screen.findByRole('button', { name: 'Load more' });

  expectTheFootUnderTheRows();
  expect(fileRows()).toEqual([]);
  expect(screen.queryByText('No files yet')).toBeNull();
  await userEvent.click(more);
  expect(await screen.findByText('No files yet')).toBeDefined();
});

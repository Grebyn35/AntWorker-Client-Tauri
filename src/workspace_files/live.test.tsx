import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  askedOf,
  FILE,
  FILES,
  field,
  fileFrame,
  fileRead,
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
  inCapitals,
  LOGO,
  NO_SUCH_FILE,
  NOTES,
  PLAN,
  REPORT,
  rowOf,
  SECOND,
  searchFor,
  sends,
  THIRD,
} from '../../tests/window/files';
import { FAILURES, typeInWhileTheSearchWaits } from '../../tests/window/list';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { ACME, SIDE_PROJECT } from '../../tests/window/workspaces';

/** The list of the report and the logo, on a clock that the test moves, as the plan is uploaded, which the area read. */
async function planUploaded(): Promise<StandInShell> {
  const shell = await filesOfTwo();
  shell.replies(FILE, fileRead(PLAN));
  vi.useFakeTimers();
  await sends(shell, fileFrame('file.uploaded', PLAN));
  return shell;
}

test('workspace_files_008_a_file_that_is_uploaded_is_read_and_its_row_comes_over_those_uploaded_before', async () => {
  const shell = await planUploaded();

  expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(FILE)).toEqual([askedOf(FILE, PLAN)]);
  expect(shell.requestsOf(FILES)).toHaveLength(1);
  expect(rowOf(REPORT)?.className).not.toMatch(/motion-row/);
  moveClock(399);
  expect(rowOf(PLAN)?.classList.contains('motion-row-in')).toBe(true);
  moveClock(1);
  expect(rowOf(PLAN)?.className).not.toMatch(/motion-row/);
});

test('workspace_files_008_a_row_comes_where_the_time_of_its_upload_places_it_over_one_of_the_same_time', async () => {
  const shell = await filesOfTwo();
  const between = { ...PLAN, created_at: LOGO.created_at };
  shell.replies(FILE, fileRead(between), fileRead(HANDBOOK));

  await sends(shell, fileFrame('file.uploaded', PLAN), fileFrame('file.uploaded', HANDBOOK));

  await waitFor(() => expect(filesNow()).toEqual(['Q3 report.pdf', 'plan.pdf', 'logo.png', 'handbook.pdf']));
});

test('workspace_files_008_while_there_is_a_next_page_a_file_uploaded_before_the_last_row_is_left_to_it', async () => {
  const shell = await filesWithNextPage([REPORT, LOGO], filesRead(NOTES, HANDBOOK));
  shell.replies(FILE, fileRead(HANDBOOK), fileRead(PLAN));

  await sends(shell, fileFrame('file.uploaded', HANDBOOK), fileFrame('file.uploaded', PLAN));

  await waitFor(() => expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']));
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  expect(await filesShown(5)).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png', 'notes.txt', 'handbook.pdf']);
});

test('workspace_files_008_while_there_is_a_next_page_a_file_shows_that_was_uploaded_no_earlier_than_the_last_row', async () => {
  const shell = await filesWithNextPage([PLAN, REPORT, LOGO]);
  const [asLate, later] = [
    { ...NOTES, created_at: LOGO.created_at },
    { ...HANDBOOK, created_at: '2026-11-29T10:00:00Z' },
  ];
  shell.replies(FILE, fileRead(asLate), fileRead(later));

  await sends(shell, fileFrame('file.uploaded', NOTES), fileFrame('file.uploaded', HANDBOOK));

  expect(await filesShown(5)).toEqual(['plan.pdf', 'Q3 report.pdf', 'handbook.pdf', 'notes.txt', 'logo.png']);
});

/** A file that was uploaded between the report and the logo. */
const BETWEEN = { ...PLAN, created_at: '2026-11-30T10:00:00Z' };

test('workspace_files_008_once_a_next_page_came_a_file_shows_down_to_the_end_of_that_page_and_no_further', async () => {
  const shell = await filesWithNextPage([REPORT], filesPage(THIRD, LOGO));
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await filesShown(2);
  shell.replies(FILE, fileRead(NOTES), fileRead(BETWEEN));

  await sends(shell, fileFrame('file.uploaded', NOTES), fileFrame('file.uploaded', BETWEEN));

  expect(await filesShown(3)).toEqual(['Q3 report.pdf', 'plan.pdf', 'logo.png']);
});

test('workspace_files_008_down_to_the_end_of_the_pages_read_a_file_shows_also_where_the_last_row_went', async () => {
  const shell = await filesWithNextPage([REPORT, LOGO]);
  reduceMotion();
  shell.replies(FILE, fileRead(BETWEEN));

  await sends(shell, fileFrame('file.deleted', LOGO), fileFrame('file.uploaded', BETWEEN));

  await waitFor(() => expect(filesNow()).toEqual(['Q3 report.pdf', 'plan.pdf']));
});

test('workspace_files_008_where_the_read_of_the_file_fails_the_list_stays_as_it_was', async () => {
  const shell = await filesOfTwo();
  for (const [index, failure] of [...FAILURES, NO_SUCH_FILE].entries()) {
    shell.replies(FILE, failure);
    await sends(shell, fileFrame('file.uploaded', PLAN));
    await waitFor(() => expect(shell.requestsOf(FILE)).toHaveLength(index + 1));
    await settled();

    expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  }
});

/** The list of the report and the plan, whose row a page brought while the read of the plan is under way, and whose rows go at once. */
async function planBroughtDuringItsRead(): Promise<StandInShell> {
  const shell = await filesOf([REPORT], filesRead(PLAN, REPORT));
  reduceMotion();
  shell.replies(FILE, { kind: 'waits' });
  await sends(shell, fileFrame('file.uploaded', PLAN), opened(true));
  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
  return shell;
}

test('workspace_files_008_where_the_api_says_that_the_file_is_gone_a_row_that_a_page_brought_meanwhile_goes', async () => {
  const shell = await planBroughtDuringItsRead();

  await act(async () => shell.answerWaiting(FILE, NO_SUCH_FILE));

  expect(filesNow()).toEqual(['Q3 report.pdf']);
});

test('workspace_files_008_after_another_failure_of_the_read_a_row_that_a_page_brought_meanwhile_stays', async () => {
  for (const failure of FAILURES) {
    const shell = await planBroughtDuringItsRead();

    await act(async () => shell.answerWaiting(FILE, failure));
    await settled();

    expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf']);
    undrawAndRemoveStandInShell();
  }
});

test('workspace_files_008_a_file_that_a_row_shows_or_whose_read_is_under_way_is_not_read_again', async () => {
  const shell = await filesOfTwo();
  shell.replies(FILE, { kind: 'waits' });

  await sends(
    shell,
    fileFrame('file.uploaded', REPORT),
    fileFrame('file.uploaded', PLAN),
    fileFrame('file.uploaded', PLAN),
  );
  await settled();

  expect(shell.requestsOf(FILE)).toEqual([askedOf(FILE, PLAN)]);
});

test('workspace_files_009_the_row_of_a_file_that_was_deleted_goes_once_it_has_faded_with_no_read', async () => {
  const shell = await filesOfTwo();
  vi.useFakeTimers();

  await sends(shell, fileFrame('file.deleted', REPORT));

  expect(rowOf(REPORT)?.classList.contains('motion-row-out')).toBe(true);
  expect(rowOf(LOGO)?.classList.contains('motion-row-out')).toBe(false);
  moveClock(399);
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  moveClock(1);
  expect(filesNow()).toEqual(['logo.png']);
  expect(shell.requestsOf(FILES)).toHaveLength(1);
  expect(shell.requestsOf(FILE)).toEqual([]);
});

test('workspace_files_009_while_the_system_reduces_motion_the_row_goes_at_once', async () => {
  const shell = await filesOf([REPORT]);
  reduceMotion();

  await sends(shell, fileFrame('file.deleted', REPORT));

  expect(screen.getByText('No files yet')).toBeDefined();
});

test('workspace_files_009_a_file_that_a_frame_brought_and_another_took_doesn_t_come_back_with_the_next_page', async () => {
  const shell = await filesWithNextPage([REPORT, LOGO], filesRead(NOTES));
  reduceMotion();
  shell.replies(FILE, fileRead(PLAN));
  await sends(shell, fileFrame('file.uploaded', PLAN));
  expect(await filesShown(3)).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']);

  await sends(shell, fileFrame('file.deleted', PLAN));
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  await waitFor(() => expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png', 'notes.txt']));
});

test('workspace_files_009_a_row_that_is_going_goes_also_where_a_next_page_comes_meanwhile', async () => {
  const shell = await filesWithNextPage([REPORT, LOGO], filesRead(NOTES));
  vi.useFakeTimers();

  await sends(shell, fileFrame('file.deleted', LOGO));
  await act(async () => screen.getByRole('button', { name: 'Load more' }).click());
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png', 'notes.txt']);
  moveClock(400);

  expect(filesNow()).toEqual(['Q3 report.pdf', 'notes.txt']);
});

test('workspace_files_010_while_the_search_field_holds_words_an_uploaded_file_has_the_first_page_read_again_with_them', async () => {
  const shell = await filesOfTwo(filesRead(REPORT), filesRead(PLAN, REPORT));
  await searchFor('p');
  await filesShown(1);

  await sends(shell, fileFrame('file.uploaded', PLAN));

  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
  // One of a file that a row shows has nothing read.
  await sends(shell, fileFrame('file.uploaded', REPORT));
  await settled();
  expect(shell.requestsOf(FILES).slice(1)).toEqual([
    filesAsked({ search: 'p' }),
    filesAsked({ search: 'p' }),
  ]);
  expect(shell.requestsOf(FILE)).toEqual([]);
});

test('workspace_files_010_a_frame_that_comes_before_the_search_was_read_has_the_first_page_read_with_the_words_of_the_field', async () => {
  const shell = await filesOfTwo(filesRead(PLAN));
  await typeInWhileTheSearchWaits(field(), 'plan');

  await sends(shell, fileFrame('file.uploaded', PLAN));

  await waitFor(() => expect(filesNow()).toEqual(['plan.pdf']));
  expect(shell.requestsOf(FILES)).toEqual([filesAsked(), filesAsked({ search: 'plan' })]);
  expect(shell.requestsOf(FILE)).toEqual([]);
});

/**
 * The report and the logo, which a search for `o` found, while the read of the plan, which was uploaded before
 * it, is under way, and whose later reads of the list the stand-in answers with `later`, in turn.
 */
async function searchedDuringTheRead(...later: Reply[]): Promise<StandInShell> {
  const shell = await filesOfTwo(filesRead(REPORT, LOGO), ...later);
  shell.replies(FILE, { kind: 'waits' });
  await sends(shell, fileFrame('file.uploaded', PLAN));
  await searchFor('o');
  await waitFor(() => expect(shell.requestsOf(FILES)).toHaveLength(2));
  return shell;
}

test('workspace_files_010_a_file_whose_read_ended_during_a_search_stands_on_no_page_of_the_next_one', async () => {
  const shell = await searchedDuringTheRead(filesRead(LOGO));
  await act(async () => shell.answerWaiting(FILE, fileRead(PLAN)));

  await searchFor('g');

  await waitFor(() => expect(shell.requestsOf(FILES)).toHaveLength(3));
  expect(await filesShown(1)).toEqual(['logo.png']);
});

test('workspace_files_010_a_file_whose_read_ends_once_a_search_holds_enters_no_row_and_one_that_was_deleted_goes_with_no_read', async () => {
  const shell = await searchedDuringTheRead();
  await settled();

  await act(async () => shell.answerWaiting(FILE, fileRead(PLAN)));

  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  reduceMotion();
  await sends(shell, fileFrame('file.deleted', LOGO));
  expect(filesNow()).toEqual(['Q3 report.pdf']);
  expect(shell.requestsOf(FILES)).toHaveLength(2);
});

test('workspace_files_011_where_the_replay_was_cut_short_the_first_page_is_read_again_and_what_was_read_before_is_dropped', async () => {
  const shell = await planUploaded();
  vi.useRealTimers();
  shell.replies(FILES, filesRead(LOGO));

  await sends(shell, opened(false));
  await settled();
  expect(shell.requestsOf(FILES)).toHaveLength(1);
  await sends(shell, opened(true));

  await waitFor(() => expect(filesNow()).toEqual(['logo.png']));
  expect(shell.requestsOf(FILES)).toEqual([filesAsked(), filesAsked()]);
});

test('workspace_files_011_a_file_whose_read_was_under_way_as_the_replay_was_cut_short_shows_where_the_page_holds_it_alone', async () => {
  for (const readFirst of [true, false]) {
    const shell = await filesOf([REPORT]);
    shell.replies(FILE, { kind: 'waits' }, fileRead(NOTES));
    shell.replies(FILES, { kind: 'waits' });
    await sends(shell, fileFrame('file.uploaded', PLAN), opened(true));
    const page = () => act(async () => shell.answerWaiting(FILES, filesRead(LOGO)));
    const file = () => act(async () => shell.answerWaiting(FILE, fileRead(PLAN)));

    await (readFirst ? file() : page());
    await (readFirst ? page() : file());

    expect(await filesShown(1)).toEqual(['logo.png']);
    // A frame that comes after it brings its file, also one of the file whose read was dropped.
    await sends(shell, fileFrame('file.uploaded', NOTES));
    expect(await filesShown(2)).toEqual(['logo.png', 'notes.txt']);
    undrawAndRemoveStandInShell();
  }
});

test('workspace_files_009_the_focus_that_a_button_of_the_row_held_goes_to_the_row_beside_it_or_to_the_search_field', async () => {
  for (const button of ['Download', 'Actions for']) {
    const shell = await filesOfTwo();
    reduceMotion();
    screen.getByRole('button', { name: `${button} logo.png` }).focus();

    await sends(shell, fileFrame('file.deleted', LOGO));

    expect(filesNow()).toEqual(['Q3 report.pdf']);
    expect(rowOf(REPORT)?.contains(document.activeElement)).toBe(true);
    screen.getByRole('button', { name: `${button} Q3 report.pdf` }).focus();
    await sends(shell, fileFrame('file.deleted', REPORT));
    expect(screen.getByText('No files yet')).toBeDefined();
    expect(document.activeElement).toBe(field());
    undrawAndRemoveStandInShell();
  }
});

test('workspace_files_012_files_that_come_and_go_while_the_first_page_is_read_show_with_its_answer', async () => {
  const shell = await filesDrawn({ kind: 'waits' });
  shell.replies(FILE, fileRead(PLAN));

  await sends(shell, fileFrame('file.uploaded', PLAN), fileFrame('file.deleted', LOGO));
  await act(async () => shell.answerWaiting(FILES, filesRead(REPORT, LOGO)));

  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
});

test('workspace_files_012_a_file_that_the_pages_hold_too_shows_once_and_one_older_than_their_end_waits_for_its_page', async () => {
  const shell = await filesDrawn({ kind: 'waits' }, { kind: 'waits' });
  shell.replies(FILE, fileRead(PLAN), fileRead(HANDBOOK));
  await sends(shell, fileFrame('file.uploaded', PLAN), fileFrame('file.uploaded', HANDBOOK));

  await act(async () => shell.answerWaiting(FILES, filesPage(SECOND, PLAN, REPORT)));
  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await act(async () => shell.answerWaiting(FILES, filesRead(LOGO)));

  expect(await filesShown(4)).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png', 'handbook.pdf']);
});

test('workspace_files_012_a_file_that_is_deleted_while_the_next_page_is_read_isn_t_among_the_rows_that_it_adds', async () => {
  const shell = await filesWithNextPage([REPORT], { kind: 'waits' });
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  await sends(shell, fileFrame('file.deleted', LOGO));
  await act(async () => shell.answerWaiting(FILES, filesRead(LOGO, NOTES)));

  expect(await filesShown(2)).toEqual(['Q3 report.pdf', 'notes.txt']);
});

test('workspace_files_012_a_file_whose_read_ends_once_the_page_that_holds_it_shows_stays_one_row', async () => {
  const shell = await filesDrawn({ kind: 'waits' });
  shell.replies(FILE, { kind: 'waits' });
  await sends(shell, fileFrame('file.uploaded', PLAN));
  await act(async () => shell.answerWaiting(FILES, filesRead(PLAN, REPORT)));
  await filesShown(2);

  await act(async () => shell.answerWaiting(FILE, fileRead(PLAN)));

  expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf']);
});

test('workspace_files_012_while_the_note_shows_and_a_page_is_read_a_frame_has_the_file_read_which_its_answer_then_shows', async () => {
  const shell = await filesDrawn(INTERNAL_ERROR, { kind: 'waits' });
  await screen.findByText("Couldn't load the files");
  await sends(shell, opened(true));
  expect(screen.getByText("Couldn't load the files")).toBeDefined();
  shell.replies(FILE, fileRead(PLAN));

  await sends(shell, fileFrame('file.uploaded', PLAN));
  expect(shell.requestsOf(FILE)).toEqual([askedOf(FILE, PLAN)]);
  await act(async () => shell.answerWaiting(FILES, filesRead(REPORT)));

  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
});

test('workspace_files_012_a_file_that_was_deleted_while_it_was_read_comes_no_more', async () => {
  const shell = await filesOfTwo();
  shell.replies(FILE, { kind: 'waits' });
  await sends(shell, fileFrame('file.uploaded', PLAN), fileFrame('file.deleted', PLAN));

  await act(async () => shell.answerWaiting(FILE, fileRead(PLAN)));

  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
});

test('workspace_files_012_where_the_note_shows_and_no_page_is_read_a_frame_that_names_a_file_reads_nothing', async () => {
  const shell = await filesDrawn(INTERNAL_ERROR);
  await screen.findByText("Couldn't load the files");

  await sends(shell, fileFrame('file.uploaded', PLAN), fileFrame('file.deleted', REPORT));
  await settled();

  expect(shell.requestsOf(FILE)).toEqual([]);
  expect(shell.requestsOf(FILES)).toHaveLength(1);
});

test('workspace_files_018_a_frame_of_another_workspace_changes_nothing_and_ids_are_the_same_whatever_their_case', async () => {
  const shell = await filesOfTwo();
  reduceMotion();
  await sends(
    shell,
    fileFrame('file.uploaded', PLAN, SIDE_PROJECT.id),
    fileFrame('file.deleted', REPORT, SIDE_PROJECT.id),
  );
  await settled();
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(FILE)).toEqual([]);

  await sends(shell, fileFrame('file.deleted', inCapitals(REPORT), ACME.id.toUpperCase()));

  expect(filesNow()).toEqual(['logo.png']);
  undrawAndRemoveStandInShell();
  const capitals = await filesOf([inCapitals(REPORT)]);
  await sends(capitals, fileFrame('file.uploaded', REPORT));
  await settled();
  expect(capitals.requestsOf(FILE)).toEqual([]);
});

import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ANOTHERS,
  askedOfOwn,
  field,
  fileRead,
  filesDrawn,
  filesNow,
  filesOf,
  filesOfTwo,
  filesShown,
  filesWithNextPage,
  inCapitals,
  NO_SUCH_FILE,
  OWN_FILE,
  OWN_FILES,
  OWN_HANDBOOK,
  OWN_LOGO,
  OWN_NOTES,
  OWN_PLAN,
  OWN_REPORT,
  ownAsked,
  ownFrame,
  ownPage,
  ownRead,
  rowOf,
  SECOND,
  searchFor,
  sends,
  THIRD,
} from '../../tests/window/file_list';
import { FAILURES, typeInWhileTheSearchWaits } from '../../tests/window/list';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';

/** The list of the report and the logo, on a clock that the test moves, as the plan is uploaded, which the area read. */
async function planUploaded(): Promise<StandInShell> {
  const shell = await filesOfTwo();
  shell.replies(OWN_FILE, fileRead(OWN_PLAN));
  vi.useFakeTimers();
  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN));
  return shell;
}

test('file_list_006_a_file_that_is_uploaded_is_read_and_its_row_comes_over_those_uploaded_before', async () => {
  const shell = await planUploaded();

  expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(OWN_FILE)).toEqual([askedOfOwn(OWN_FILE, OWN_PLAN)]);
  expect(shell.requestsOf(OWN_FILES)).toHaveLength(1);
  expect(rowOf(OWN_REPORT)?.className).not.toMatch(/motion-row/);
  moveClock(399);
  expect(rowOf(OWN_PLAN)?.classList.contains('motion-row-in')).toBe(true);
  moveClock(1);
  expect(rowOf(OWN_PLAN)?.className).not.toMatch(/motion-row/);
});

test('file_list_006_a_row_comes_where_the_time_of_its_upload_places_it_over_one_of_the_same_time', async () => {
  const shell = await filesOfTwo();
  const between = { ...OWN_PLAN, created_at: OWN_LOGO.created_at };
  shell.replies(OWN_FILE, fileRead(between), fileRead(OWN_HANDBOOK));

  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN), ownFrame('user_file.uploaded', OWN_HANDBOOK));

  await waitFor(() => expect(filesNow()).toEqual(['Q3 report.pdf', 'plan.pdf', 'logo.png', 'handbook.pdf']));
});

test('file_list_006_while_there_is_a_next_page_a_file_uploaded_before_the_last_row_is_left_to_it', async () => {
  const shell = await filesWithNextPage([OWN_REPORT, OWN_LOGO], ownRead(OWN_NOTES, OWN_HANDBOOK));
  shell.replies(OWN_FILE, fileRead(OWN_HANDBOOK), fileRead(OWN_PLAN));

  await sends(shell, ownFrame('user_file.uploaded', OWN_HANDBOOK), ownFrame('user_file.uploaded', OWN_PLAN));

  await waitFor(() => expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']));
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  expect(await filesShown(5)).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png', 'notes.txt', 'handbook.pdf']);
});

test('file_list_006_while_there_is_a_next_page_a_file_shows_that_was_uploaded_no_earlier_than_the_last_row', async () => {
  const shell = await filesWithNextPage([OWN_PLAN, OWN_REPORT, OWN_LOGO]);
  const [asLate, later] = [
    { ...OWN_NOTES, created_at: OWN_LOGO.created_at },
    { ...OWN_HANDBOOK, created_at: '2026-11-29T10:00:00Z' },
  ];
  shell.replies(OWN_FILE, fileRead(asLate), fileRead(later));

  await sends(shell, ownFrame('user_file.uploaded', OWN_NOTES), ownFrame('user_file.uploaded', OWN_HANDBOOK));

  expect(await filesShown(5)).toEqual(['plan.pdf', 'Q3 report.pdf', 'handbook.pdf', 'notes.txt', 'logo.png']);
});

/** A file that was uploaded between the report and the logo. */
const BETWEEN = { ...OWN_PLAN, created_at: '2026-11-30T10:00:00Z' };

test('file_list_006_once_a_next_page_came_a_file_shows_down_to_the_end_of_that_page_and_no_further', async () => {
  const shell = await filesWithNextPage([OWN_REPORT], ownPage(THIRD, OWN_LOGO));
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await filesShown(2);
  shell.replies(OWN_FILE, fileRead(OWN_NOTES), fileRead(BETWEEN));

  await sends(shell, ownFrame('user_file.uploaded', OWN_NOTES), ownFrame('user_file.uploaded', BETWEEN));

  expect(await filesShown(3)).toEqual(['Q3 report.pdf', 'plan.pdf', 'logo.png']);
});

test('file_list_006_down_to_the_end_of_the_pages_read_a_file_shows_also_where_the_last_row_went', async () => {
  const shell = await filesWithNextPage([OWN_REPORT, OWN_LOGO]);
  reduceMotion();
  shell.replies(OWN_FILE, fileRead(BETWEEN));

  await sends(shell, ownFrame('user_file.deleted', OWN_LOGO), ownFrame('user_file.uploaded', BETWEEN));

  await waitFor(() => expect(filesNow()).toEqual(['Q3 report.pdf', 'plan.pdf']));
});

test('file_list_006_where_the_read_of_the_file_fails_the_list_stays_as_it_was', async () => {
  const shell = await filesOfTwo();
  for (const [index, failure] of [...FAILURES, NO_SUCH_FILE].entries()) {
    shell.replies(OWN_FILE, failure);
    await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN));
    await waitFor(() => expect(shell.requestsOf(OWN_FILE)).toHaveLength(index + 1));
    await settled();

    expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  }
});

/** The list of the report and the plan, whose row a page brought while the read of the plan is under way, and whose rows go at once. */
async function planBroughtDuringItsRead(): Promise<StandInShell> {
  const shell = await filesOf([OWN_REPORT], ownRead(OWN_PLAN, OWN_REPORT));
  reduceMotion();
  shell.replies(OWN_FILE, { kind: 'waits' });
  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN), opened(true));
  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
  return shell;
}

test('file_list_006_where_the_api_says_that_the_file_is_gone_a_row_that_a_page_brought_meanwhile_goes', async () => {
  const shell = await planBroughtDuringItsRead();

  await act(async () => shell.answerWaiting(OWN_FILE, NO_SUCH_FILE));

  expect(filesNow()).toEqual(['Q3 report.pdf']);
});

test('file_list_006_after_another_failure_of_the_read_a_row_that_a_page_brought_meanwhile_stays', async () => {
  for (const failure of FAILURES) {
    const shell = await planBroughtDuringItsRead();

    await act(async () => shell.answerWaiting(OWN_FILE, failure));
    await settled();

    expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf']);
    undrawAndRemoveStandInShell();
  }
});

test('file_list_006_a_file_that_a_row_shows_or_whose_read_is_under_way_is_not_read_again', async () => {
  const shell = await filesOfTwo();
  shell.replies(OWN_FILE, { kind: 'waits' });

  await sends(
    shell,
    ownFrame('user_file.uploaded', OWN_REPORT),
    ownFrame('user_file.uploaded', OWN_PLAN),
    ownFrame('user_file.uploaded', OWN_PLAN),
  );
  await settled();

  expect(shell.requestsOf(OWN_FILE)).toEqual([askedOfOwn(OWN_FILE, OWN_PLAN)]);
});

test('file_list_007_the_row_of_a_file_that_was_deleted_goes_once_it_has_faded_with_no_read', async () => {
  const shell = await filesOfTwo();
  vi.useFakeTimers();

  await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));

  expect(rowOf(OWN_REPORT)?.classList.contains('motion-row-out')).toBe(true);
  expect(rowOf(OWN_LOGO)?.classList.contains('motion-row-out')).toBe(false);
  moveClock(399);
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  moveClock(1);
  expect(filesNow()).toEqual(['logo.png']);
  expect(shell.requestsOf(OWN_FILES)).toHaveLength(1);
  expect(shell.requestsOf(OWN_FILE)).toEqual([]);
});

test('file_list_007_while_the_system_reduces_motion_the_row_goes_at_once', async () => {
  const shell = await filesOf([OWN_REPORT]);
  reduceMotion();

  await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));

  expect(screen.getByText('No files yet')).toBeDefined();
});

test('file_list_007_a_file_that_a_frame_brought_and_another_took_doesn_t_come_back_with_the_next_page', async () => {
  const shell = await filesWithNextPage([OWN_REPORT, OWN_LOGO], ownRead(OWN_NOTES));
  reduceMotion();
  shell.replies(OWN_FILE, fileRead(OWN_PLAN));
  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN));
  expect(await filesShown(3)).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']);

  await sends(shell, ownFrame('user_file.deleted', OWN_PLAN));
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  await waitFor(() => expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png', 'notes.txt']));
});

test('file_list_007_a_row_that_is_going_goes_also_where_a_next_page_comes_meanwhile', async () => {
  const shell = await filesWithNextPage([OWN_REPORT, OWN_LOGO], ownRead(OWN_NOTES));
  vi.useFakeTimers();

  await sends(shell, ownFrame('user_file.deleted', OWN_LOGO));
  await act(async () => screen.getByRole('button', { name: 'Load more' }).click());
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png', 'notes.txt']);
  moveClock(400);

  expect(filesNow()).toEqual(['Q3 report.pdf', 'notes.txt']);
});

test('file_list_008_while_the_search_field_holds_words_an_uploaded_file_has_the_first_page_read_again_with_them', async () => {
  const shell = await filesOfTwo(ownRead(OWN_REPORT), ownRead(OWN_PLAN, OWN_REPORT));
  await searchFor('p');
  await filesShown(1);

  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN));

  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
  // One of a file that a row shows has nothing read.
  await sends(shell, ownFrame('user_file.uploaded', OWN_REPORT));
  await settled();
  expect(shell.requestsOf(OWN_FILES).slice(1)).toEqual([
    ownAsked({ search: 'p' }),
    ownAsked({ search: 'p' }),
  ]);
  expect(shell.requestsOf(OWN_FILE)).toEqual([]);
});

test('file_list_008_a_frame_that_comes_before_the_search_was_read_has_the_first_page_read_with_the_words_of_the_field', async () => {
  const shell = await filesOfTwo(ownRead(OWN_PLAN));
  await typeInWhileTheSearchWaits(field(), 'plan');

  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN));

  await waitFor(() => expect(filesNow()).toEqual(['plan.pdf']));
  expect(shell.requestsOf(OWN_FILES)).toEqual([ownAsked(), ownAsked({ search: 'plan' })]);
  expect(shell.requestsOf(OWN_FILE)).toEqual([]);
});

/**
 * The report and the logo, which a search for `o` found, while the read of the plan, which was uploaded before
 * it, is under way, and whose later reads of the list the stand-in answers with `later`, in turn.
 */
async function searchedDuringTheRead(...later: Reply[]): Promise<StandInShell> {
  const shell = await filesOfTwo(ownRead(OWN_REPORT, OWN_LOGO), ...later);
  shell.replies(OWN_FILE, { kind: 'waits' });
  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN));
  await searchFor('o');
  await waitFor(() => expect(shell.requestsOf(OWN_FILES)).toHaveLength(2));
  return shell;
}

test('file_list_008_a_file_whose_read_ended_during_a_search_stands_on_no_page_of_the_next_one', async () => {
  const shell = await searchedDuringTheRead(ownRead(OWN_LOGO));
  await act(async () => shell.answerWaiting(OWN_FILE, fileRead(OWN_PLAN)));

  await searchFor('g');

  await waitFor(() => expect(shell.requestsOf(OWN_FILES)).toHaveLength(3));
  expect(await filesShown(1)).toEqual(['logo.png']);
});

test('file_list_008_a_file_whose_read_ends_once_a_search_holds_enters_no_row_and_one_that_was_deleted_goes_with_no_read', async () => {
  const shell = await searchedDuringTheRead();
  await settled();

  await act(async () => shell.answerWaiting(OWN_FILE, fileRead(OWN_PLAN)));

  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  reduceMotion();
  await sends(shell, ownFrame('user_file.deleted', OWN_LOGO));
  expect(filesNow()).toEqual(['Q3 report.pdf']);
  expect(shell.requestsOf(OWN_FILES)).toHaveLength(2);
});

test('file_list_009_where_the_replay_was_cut_short_the_first_page_is_read_again_and_what_was_read_before_is_dropped', async () => {
  const shell = await planUploaded();
  vi.useRealTimers();
  shell.replies(OWN_FILES, ownRead(OWN_LOGO));

  await sends(shell, opened(false));
  await settled();
  expect(shell.requestsOf(OWN_FILES)).toHaveLength(1);
  await sends(shell, opened(true));

  await waitFor(() => expect(filesNow()).toEqual(['logo.png']));
  expect(shell.requestsOf(OWN_FILES)).toEqual([ownAsked(), ownAsked()]);
});

test('file_list_009_a_file_whose_read_was_under_way_as_the_replay_was_cut_short_shows_where_the_page_holds_it_alone', async () => {
  for (const readFirst of [true, false]) {
    const shell = await filesOf([OWN_REPORT]);
    shell.replies(OWN_FILE, { kind: 'waits' }, fileRead(OWN_NOTES));
    shell.replies(OWN_FILES, { kind: 'waits' });
    await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN), opened(true));
    const page = () => act(async () => shell.answerWaiting(OWN_FILES, ownRead(OWN_LOGO)));
    const file = () => act(async () => shell.answerWaiting(OWN_FILE, fileRead(OWN_PLAN)));

    await (readFirst ? file() : page());
    await (readFirst ? page() : file());

    expect(await filesShown(1)).toEqual(['logo.png']);
    // A frame that comes after it brings its file, also one of the file whose read was dropped.
    await sends(shell, ownFrame('user_file.uploaded', OWN_NOTES));
    expect(await filesShown(2)).toEqual(['logo.png', 'notes.txt']);
    undrawAndRemoveStandInShell();
  }
});

test('file_list_007_the_focus_that_a_button_of_the_row_held_goes_to_the_row_beside_it_or_to_the_search_field', async () => {
  for (const button of ['Download', 'Actions for']) {
    const shell = await filesOfTwo();
    reduceMotion();
    screen.getByRole('button', { name: `${button} logo.png` }).focus();

    await sends(shell, ownFrame('user_file.deleted', OWN_LOGO));

    expect(filesNow()).toEqual(['Q3 report.pdf']);
    expect(rowOf(OWN_REPORT)?.contains(document.activeElement)).toBe(true);
    screen.getByRole('button', { name: `${button} Q3 report.pdf` }).focus();
    await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));
    expect(screen.getByText('No files yet')).toBeDefined();
    expect(document.activeElement).toBe(field());
    undrawAndRemoveStandInShell();
  }
});

test('file_list_010_files_that_come_and_go_while_the_first_page_is_read_show_with_its_answer', async () => {
  const shell = await filesDrawn({ kind: 'waits' });
  shell.replies(OWN_FILE, fileRead(OWN_PLAN));

  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN), ownFrame('user_file.deleted', OWN_LOGO));
  await act(async () => shell.answerWaiting(OWN_FILES, ownRead(OWN_REPORT, OWN_LOGO)));

  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
});

test('file_list_010_a_file_that_the_pages_hold_too_shows_once_and_one_older_than_their_end_waits_for_its_page', async () => {
  const shell = await filesDrawn({ kind: 'waits' }, { kind: 'waits' });
  shell.replies(OWN_FILE, fileRead(OWN_PLAN), fileRead(OWN_HANDBOOK));
  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN), ownFrame('user_file.uploaded', OWN_HANDBOOK));

  await act(async () => shell.answerWaiting(OWN_FILES, ownPage(SECOND, OWN_PLAN, OWN_REPORT)));
  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await act(async () => shell.answerWaiting(OWN_FILES, ownRead(OWN_LOGO)));

  expect(await filesShown(4)).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png', 'handbook.pdf']);
});

test('file_list_010_a_file_that_is_deleted_while_the_next_page_is_read_isn_t_among_the_rows_that_it_adds', async () => {
  const shell = await filesWithNextPage([OWN_REPORT], { kind: 'waits' });
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  await sends(shell, ownFrame('user_file.deleted', OWN_LOGO));
  await act(async () => shell.answerWaiting(OWN_FILES, ownRead(OWN_LOGO, OWN_NOTES)));

  expect(await filesShown(2)).toEqual(['Q3 report.pdf', 'notes.txt']);
});

test('file_list_010_a_file_whose_read_ends_once_the_page_that_holds_it_shows_stays_one_row', async () => {
  const shell = await filesDrawn({ kind: 'waits' });
  shell.replies(OWN_FILE, { kind: 'waits' });
  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN));
  await act(async () => shell.answerWaiting(OWN_FILES, ownRead(OWN_PLAN, OWN_REPORT)));
  await filesShown(2);

  await act(async () => shell.answerWaiting(OWN_FILE, fileRead(OWN_PLAN)));

  expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf']);
});

test('file_list_010_while_the_note_shows_and_a_page_is_read_a_frame_has_the_file_read_which_its_answer_then_shows', async () => {
  const shell = await filesDrawn(INTERNAL_ERROR, { kind: 'waits' });
  await screen.findByText("Couldn't load the files");
  await sends(shell, opened(true));
  expect(screen.getByText("Couldn't load the files")).toBeDefined();
  shell.replies(OWN_FILE, fileRead(OWN_PLAN));

  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN));
  expect(shell.requestsOf(OWN_FILE)).toEqual([askedOfOwn(OWN_FILE, OWN_PLAN)]);
  await act(async () => shell.answerWaiting(OWN_FILES, ownRead(OWN_REPORT)));

  expect(await filesShown(2)).toEqual(['plan.pdf', 'Q3 report.pdf']);
});

test('file_list_010_a_file_that_was_deleted_while_it_was_read_comes_no_more', async () => {
  const shell = await filesOfTwo();
  shell.replies(OWN_FILE, { kind: 'waits' });
  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN), ownFrame('user_file.deleted', OWN_PLAN));

  await act(async () => shell.answerWaiting(OWN_FILE, fileRead(OWN_PLAN)));

  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
});

test('file_list_010_where_the_note_shows_and_no_page_is_read_a_frame_that_names_a_file_reads_nothing', async () => {
  const shell = await filesDrawn(INTERNAL_ERROR);
  await screen.findByText("Couldn't load the files");

  await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN), ownFrame('user_file.deleted', OWN_REPORT));
  await settled();

  expect(shell.requestsOf(OWN_FILE)).toEqual([]);
  expect(shell.requestsOf(OWN_FILES)).toHaveLength(1);
});

test('file_list_011_a_frame_that_names_no_file_of_the_list_changes_nothing', async () => {
  const shell = await filesOf([ANOTHERS]);
  reduceMotion();

  await sends(shell, ownFrame('user_file.deleted', ANOTHERS));
  expect(filesNow()).toEqual(['report of another.pdf']);
  undrawAndRemoveStandInShell();
  const without = await filesOfTwo();
  await sends(without, ownFrame('user_file.uploaded', ANOTHERS));
  await settled();

  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  expect(without.requestsOf(OWN_FILE)).toEqual([]);
});

test('file_list_011_the_ids_of_a_file_are_the_same_whatever_the_case_of_their_letters', async () => {
  const shell = await filesOf([inCapitals(OWN_REPORT), OWN_LOGO]);
  reduceMotion();

  await sends(shell, ownFrame('user_file.uploaded', OWN_REPORT));
  await settled();
  expect(shell.requestsOf(OWN_FILE)).toEqual([]);
  await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));

  expect(filesNow()).toEqual(['logo.png']);
});

test('file_list_011_a_next_page_that_gives_the_ids_in_capitals_adds_no_row_of_a_file_that_shows_or_that_is_gone', async () => {
  const shell = await filesWithNextPage([OWN_REPORT], { kind: 'waits' });
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await sends(shell, ownFrame('user_file.deleted', OWN_LOGO));

  const next = ownRead(inCapitals(OWN_REPORT), inCapitals(OWN_LOGO), OWN_NOTES);
  await act(async () => shell.answerWaiting(OWN_FILES, next));

  expect(await filesShown(2)).toEqual(['Q3 report.pdf', 'notes.txt']);
});

test('file_list_011_the_row_of_a_file_whose_id_the_api_gave_in_capitals_fades_as_it_goes', async () => {
  const shell = await filesOf([inCapitals(OWN_REPORT), OWN_LOGO]);
  vi.useFakeTimers();

  await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));

  expect(rowOf(OWN_REPORT)?.classList.contains('motion-row-out')).toBe(true);
  moveClock(400);
  expect(filesNow()).toEqual(['logo.png']);
});

test('shell_161_the_focus_of_a_files_row_goes_to_the_search_field_as_the_last_row_goes', async () => {
  const shell = await filesOfTwo();
  reduceMotion();
  act(() => rowOf(OWN_LOGO)?.focus());
  await sends(shell, ownFrame('user_file.deleted', OWN_LOGO));
  expect(rowOf(OWN_REPORT)?.contains(document.activeElement)).toBe(true);

  await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));

  await waitFor(() => expect(document.activeElement).toBe(field()));
});

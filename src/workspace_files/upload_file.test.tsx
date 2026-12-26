import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { aFrameDrawn, closedFading, focusComesBackTo } from '../../tests/window/controls';
import { settled } from '../../tests/window/draw';
import {
  ACME_WITH_FILES,
  FILE,
  FILES,
  field,
  fileFrame,
  fileRead,
  fileRows,
  filesAsked,
  filesDrawn,
  filesDrawnFor,
  filesNow,
  filesOfTwo,
  filesRead,
  filesShown,
  fileUploaded,
  LOGO,
  PLAN,
  REPORT,
  rowOf,
  rowsShown,
  searchFor,
  sends,
  UPLOAD_FILE,
} from '../../tests/window/files';
import { typeInWhileTheSearchWaits } from '../../tests/window/list';
import { expectRightBeside } from '../../tests/window/page';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { chooses, dialogsButton, goes, picks, SETUP, uploadsOf } from '../../tests/window/uploads';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';
import type { WorkspaceItem } from '../contract';
import type { ChosenFile } from '../shell';

/** Olivia's plan, as they pick it in the system's file picker. */
const PLAN_PICKED = { file: 7, name: PLAN.name, size: PLAN.size_bytes };

/** Acme, whose person may read its files and its members, and upload none. */
const ACME_WITH_NO_UPLOAD: WorkspaceItem = {
  ...ACME_WITH_FILES,
  permissions: ACME_WITH_FILES.permissions.filter((permission) => permission !== 'files.upload'),
};

/** The buttons `Upload file` that show: the page's, and that of the place with no file yet, in that order. */
const uploadButtons = (): HTMLElement[] => screen.queryAllByRole('button', { name: 'Upload file' });

/** Chooses `picked` in the dialog that the button `Upload file` at `at` of those that show opens. */
async function choosesToUpload(shell: StandInShell, at: number, picked: ChosenFile): Promise<void> {
  picks(shell, picked);
  await userEvent.click(uploadButtons()[at] as HTMLElement);
  await screen.findByRole('dialog', { name: 'Upload a file to Acme' });
  await chooses(picked);
}

/** Uploads the plan by the button `Upload file` at `at` of those that show, whose upload `shell` answers with `replies`, in turn. */
async function uploadsThePlan(shell: StandInShell, at: number, ...replies: Reply[]): Promise<void> {
  shell.replies(UPLOAD_FILE, ...replies);
  await choosesToUpload(shell, at, PLAN_PICKED);
  await userEvent.click(dialogsButton('Upload'));
}

/** Presses the dialog's `Upload`, on a clock that the test moves from here on. */
async function uploadsWithTheClock(): Promise<void> {
  vi.useFakeTimers();
  await act(async () => dialogsButton('Upload').click());
}

/** The list of the report and the logo, on which the upload of the plan is under way. */
async function uploadingToTheList(...reads: Reply[]): Promise<StandInShell> {
  const shell = await filesOfTwo(...reads);
  await uploadsThePlan(shell, 0, { kind: 'waits' });
  await filesShown(3);
  return shell;
}

/** The list of the report and the logo, on which the upload of the plan has just begun, on a clock that the test moves. */
async function uploadingWithTheClock(): Promise<StandInShell> {
  const shell = await filesOfTwo();
  shell.replies(UPLOAD_FILE, { kind: 'waits' });
  await choosesToUpload(shell, 0, PLAN_PICKED);
  await uploadsWithTheClock();
  return shell;
}

/** Whether each row of the table is drawn as one that comes, in their order. */
function comingNow(): boolean[] {
  return fileRows().map((row) => row.classList.contains('motion-row-in'));
}

/** Has the API answer the upload that waits with the plan. */
async function thePlanIsUploaded(shell: StandInShell): Promise<void> {
  await act(async () => shell.answerWaiting(UPLOAD_FILE, fileUploaded(PLAN)));
}

test('workspace_files_020_upload_file_opens_the_dialog_that_uploads_a_file_to_the_workspace', async () => {
  const shell = await filesOfTwo();
  picks(shell, null);

  await userEvent.click(uploadButtons()[0] as HTMLElement);

  const dialog = await screen.findByRole('dialog', { name: 'Upload a file to Acme' });
  expect(within(dialog).getByText('Only members of Acme can download it.')).toBeDefined();
});

test('workspace_files_020_the_button_shows_once_the_list_was_read_and_only_where_the_person_may_upload_a_file', async () => {
  const shell = await filesDrawn({ kind: 'waits' });
  expect(uploadButtons()).toEqual([]);
  shell.replies(BY_ID, workspaceRead(ACME_WITH_NO_UPLOAD), workspaceRead(ACME_WITH_FILES));

  await act(async () => shell.answerWaiting(FILES, filesRead(REPORT)));
  await filesShown(1);

  expect(uploadButtons()).toHaveLength(1);
  const [button] = uploadButtons();
  expectRightBeside(screen.getByRole('heading', { level: 1 }), button?.parentElement as Element);
  const fades = document.querySelectorAll('.motion-fade-in');
  await sends(shell, workspaceUpdated(ACME.id));
  await waitFor(() => expect(uploadButtons()).toEqual([]));
  await sends(shell, workspaceUpdated(ACME.id));
  await waitFor(() => expect(uploadButtons()).toHaveLength(1));
  // What fades in is what did with the page's content: nothing fades where the button comes later (UI-09).
  expect([...document.querySelectorAll('.motion-fade-in')]).toEqual([...fades]);
});

test('workspace_files_020_where_the_permission_goes_the_dialog_goes_and_doesn_t_come_back_with_it', async () => {
  const shell = await filesOfTwo();
  shell.replies(BY_ID, workspaceRead(ACME_WITH_NO_UPLOAD), workspaceRead(ACME_WITH_FILES));
  await userEvent.click(uploadButtons()[0] as HTMLElement);
  await screen.findByRole('dialog');

  await sends(shell, workspaceUpdated(ACME.id));

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(field()));
  await sends(shell, workspaceUpdated(ACME.id));
  await waitFor(() => expect(uploadButtons()).toHaveLength(1));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('workspace_files_020_where_there_is_no_file_yet_a_second_button_stands_under_the_words_only_where_the_person_may_upload_one', async () => {
  await filesDrawn(filesRead());
  const words = await screen.findByText('Files that members upload show up here.');

  const [, second] = uploadButtons();

  expect(words.compareDocumentPosition(second as HTMLElement)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

test('workspace_files_020_where_there_is_no_file_yet_and_the_person_may_upload_none_no_button_shows', async () => {
  await filesDrawnFor({ workspace: ACME_WITH_NO_UPLOAD }, filesRead());

  await screen.findByText('Files that members upload show up here.');

  expect(uploadButtons()).toEqual([]);
});

test('workspace_files_021_an_upload_is_a_row_over_the_files_with_its_name_how_far_it_is_and_its_size', async () => {
  const shell = await uploadingWithTheClock();
  const [request] = uploadsOf(shell);
  expect(request).toMatchObject({
    request: { operation: UPLOAD_FILE, path: { workspace_id: ACME.id }, query: { visibility: 'private' } },
    file: PLAN_PICKED.file,
  });

  await goes(shell, 0, 34);

  expect(comingNow()).toEqual([true, false, false]);
  moveClock(400);
  expect(comingNow()).toEqual([false, false, false]);
  vi.useRealTimers();
  const [upload, ...files] = await rowsShown(3);
  expect(upload).toEqual(['plan.pdf34%', '210 KB', '', '', '', '']);
  expect(files.map(([name]) => name)).toEqual(['Q3 report.pdf', 'logo.png']);
});

test('workspace_files_021_of_two_uploads_each_has_a_row_the_one_that_began_last_first', async () => {
  const shell = await uploadingWithTheClock();
  moveClock(400);
  vi.useRealTimers();
  await choosesToUpload(shell, 0, SETUP);

  await uploadsWithTheClock();
  await goes(shell, 1, 7);

  expect(comingNow()).toEqual([true, false, false, false]);
  expect(filesNow()).toEqual(['setup.exe7%', 'plan.pdf0%', 'Q3 report.pdf', 'logo.png']);
});

test('workspace_files_021_in_a_workspace_of_no_file_the_table_of_the_upload_takes_the_place_of_the_words', async () => {
  const shell = await filesDrawn(filesRead());
  await screen.findByText('No files yet');

  await uploadsThePlan(shell, 0, { kind: 'waits' }, INTERNAL_ERROR);

  expect(await filesShown(1)).toEqual(['plan.pdf0%']);
  expect(screen.queryByText('No files yet')).toBeNull();
  await act(async () => shell.answerWaiting(UPLOAD_FILE, INTERNAL_ERROR));
  expect(await screen.findByText('No files yet')).toBeDefined();
  expect(screen.queryByRole('grid')).toBeNull();
});

test('workspace_files_021_where_the_search_finds_no_file_the_upload_stands_over_the_words_that_say_so', async () => {
  const shell = await uploadingToTheList(filesRead());

  await searchFor('zoe');

  const words = await screen.findByText('No files match “zoe”');
  expect(filesNow()).toEqual(['plan.pdf0%']);
  expect(screen.getByRole('grid').compareDocumentPosition(words)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(shell.requestsOf(FILES)).toHaveLength(2);
});

test('workspace_files_021_where_the_list_couldn_t_be_read_the_upload_stands_over_the_note', async () => {
  const shell = await filesDrawn(INTERNAL_ERROR, filesRead(REPORT));
  const note = await screen.findByText("Couldn't load the files");

  await uploadsThePlan(shell, 0, { kind: 'waits' });

  expect(await filesShown(1)).toEqual(['plan.pdf0%']);
  expect(screen.getByRole('grid').compareDocumentPosition(note)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

test('workspace_files_022_an_upload_becomes_the_row_of_its_file_by_when_it_was_uploaded_with_no_read', async () => {
  const shell = await uploadingToTheList();
  vi.useFakeTimers();

  await act(async () =>
    shell.answerWaiting(UPLOAD_FILE, fileUploaded({ ...PLAN, created_at: '2026-12-01T10:00:00Z' })),
  );

  expect(filesNow()).toEqual(['Q3 report.pdf', 'plan.pdf', 'logo.png']);
  expect(rowOf(PLAN)?.classList.contains('motion-fade-in')).toBe(true);
  moveClock(400);
  expect(rowOf(PLAN)?.classList.contains('motion-fade-in')).toBe(false);
  vi.useRealTimers();
  await sends(shell, fileFrame('file.uploaded', PLAN));
  await settled();
  expect(shell.requestsOf(FILE)).toEqual([]);
  expect(filesNow()).toHaveLength(3);
});

test('workspace_files_022_a_file_whose_frame_came_before_the_answer_shows_once', async () => {
  const shell = await uploadingToTheList();
  shell.replies(FILE, { kind: 'success', status: 200, body: PLAN });
  await sends(shell, fileFrame('file.uploaded', PLAN));
  await filesShown(4);

  await thePlanIsUploaded(shell);

  expect(await filesShown(3)).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']);
});

test('workspace_files_022_a_file_whose_frame_is_answered_after_the_upload_shows_once', async () => {
  const shell = await uploadingToTheList();
  shell.replies(FILE, { kind: 'waits' });
  await sends(shell, fileFrame('file.uploaded', PLAN));
  await thePlanIsUploaded(shell);
  await filesShown(3);

  await act(async () => shell.answerWaiting(FILE, fileRead(PLAN)));

  expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf', 'logo.png']);
});

test('workspace_files_022_an_answer_that_comes_before_the_search_was_read_has_the_first_page_read_with_the_words_of_the_field', async () => {
  const shell = await uploadingToTheList(filesRead(PLAN));
  await typeInWhileTheSearchWaits(field(), 'plan');

  await thePlanIsUploaded(shell);

  await waitFor(() => expect(filesNow()).toEqual(['plan.pdf']));
  expect(shell.requestsOf(FILES).slice(1)).toEqual([filesAsked({ search: 'plan' })]);
});

test('workspace_files_022_while_the_search_field_holds_words_the_first_page_is_read_again_with_them', async () => {
  const shell = await uploadingToTheList(filesRead(REPORT), filesRead(PLAN, REPORT));
  await searchFor('p');
  await waitFor(() => expect(filesNow()).toEqual(['plan.pdf0%', 'Q3 report.pdf']));

  await thePlanIsUploaded(shell);

  await waitFor(() => expect(filesNow()).toEqual(['plan.pdf', 'Q3 report.pdf']));
  expect(shell.requestsOf(FILES).slice(1)).toEqual([
    filesAsked({ search: 'p' }),
    filesAsked({ search: 'p' }),
  ]);
});

test('workspace_files_023_the_notice_of_a_refused_file_stands_between_the_search_field_and_the_list_until_it_is_dismissed', async () => {
  const shell = await filesOfTwo();
  await uploadsThePlan(shell, 0, { kind: 'refusal', status: 422, code: 'files.unsupported_type' });

  const notice = await screen.findByRole('alert');

  expect(notice.textContent).toBe('plan.pdf was not addedThis type of file is not allowed here.');
  expect(field().compareDocumentPosition(notice)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(notice.compareDocumentPosition(screen.getByRole('grid'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByRole('alert')).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('workspace_files_024_as_the_dialog_closes_focus_goes_back_to_the_button_or_to_the_search_field_where_that_has_gone', async () => {
  const shell = await filesDrawn(filesRead());
  await screen.findByText('No files yet');

  await uploadsThePlan(shell, 1, fileUploaded(PLAN), { kind: 'waits' });

  await waitFor(() => expect(filesNow()).toEqual(['plan.pdf']));
  await waitFor(() => expect(document.activeElement).toBe(field()));
  await uploadsThePlan(shell, 0, { kind: 'waits' });
  await focusComesBackTo(() => uploadButtons()[0] as HTMLElement);
});

test('workspace_files_024_where_the_button_goes_while_its_dialog_is_open_cancel_gives_focus_to_the_search_field', async () => {
  await dialogWhoseButtonWent();

  await userEvent.click(dialogsButton('Cancel'));

  await focusComesBackTo(field);
});

/** The dialog that the button of the place with no file opened, which has gone since the logo's row took its place. */
async function dialogWhoseButtonWent(): Promise<void> {
  const shell = await filesDrawn(filesRead());
  await screen.findByText('No files yet');
  shell.replies(FILE, fileRead(LOGO));
  await userEvent.click(uploadButtons()[1] as HTMLElement);
  await screen.findByRole('dialog');
  await sends(shell, fileFrame('file.uploaded', LOGO));
}

test('workspace_files_024_the_search_field_takes_the_focus_once_the_dialog_has_faded_out_and_not_before', async () => {
  await dialogWhoseButtonWent();

  const endTheFade = await closedFading(() => userEvent.click(dialogsButton('Cancel')));
  await aFrameDrawn();
  await aFrameDrawn();
  expect(document.activeElement).not.toBe(field());
  await endTheFade();

  await focusComesBackTo(field);
});

test('workspace_files_024_the_search_field_takes_the_focus_also_where_nothing_held_it_as_the_dialog_closed', async () => {
  await dialogWhoseButtonWent();
  const cancel = dialogsButton('Cancel');
  act(() => (document.activeElement as HTMLElement).blur());

  await act(async () => cancel.click());

  await focusComesBackTo(field);
});

test('workspace_files_024_where_the_button_of_the_place_with_no_file_goes_while_it_holds_focus_the_search_field_takes_it', async () => {
  const shell = await filesDrawn(filesRead());
  await screen.findByText('No files yet');
  shell.replies(FILE, { kind: 'success', status: 200, body: LOGO });
  (uploadButtons()[1] as HTMLElement).focus();

  await sends(shell, fileFrame('file.uploaded', LOGO));

  await filesShown(1);
  expect(document.activeElement).toBe(field());
});

test('workspace_files_024_where_the_button_of_the_place_with_no_file_goes_while_it_holds_no_focus_the_search_field_takes_none', async () => {
  for (const cancelled of [false, true]) {
    const shell = await filesDrawn(filesRead());
    await screen.findByText('No files yet');
    shell.replies(FILE, { kind: 'success', status: 200, body: LOGO });
    const button = uploadButtons()[1] as HTMLElement;
    if (cancelled) {
      await userEvent.click(button);
      await screen.findByRole('dialog');
      await userEvent.click(dialogsButton('Cancel'));
      await focusComesBackTo(() => button);
      act(() => button.blur());
    }

    await sends(shell, fileFrame('file.uploaded', LOGO));

    await filesShown(1);
    expect(document.activeElement).toBe(document.body);
  }
});

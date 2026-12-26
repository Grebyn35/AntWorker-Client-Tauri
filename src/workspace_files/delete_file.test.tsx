import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { DENIED, INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import {
  closedFading,
  expectNoWaitLine,
  expectWaiting,
  expectWorking,
  tabTo,
  waitLine,
} from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME_AS_A_MEMBER,
  ACME_WITH_FILES,
  askedOf,
  askToDelete,
  confirmation,
  confirmationsButton,
  confirmTheDeletion,
  DELETE_FILE,
  DELETED,
  field,
  fileFrame,
  filesDrawnFor,
  filesNow,
  filesOf,
  filesOfTwo,
  filesRead,
  filesShown,
  inCapitals,
  LOGO,
  menuButtonOf,
  NO_SUCH_FILE,
  openMenuOf,
  REPORT,
  rowOf,
  sends,
} from '../../tests/window/files';
import { expectAccessible, expectInOrder, toastOf, tooltip } from '../../tests/window/page';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { refusal } from '../../tests/window/sign_in';
import { reduceMotion } from '../../tests/window/system';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';

/** The list of the report and the logo, whose person asks to delete the report, and whose deletions answer `replies`, in turn. */
async function deletingTheReport(...replies: Reply[]): Promise<StandInShell> {
  const shell = await filesOfTwo();
  shell.replies(DELETE_FILE, ...replies);
  await askToDelete(REPORT);
  return shell;
}

test('workspace_files_014_a_private_files_row_has_the_menu_of_its_actions_only_where_the_person_may_delete_the_files', async () => {
  await filesOfTwo();
  const menu = await openMenuOf(REPORT);
  expect(
    within(menu)
      .getAllByRole('menuitem')
      .map((item) => item.textContent),
  ).toEqual(['Delete']);
  expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Delete' }));
  await expectAccessible(menu);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(menuButtonOf(REPORT)));

  await filesDrawnFor({ workspace: ACME_AS_A_MEMBER }, filesRead(REPORT));
  await filesShown(1);
  expect(menuButtonOf(REPORT)).toBeNull();
});

test('workspace_files_014_tab_walks_to_the_button_of_each_menu_which_has_the_tooltip_actions', async () => {
  await filesOfTwo();

  await userEvent.click(field());

  await tabTo(menuButtonOf(REPORT) as HTMLElement);

  expect(tooltip()).toBe('Actions');
  await tabTo(menuButtonOf(LOGO) as HTMLElement);
});

test('workspace_files_014_where_the_row_goes_while_its_menu_is_open_the_search_field_takes_the_focus', async () => {
  const shell = await filesOfTwo();
  reduceMotion();
  await openMenuOf(REPORT);

  await sends(shell, fileFrame('file.deleted', REPORT));

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('workspace_files_015_delete_asks_first_with_focus_on_cancel_and_says_what_is_lost_of_a_private_and_of_a_public_file', async () => {
  const shell = await deletingTheReport(DELETED);
  expect(screen.getByText("It is deleted for everyone in Acme. This can't be undone.")).toBeDefined();
  expect(document.activeElement).toBe(confirmationsButton('Cancel'));
  await expectAccessible(confirmation() as HTMLElement);

  await userEvent.click(confirmationsButton('Cancel'));

  await waitFor(() => expect(confirmation()).toBeNull());
  await askToDelete(LOGO);
  expect(screen.getByText("Its public link stops working. This can't be undone.")).toBeDefined();
  expect(screen.queryByText(/for everyone in Acme/)).toBeNull();
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(confirmation()).toBeNull());
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(DELETE_FILE)).toEqual([]);
});

test('workspace_files_015_closing_the_confirmation_gives_focus_back_to_the_button_of_the_menu', async () => {
  await deletingTheReport(DELETED);

  await userEvent.click(confirmationsButton('Cancel'));

  await waitFor(() => expect(document.activeElement).toBe(menuButtonOf(REPORT)));
});

test('workspace_files_015_where_the_files_row_has_gone_meanwhile_cancel_gives_focus_to_the_search_field', async () => {
  const shell = await deletingTheReport(DELETED);
  reduceMotion();
  await sends(shell, fileFrame('file.deleted', REPORT));

  await userEvent.click(confirmationsButton('Cancel'));

  await waitFor(() => expect(confirmation()).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(field()));
  expect(filesNow()).toEqual(['logo.png']);
});

test('workspace_files_016_delete_file_deletes_it_and_closes_the_confirmation_with_a_toast_as_its_row_goes', async () => {
  const shell = await deletingTheReport({ kind: 'waits' });
  reduceMotion();

  await confirmTheDeletion();

  expectWorking(confirmationsButton('Delete file'), true);
  expect(confirmationsButton('Cancel').hasAttribute('disabled')).toBe(true);
  await userEvent.keyboard('{Escape}');
  expect(confirmation()).not.toBeNull();
  await act(async () => shell.answerWaiting(DELETE_FILE, DELETED));
  await waitFor(() => expect(confirmation()).toBeNull());
  expect(toastOf('File deleted')).toBeDefined();
  expect(filesNow()).toEqual(['logo.png']);
  expect(shell.requestsOf(DELETE_FILE)).toEqual([askedOf(DELETE_FILE, REPORT)]);
});

test('workspace_files_016_a_press_of_delete_file_as_the_confirmation_fades_out_sends_nothing_and_the_next_files_works', async () => {
  for (const gone of [DELETED, NO_SUCH_FILE]) {
    const shell = await deletingTheReport({ kind: 'waits' });
    await confirmTheDeletion();
    const pressed = confirmationsButton('Delete file');

    const endTheFade = await closedFading(() => act(async () => shell.answerWaiting(DELETE_FILE, gone)));
    await userEvent.click(pressed);
    await endTheFade();

    expect(shell.requestsOf(DELETE_FILE)).toEqual([askedOf(DELETE_FILE, REPORT)]);
    await askToDelete(LOGO);
    expectWorking(confirmationsButton('Delete file'), false);
    await userEvent.click(confirmationsButton('Cancel'));
    await waitFor(() => expect(confirmation()).toBeNull());
    undrawAndRemoveStandInShell();
  }
});

test('workspace_files_016_once_the_row_has_gone_focus_is_on_the_search_field', async () => {
  for (const reduced of [false, true]) {
    const shell = await deletingTheReport({ kind: 'waits' });
    if (reduced) {
      reduceMotion();
    }
    await confirmTheDeletion();
    vi.useFakeTimers();

    await act(async () => shell.answerWaiting(DELETE_FILE, DELETED));
    moveClock(400);

    expect(rowOf(REPORT)).toBeUndefined();
    expect(document.activeElement).toBe(field());
    vi.useRealTimers();
    undrawAndRemoveStandInShell();
  }
});

test('workspace_files_016_where_the_api_says_that_the_file_is_gone_its_row_goes_with_no_frame_and_focus_is_on_the_search_field', async () => {
  await deletingTheReport(NO_SUCH_FILE);
  reduceMotion();

  await confirmTheDeletion();

  await waitFor(() => expect(confirmation()).toBeNull());
  expect(filesNow()).toEqual(['logo.png']);
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('workspace_files_016_a_file_that_someone_else_deleted_meanwhile_goes_as_one_that_the_person_deletes', async () => {
  const shell = await deletingTheReport(NO_SUCH_FILE);
  reduceMotion();
  await sends(shell, fileFrame('file.deleted', REPORT));
  expect(confirmation()).not.toBeNull();

  await confirmTheDeletion();

  await waitFor(() => expect(confirmation()).toBeNull());
  expect(toastOf('File deleted')).toBeDefined();
  expect(filesNow()).toEqual(['logo.png']);
});

test('workspace_files_017_a_refusal_is_said_above_the_buttons_and_the_file_stays', async () => {
  for (const [failure, line] of [
    [INTERNAL_ERROR, "Couldn't delete Q3 report.pdf. Try again, or quote reference 4bf92f."],
    [
      refusal(429, 'request.rate_limited'),
      "Couldn't delete Q3 report.pdf. Try again, or quote reference 4bf92f.",
    ],
    [{ kind: 'undocumented' }, "Couldn't delete Q3 report.pdf. Try again."],
  ] as const) {
    const shell = await deletingTheReport(failure, DELETED);

    await confirmTheDeletion();

    const said = await within(confirmation() as HTMLElement).findByRole('alert');
    expect(said.textContent).toBe(line);
    expectInOrder(said, confirmationsButton('Cancel'), confirmationsButton('Delete file'));
    expectWorking(confirmationsButton('Delete file'), false);
    await userEvent.click(confirmationsButton('Cancel'));
    await waitFor(() => expect(confirmation()).toBeNull());
    expect(rowOf(REPORT)).toBeDefined();
    await askToDelete(REPORT);
    expect(within(confirmation() as HTMLElement).queryByRole('alert')).toBeNull();
    await confirmTheDeletion();
    await waitFor(() => expect(confirmation()).toBeNull());
    expect(shell.requestsOf(DELETE_FILE)).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});

test('workspace_files_017_the_line_of_a_refusal_goes_with_the_next_press', async () => {
  await deletingTheReport(INTERNAL_ERROR, { kind: 'waits' });
  await confirmTheDeletion();
  await within(confirmation() as HTMLElement).findByRole('alert');

  await confirmTheDeletion();

  expectWorking(confirmationsButton('Delete file'), true);
  expect(within(confirmation() as HTMLElement).queryByRole('alert')).toBeNull();
});

test('workspace_files_017_too_many_requests_have_the_button_wait_with_a_line_that_says_when', async () => {
  await deletingTheReport(TOO_MANY);

  await confirmTheDeletion();

  await waitFor(() => expectWaiting(confirmationsButton('Delete file'), true));
  expect(waitLine().textContent).toMatch(/^Too many tries\. You can try again in \d+ minutes?\.$/);
  expectInOrder(waitLine(), confirmationsButton('Cancel'), confirmationsButton('Delete file'));
  expect(within(confirmation() as HTMLElement).queryByRole('alert')).toBeNull();
});

test('workspace_files_017_with_no_answer_the_toast_of_no_connection_shows_and_the_confirmation_stays', async () => {
  await deletingTheReport({ kind: 'no_answer' });

  await confirmTheDeletion();

  await waitFor(() => expect(toastOf('No connection')).toBeDefined());
  expect(confirmation()).not.toBeNull();
  expectNoWaitLine();
});

test('workspace_files_014_where_the_permission_to_delete_goes_a_private_files_menu_and_the_confirmation_go', async () => {
  const shell = await deletingTheReport(DENIED);
  shell.replies(BY_ID, workspaceRead(ACME_AS_A_MEMBER), workspaceRead(ACME_WITH_FILES));

  await sends(shell, workspaceUpdated(ACME.id));

  await waitFor(() => expect(confirmation()).toBeNull());
  expect(menuButtonOf(REPORT)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(field()));
  await sends(shell, workspaceUpdated(ACME.id));
  await waitFor(() => expect(menuButtonOf(REPORT)).not.toBeNull());
  expect(confirmation()).toBeNull();
});

test('workspace_files_018_a_file_whose_id_the_api_gave_in_capitals_goes_once_the_person_deletes_it', async () => {
  const shell = await filesOf([inCapitals(REPORT), LOGO]);
  reduceMotion();
  shell.replies(DELETE_FILE, DELETED);
  await askToDelete(REPORT);

  await confirmTheDeletion();

  await waitFor(() => expect(filesNow()).toEqual(['logo.png']));
});

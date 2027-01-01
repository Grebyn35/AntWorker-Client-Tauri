import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import {
  aFrameDrawn,
  closedFading,
  expectNoWaitLine,
  expectWaiting,
  expectWorking,
  tabTo,
  waitLine,
} from '../../tests/window/controls';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  askedOfOwn,
  askToDelete,
  confirmation,
  confirmationsButton,
  confirmTheDeletion,
  DELETE_OWN,
  DELETED,
  field,
  filesNow,
  filesOf,
  filesOfTwo,
  inCapitals,
  leavesThePage,
  letsThem,
  menuButtonOf,
  NO_SUCH_FILE,
  OWN_LOGO,
  OWN_REPORT,
  openMenuOf,
  ownFrame,
  rowOf,
  sends,
} from '../../tests/window/file_list';
import { expectAccessible, expectInOrder, toastOf, tooltip } from '../../tests/window/page';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { refusal } from '../../tests/window/sign_in';
import { reduceMotion } from '../../tests/window/system';
import type { UserFile } from '../contract';

/** The list of the report and the logo, whose person asks to delete the report, and whose deletions answer `replies`, in turn. */
async function deletingTheReport(...replies: Reply[]): Promise<StandInShell> {
  const shell = await filesOfTwo();
  shell.replies(DELETE_OWN, ...replies);
  await askToDelete(OWN_REPORT);
  return shell;
}

/** The button that opens the menu of `file`, also while a dialog hides it from a screen reader, or `null` where its row has none. */
function hiddenMenuButton({ name }: UserFile): HTMLElement | null {
  return screen.queryByRole('button', { name: `Actions for ${name}`, hidden: true });
}

/** The list whose person confirmed the deletion of the report, which waits, and whose confirmation went as they may delete no file any more. */
async function deletingTheReportWithNoPermissionLeft(): Promise<StandInShell> {
  const shell = await deletingTheReport({ kind: 'waits' });
  await confirmTheDeletion();
  letsThem({ delete: false });
  await waitFor(() => expect(confirmation()).toBeNull());
  return shell;
}

test('file_list_019_a_private_files_row_has_the_menu_of_its_actions_only_where_the_person_may_delete_the_files', async () => {
  await filesOfTwo();
  const menu = await openMenuOf(OWN_REPORT);
  expect(
    within(menu)
      .getAllByRole('menuitem')
      .map((item) => item.textContent),
  ).toEqual(['Delete']);
  expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Delete' }));
  await expectAccessible(menu);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(menuButtonOf(OWN_REPORT)));

  letsThem({ delete: false });
  expect(menuButtonOf(OWN_REPORT)).toBeNull();
});

test('file_list_019_tab_walks_to_the_button_of_each_menu_which_has_the_tooltip_actions', async () => {
  await filesOfTwo();

  await userEvent.click(field());

  await tabTo(menuButtonOf(OWN_REPORT) as HTMLElement);

  expect(tooltip()).toBe('Actions');
  await tabTo(menuButtonOf(OWN_LOGO) as HTMLElement);
});

test('file_list_019_where_the_row_goes_while_its_menu_is_open_the_search_field_takes_the_focus', async () => {
  const shell = await filesOfTwo();
  reduceMotion();
  await openMenuOf(OWN_REPORT);

  await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('file_list_020_delete_asks_first_with_focus_on_cancel_and_says_what_is_lost_of_a_private_and_of_a_public_file', async () => {
  const shell = await deletingTheReport(DELETED);
  expect(screen.getByText('It is lost.')).toBeDefined();
  expect(document.activeElement).toBe(confirmationsButton('Cancel'));
  await expectAccessible(confirmation() as HTMLElement);

  await userEvent.click(confirmationsButton('Cancel'));

  await waitFor(() => expect(confirmation()).toBeNull());
  await askToDelete(OWN_LOGO);
  expect(screen.getByText("Its public link stops working. This can't be undone.")).toBeDefined();
  expect(screen.queryByText('It is lost.')).toBeNull();
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(confirmation()).toBeNull());
  expect(filesNow()).toEqual(['Q3 report.pdf', 'logo.png']);
  expect(shell.requestsOf(DELETE_OWN)).toEqual([]);
});

test('file_list_020_closing_the_confirmation_gives_focus_back_to_the_button_of_the_menu', async () => {
  await deletingTheReport(DELETED);

  await userEvent.click(confirmationsButton('Cancel'));

  await waitFor(() => expect(document.activeElement).toBe(menuButtonOf(OWN_REPORT)));
});

test('file_list_020_where_the_files_row_has_gone_meanwhile_cancel_gives_focus_to_the_search_field', async () => {
  const shell = await deletingTheReport(DELETED);
  reduceMotion();
  await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));

  await userEvent.click(confirmationsButton('Cancel'));

  await waitFor(() => expect(confirmation()).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(field()));
  expect(filesNow()).toEqual(['logo.png']);
});

test('file_list_021_delete_file_deletes_it_and_closes_the_confirmation_with_a_toast_as_its_row_goes', async () => {
  const shell = await deletingTheReport({ kind: 'waits' });
  reduceMotion();

  await confirmTheDeletion();

  expectWorking(confirmationsButton('Delete file'), true);
  expect(confirmationsButton('Cancel').hasAttribute('disabled')).toBe(true);
  await userEvent.keyboard('{Escape}');
  expect(confirmation()).not.toBeNull();
  await act(async () => shell.answerWaiting(DELETE_OWN, DELETED));
  await waitFor(() => expect(confirmation()).toBeNull());
  expect(toastOf('File deleted')).toBeDefined();
  expect(filesNow()).toEqual(['logo.png']);
  expect(shell.requestsOf(DELETE_OWN)).toEqual([askedOfOwn(DELETE_OWN, OWN_REPORT)]);
});

test('file_list_021_a_press_of_delete_file_as_the_confirmation_fades_out_sends_nothing_and_the_next_files_works', async () => {
  for (const gone of [DELETED, NO_SUCH_FILE]) {
    const shell = await deletingTheReport({ kind: 'waits' });
    await confirmTheDeletion();
    const pressed = confirmationsButton('Delete file');

    const endTheFade = await closedFading(() => act(async () => shell.answerWaiting(DELETE_OWN, gone)));
    await userEvent.click(pressed);
    await endTheFade();

    expect(shell.requestsOf(DELETE_OWN)).toEqual([askedOfOwn(DELETE_OWN, OWN_REPORT)]);
    await askToDelete(OWN_LOGO);
    expectWorking(confirmationsButton('Delete file'), false);
    await userEvent.click(confirmationsButton('Cancel'));
    await waitFor(() => expect(confirmation()).toBeNull());
    undrawAndRemoveStandInShell();
  }
});

test('file_list_021_once_the_row_has_gone_focus_is_on_the_search_field', async () => {
  for (const reduced of [false, true]) {
    const shell = await deletingTheReport({ kind: 'waits' });
    if (reduced) {
      reduceMotion();
    }
    await confirmTheDeletion();
    vi.useFakeTimers();

    await act(async () => shell.answerWaiting(DELETE_OWN, DELETED));
    moveClock(400);

    expect(rowOf(OWN_REPORT)).toBeUndefined();
    expect(document.activeElement).toBe(field());
    vi.useRealTimers();
    undrawAndRemoveStandInShell();
  }
});

test('file_list_021_once_a_public_files_row_has_gone_whose_menu_stood_until_then_focus_is_on_the_search_field', async () => {
  const shell = await filesOfTwo();
  shell.replies(DELETE_OWN, { kind: 'waits' });
  await askToDelete(OWN_LOGO);
  await confirmTheDeletion();

  // The confirmation has faded out before the row has.
  const endTheFade = await closedFading(() => act(async () => shell.answerWaiting(DELETE_OWN, DELETED)));
  await endTheFade();

  expect(menuButtonOf(OWN_LOGO)).not.toBeNull();
  await waitFor(() => expect(rowOf(OWN_LOGO)).toBeUndefined());
  expect(document.activeElement).toBe(field());
});

test('file_list_021_a_menu_that_the_person_opens_as_the_confirmation_has_just_gone_stays_open', async () => {
  const shell = await deletingTheReport({ kind: 'waits' });
  await confirmTheDeletion();
  const endTheFade = await closedFading(() => act(async () => shell.answerWaiting(DELETE_OWN, DELETED)));
  // The frame in which focus goes on comes once the person has opened the menu.
  const frames: FrameRequestCallback[] = [];
  const holding = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((frame) => frames.push(frame));
  await endTheFade();
  holding.mockRestore();
  expect(frames).not.toEqual([]);

  const menu = await openMenuOf(OWN_LOGO);
  act(() => {
    for (const frame of frames) {
      frame(performance.now());
    }
  });
  await aFrameDrawn();

  expect(screen.queryByRole('menu')).toBe(menu);
  expect(menu.contains(document.activeElement)).toBe(true);
});

test('file_list_021_where_the_api_says_that_the_file_is_gone_its_row_goes_with_no_frame_and_focus_is_on_the_search_field', async () => {
  await deletingTheReport(NO_SUCH_FILE);
  reduceMotion();

  await confirmTheDeletion();

  await waitFor(() => expect(confirmation()).toBeNull());
  expect(filesNow()).toEqual(['logo.png']);
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('file_list_021_a_deletion_of_a_file_that_is_gone_says_no_failure_as_the_confirmation_fades_out', async () => {
  const shell = await deletingTheReport({ kind: 'waits' });
  await confirmTheDeletion();
  const fading = confirmation() as HTMLElement;

  const endTheFade = await closedFading(() => act(async () => shell.answerWaiting(DELETE_OWN, NO_SUCH_FILE)));

  expect(within(fading).queryByRole('alert')).toBeNull();
  await endTheFade();
});

test('file_list_021_a_file_that_someone_else_deleted_meanwhile_goes_as_one_that_the_person_deletes', async () => {
  const shell = await deletingTheReport(NO_SUCH_FILE);
  reduceMotion();
  await sends(shell, ownFrame('user_file.deleted', OWN_REPORT));
  expect(confirmation()).not.toBeNull();

  await confirmTheDeletion();

  await waitFor(() => expect(confirmation()).toBeNull());
  expect(toastOf('File deleted')).toBeDefined();
  expect(filesNow()).toEqual(['logo.png']);
});

test('file_list_022_a_refusal_is_said_above_the_buttons_and_the_file_stays', async () => {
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
    await waitFor(() => expect(document.activeElement).toBe(menuButtonOf(OWN_REPORT)));
    expect(rowOf(OWN_REPORT)).toBeDefined();
    await askToDelete(OWN_REPORT);
    expect(within(confirmation() as HTMLElement).queryByRole('alert')).toBeNull();
    await confirmTheDeletion();
    await waitFor(() => expect(confirmation()).toBeNull());
    expect(shell.requestsOf(DELETE_OWN)).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});

test('file_list_022_the_line_of_a_refusal_goes_with_the_next_press', async () => {
  await deletingTheReport(INTERNAL_ERROR, { kind: 'waits' });
  await confirmTheDeletion();
  await within(confirmation() as HTMLElement).findByRole('alert');

  await confirmTheDeletion();

  expectWorking(confirmationsButton('Delete file'), true);
  expect(within(confirmation() as HTMLElement).queryByRole('alert')).toBeNull();
});

test('file_list_022_too_many_requests_have_the_button_wait_with_a_line_that_says_when', async () => {
  await deletingTheReport(TOO_MANY);

  await confirmTheDeletion();

  await waitFor(() => expectWaiting(confirmationsButton('Delete file'), true));
  expect(waitLine().textContent).toMatch(/^Too many tries\. You can try again in \d+ minutes?\.$/);
  expectInOrder(waitLine(), confirmationsButton('Cancel'), confirmationsButton('Delete file'));
  expect(within(confirmation() as HTMLElement).queryByRole('alert')).toBeNull();
});

test('file_list_022_with_no_answer_the_toast_of_no_connection_shows_and_the_confirmation_stays', async () => {
  await deletingTheReport({ kind: 'no_answer' });

  await confirmTheDeletion();

  await waitFor(() => expect(toastOf('No connection')).toBeDefined());
  expect(confirmation()).not.toBeNull();
  expectNoWaitLine();
  expectWorking(confirmationsButton('Delete file'), false);
  await userEvent.click(confirmationsButton('Cancel'));
  await waitFor(() => expect(document.activeElement).toBe(menuButtonOf(OWN_REPORT)));
});

test('file_list_022_a_refusal_that_comes_once_the_page_has_gone_is_said_by_a_toast', async () => {
  const shell = await deletingTheReport({ kind: 'waits' });
  await confirmTheDeletion();
  leavesThePage();

  await act(async () => shell.answerWaiting(DELETE_OWN, INTERNAL_ERROR));

  expect(within(toastOf("Couldn't delete the file")).getByText(/quote reference 4bf92f/)).toBeDefined();
});

test('file_list_022_an_undocumented_answer_that_comes_once_the_person_may_delete_no_file_any_more_is_said_by_a_toast', async () => {
  const shell = await deletingTheReportWithNoPermissionLeft();

  await act(async () => shell.answerWaiting(DELETE_OWN, { kind: 'undocumented' }));

  const said = within(toastOf("Couldn't delete the file"));
  expect(said.getByText('Nothing was changed. Try again.')).toBeDefined();
  expect(rowOf(OWN_REPORT)).toBeDefined();
});

test('file_list_019_a_file_whose_deletion_is_under_way_offers_none_again_until_it_is_refused', async () => {
  const shell = await deletingTheReportWithNoPermissionLeft();

  letsThem({});

  await waitFor(() => expect(menuButtonOf(OWN_LOGO)).not.toBeNull());
  expect(menuButtonOf(OWN_REPORT)).toBeNull();
  // The refusal of another file's deletion says nothing of this one's.
  shell.replies(DELETE_OWN, INTERNAL_ERROR);
  await askToDelete(OWN_LOGO);
  expect(hiddenMenuButton(OWN_REPORT)).toBeNull();
  await confirmTheDeletion();
  await within(confirmation() as HTMLElement).findByRole('alert');
  await userEvent.click(confirmationsButton('Cancel'));
  await waitFor(() => expect(confirmation()).toBeNull());
  expect(menuButtonOf(OWN_REPORT)).toBeNull();
  await act(async () => shell.answerWaiting(DELETE_OWN, INTERNAL_ERROR));
  await askToDelete(OWN_REPORT);
  expectWorking(confirmationsButton('Delete file'), false);
  expect(document.activeElement).toBe(confirmationsButton('Cancel'));
});

test('file_list_019_the_row_of_a_deleted_file_offers_no_deletion_as_it_goes', async () => {
  const shell = await deletingTheReport({ kind: 'waits' });
  await confirmTheDeletion();
  vi.useFakeTimers();

  await act(async () => shell.answerWaiting(DELETE_OWN, DELETED));

  expect(rowOf(OWN_REPORT)).toBeDefined();
  expect(menuButtonOf(OWN_REPORT)).toBeNull();
});

test('file_list_020_a_press_of_delete_file_as_the_confirmation_fades_out_sends_nothing', async () => {
  const cancels = (): Promise<void> => userEvent.click(confirmationsButton('Cancel'));
  const mayDeleteNone = async (): Promise<void> => letsThem({ delete: false });
  for (const closes of [cancels, mayDeleteNone]) {
    const shell = await deletingTheReport(DELETED);
    const pressed = confirmationsButton('Delete file');

    const endTheFade = await closedFading(closes);
    await userEvent.click(pressed);
    await endTheFade();

    expect(shell.requestsOf(DELETE_OWN)).toEqual([]);
    undrawAndRemoveStandInShell();
  }
});

test('file_list_022_too_many_requests_and_no_answer_once_the_page_has_gone_are_said_by_a_toast', async () => {
  for (const [failure, title, line] of [
    [TOO_MANY, "Couldn't delete the file", /^Too many tries\. You can try again in \d+ minutes\.$/],
    [{ kind: 'no_answer' }, 'No connection', /Check your connection/],
  ] as const) {
    const shell = await deletingTheReport({ kind: 'waits' });
    await confirmTheDeletion();
    leavesThePage();

    await act(async () => shell.answerWaiting(DELETE_OWN, failure));

    expect(within(toastOf(title)).getByText(line)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('file_list_020_the_answer_to_the_deletion_of_a_file_leaves_the_confirmation_of_another_open', async () => {
  const shell = await deletingTheReportWithNoPermissionLeft();
  reduceMotion();
  letsThem({});
  const asked = await askToDelete(OWN_LOGO);

  await act(async () => shell.answerWaiting(DELETE_OWN, DELETED));

  expect(confirmation()).toBe(asked);
  expect(document.activeElement).toBe(confirmationsButton('Cancel'));
  await userEvent.click(confirmationsButton('Cancel'));
  await waitFor(() => expect(confirmation()).toBeNull());
  expect(filesNow()).toEqual(['logo.png']);
});

test('file_list_019_where_the_person_may_delete_no_file_any_more_a_private_files_menu_and_the_confirmation_go', async () => {
  await deletingTheReport(DELETED);

  letsThem({ delete: false });

  await waitFor(() => expect(confirmation()).toBeNull());
  expect(menuButtonOf(OWN_REPORT)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(field()));
  letsThem({});
  await waitFor(() => expect(menuButtonOf(OWN_REPORT)).not.toBeNull());
  expect(confirmation()).toBeNull();
});

test('file_list_011_a_file_whose_id_the_api_gave_in_capitals_goes_once_the_person_deletes_it', async () => {
  const shell = await filesOf([inCapitals(OWN_REPORT), OWN_LOGO]);
  reduceMotion();
  shell.replies(DELETE_OWN, { kind: 'waits' });
  await askToDelete(OWN_REPORT);

  await confirmTheDeletion();

  expectWorking(confirmationsButton('Delete file'), true);
  expect(hiddenMenuButton(OWN_REPORT)).not.toBeNull();
  await act(async () => shell.answerWaiting(DELETE_OWN, DELETED));
  await waitFor(() => expect(filesNow()).toEqual(['logo.png']));
});

test('file_list_019_where_a_button_goes_and_its_row_stays_the_search_field_takes_the_focus', async () => {
  const download = (): HTMLElement | null => screen.queryByRole('button', { name: 'Download Q3 report.pdf' });
  for (const [button, may] of [
    [() => menuButtonOf(OWN_REPORT), { delete: false }],
    [download, { download: false }],
  ] as const) {
    await filesOfTwo();
    await userEvent.click(field());
    await tabTo(button() as HTMLElement);

    letsThem(may);

    expect(button()).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(field()));
    undrawAndRemoveStandInShell();
  }
});

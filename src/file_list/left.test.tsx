import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { moveClock } from '../../tests/window/clock';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  askToDelete,
  confirmTheDeletion,
  DELETE_OWN,
  DELETED,
  fileRead,
  filesOfTwo,
  filesShown,
  fileUploaded,
  leavesThePage,
  NO_SUCH_FILE,
  OWN_FILE,
  OWN_FILES,
  OWN_PLAN,
  OWN_REPORT,
  ownFrame,
  ownRead,
  PLAN_PICKED,
  searchFor,
  sends,
  UPLOAD_OWN,
  uploads,
} from '../../tests/window/file_list';
import { toastOf } from '../../tests/window/page';

test('file_list_023_a_read_of_a_file_that_is_answered_or_refused_once_the_page_has_gone_reads_nothing_more', async () => {
  for (const answer of [fileRead(OWN_PLAN), NO_SUCH_FILE]) {
    const shell = await filesOfTwo();
    shell.replies(OWN_FILE, { kind: 'waits' });
    await sends(shell, ownFrame('user_file.uploaded', OWN_PLAN));
    leavesThePage();

    await act(async () => shell.answerWaiting(OWN_FILE, answer));
    await settled();

    expect(shell.requestsOf(OWN_FILES)).toHaveLength(1);
    expect(shell.requestsOf(OWN_FILE)).toHaveLength(1);
    undrawAndRemoveStandInShell();
  }
});

test('file_list_023_an_upload_that_is_answered_once_the_page_has_gone_reads_nothing_more', async () => {
  const shell = await filesOfTwo();
  shell.replies(UPLOAD_OWN, { kind: 'waits' });
  await uploads(shell, 0, PLAN_PICKED);
  await filesShown(3);
  leavesThePage();

  await act(async () => shell.answerWaiting(UPLOAD_OWN, fileUploaded(OWN_PLAN)));
  await settled();

  expect(shell.requestsOf(OWN_FILES)).toHaveLength(1);
});

test('file_list_023_a_deletion_that_is_answered_once_the_page_has_gone_is_said_all_the_same', async () => {
  const shell = await filesOfTwo();
  shell.replies(DELETE_OWN, { kind: 'waits' });
  await askToDelete(OWN_REPORT);
  await confirmTheDeletion();
  leavesThePage();
  vi.useFakeTimers();

  await act(async () => shell.answerWaiting(DELETE_OWN, DELETED));
  // The row that showed would go by now, whose list has gone.
  moveClock(400);

  expect(toastOf('File deleted')).toBeDefined();
});

test('file_list_023_an_upload_that_is_answered_once_the_page_has_gone_with_a_search_reads_no_list', async () => {
  const shell = await filesOfTwo(ownRead(OWN_REPORT));
  shell.replies(UPLOAD_OWN, { kind: 'waits' });
  await uploads(shell, 0, PLAN_PICKED);
  await searchFor('q3');
  await filesShown(2);
  leavesThePage();

  await act(async () => shell.answerWaiting(UPLOAD_OWN, fileUploaded(OWN_PLAN)));
  await settled();

  expect(shell.requestsOf(OWN_FILES)).toHaveLength(2);
});

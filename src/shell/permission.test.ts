import { afterEach, expect, test } from 'vitest';
import {
  DELETE,
  DELETED,
  deletion,
  expectTheRequestWaitsForItsAnswer,
  SUPERADMIN_DELETE,
  WORKSPACE,
} from '../../tests/window/answers';
import { PROOF } from '../../tests/window/proof';
import { removeStandInShell, shellTakingLines, TRACE_ID } from '../../tests/window/shell';
import { answerWith, send, sendAsIs } from './index';

afterEach(removeStandInShell);

/** The refusal of a permission. */
const DENIED = { kind: 'refusal', status: 403, code: 'request.permission_denied' } as const;

/**
 * Gives the bridge an answer to a refusal of a permission that says `went`, and an answer to a
 * refusal of the proof that says it passed, and gives what each was asked, in turn.
 */
function answering(went: boolean) {
  const asked: { permissions: [string, string][]; proofs: number } = { permissions: [], proofs: 0 };
  answerWith({
    reauthentication: () => {
      asked.proofs += 1;
      return Promise.resolve(true);
    },
    permissionDenied: (workspace, permission) => {
      asked.permissions.push([workspace, permission]);
      return Promise.resolve(went);
    },
  });
  return asked;
}

test('shell_082_a_refusal_of_a_permission_asks_the_answer_with_the_workspace_and_the_permission_and_where_it_went_the_request_ends_as_answered', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, DENIED, DELETED);
  const asked = answering(true);

  await expect(send(deletion)).rejects.toEqual({ kind: 'answered', code: 'request.permission_denied' });
  expect(asked.permissions).toEqual([[WORKSPACE, 'workspace.delete']]);
  expect(shell.requestsOf(DELETE)).toHaveLength(1);
});

test('shell_082_where_the_answer_says_that_the_permission_didnt_go_the_refusal_ends_the_request', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, DENIED, DELETED);
  const asked = answering(false);

  await expect(send(deletion)).rejects.toEqual({
    kind: 'refusal',
    status: 403,
    code: 'request.permission_denied',
    trace_id: TRACE_ID,
  });
  expect(asked.permissions).toHaveLength(1);
  expect(shell.requestsOf(DELETE)).toHaveLength(1);
});

test('shell_082_the_request_waits_while_the_answer_is_asked', async () => {
  await expectTheRequestWaitsForItsAnswer(DENIED, (asked) => ({ permissionDenied: asked }));
});

test('shell_082_a_refusal_of_a_permission_of_the_request_sent_again_after_a_proof_is_answered_so_too', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, PROOF, DENIED);
  const asked = answering(true);

  await expect(send(deletion)).rejects.toEqual({ kind: 'answered', code: 'request.permission_denied' });
  expect(asked.proofs).toBe(1);
  expect(asked.permissions).toEqual([[WORKSPACE, 'workspace.delete']]);
  expect(shell.requestsOf(DELETE)).toHaveLength(2);
});

test('shell_082_a_refusal_of_a_permission_of_an_operation_of_a_superadmin_asks_no_answer', async () => {
  const shell = shellTakingLines();
  shell.replies(SUPERADMIN_DELETE, DENIED);
  const asked = answering(true);

  await expect(
    send({ operation: SUPERADMIN_DELETE, path: { workspace_id: WORKSPACE } }),
  ).rejects.toMatchObject({
    kind: 'refusal',
    code: 'request.permission_denied',
  });
  expect(asked.permissions).toEqual([]);
});

test('shell_082_a_refusal_of_a_permission_of_a_status_that_the_copy_doesnt_document_for_it_asks_no_answer', async () => {
  // TEST-04's exception: the copy documents `request.permission_denied` of the deletion with 403
  // alone, and the test gives it with 404 to show that the bridge asks for no answer to a refusal
  // that the copy doesn't document for the operation with its status.
  const shell = shellTakingLines();
  shell.replies(DELETE, { ...DENIED, status: 404, checked: false });
  const asked = answering(true);

  await expect(send(deletion)).rejects.toMatchObject({ kind: 'refusal', status: 404 });
  expect(asked.permissions).toEqual([]);
});

test('shell_082_a_refusal_of_another_code_asks_no_answer', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, { kind: 'refusal', status: 403, code: 'request.origin_not_allowed' });
  const asked = answering(true);

  await expect(send(deletion)).rejects.toMatchObject({ code: 'request.origin_not_allowed' });
  expect(asked.permissions).toEqual([]);
});

test('shell_082_where_the_composition_file_gave_no_answer_to_it_the_refusal_ends_the_request', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, DENIED);
  answerWith({ reauthentication: () => Promise.resolve(true) });

  await expect(send(deletion)).rejects.toMatchObject({ kind: 'refusal', code: 'request.permission_denied' });
  expect(shell.requestsOf(DELETE)).toHaveLength(1);
});

test('shell_083_send_as_is_asks_for_none_of_the_answers', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, DENIED, PROOF, DELETED);
  const asked = answering(true);

  await expect(sendAsIs(deletion)).rejects.toMatchObject({
    kind: 'refusal',
    code: 'request.permission_denied',
  });
  await expect(sendAsIs(deletion)).rejects.toMatchObject({
    kind: 'refusal',
    code: 'request.reauthentication_required',
  });
  await expect(sendAsIs(deletion)).resolves.toEqual({ operation: DELETE, status: 204, body: null });
  expect(asked).toEqual({ permissions: [], proofs: 0 });
  expect(shell.requestsOf(DELETE)).toHaveLength(3);
});

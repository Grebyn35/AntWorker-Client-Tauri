import { afterEach, expect, test, vi } from 'vitest';
import { PROOF } from '../../tests/window/proof';
import { removeStandInShell, shellTakingLines, TRACE_ID } from '../../tests/window/shell';
import { answerWith, send, sendAsIs } from './index';

afterEach(removeStandInShell);

/** An operation of a workspace, whose `x-permission` is `workspace.delete`, for which the copy documents both refusals that the areas answer. */
const DELETE = 'DELETE /v1/workspaces/{workspace_id}';

/** An operation of a superadmin, for which the copy documents `request.permission_denied`. */
const SUPERADMIN_DELETE = 'DELETE /v1/superadmin/workspaces/{workspace_id}';

/** The workspace that the requests name. */
const WORKSPACE = '7c6b5a49-3827-4f16-8e5d-4c3b2a190807';

/** The request of {@link DELETE} of {@link WORKSPACE}. */
const deletion = { operation: DELETE, path: { workspace_id: WORKSPACE } } as const;

/** The refusal of a permission. */
const DENIED = { kind: 'refusal', status: 403, code: 'request.permission_denied' } as const;

/** The answer of 204 to {@link DELETE}. */
const DELETED = { kind: 'success', status: 204, body: null } as const;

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
  const shell = shellTakingLines();
  shell.replies(DELETE, DENIED);
  let answer: (went: boolean) => void = () => undefined;
  answerWith({ permissionDenied: () => new Promise((given) => (answer = given)) });
  let ended = false;

  const sent = send(deletion).catch(() => {
    ended = true;
  });
  await vi.waitFor(() => expect(shell.requestsOf(DELETE)).toHaveLength(1));
  await new Promise((turned) => setTimeout(turned));

  expect(ended).toBe(false);
  answer(true);
  await sent;
  expect(ended).toBe(true);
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

test('shell_082_a_refusal_of_a_permission_that_the_copy_doesnt_document_for_the_operation_or_its_status_asks_no_answer', async () => {
  // TEST-04's exception: the copy documents neither refusal, which the test gives to show that the
  // bridge asks for no answer to a refusal that the copy doesn't document.
  const shell = shellTakingLines();
  shell.replies('GET /v1/workspaces', { ...DENIED, checked: false });
  shell.replies(DELETE, { ...DENIED, status: 404, checked: false });
  const asked = answering(true);

  await expect(send({ operation: 'GET /v1/workspaces', query: {} })).rejects.toMatchObject({
    kind: 'refusal',
    status: 403,
  });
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

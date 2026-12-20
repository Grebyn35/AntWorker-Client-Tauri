import { afterEach, expect, test, vi } from 'vitest';
import { PROOF } from '../../tests/window/proof';
import { removeStandInShell, shellTakingLines, TRACE_ID } from '../../tests/window/shell';
import { answerWith, send, sendAsIs } from './index';

afterEach(removeStandInShell);

/** An operation of a workspace, for which the copy documents `request.not_found` and the refusal of the proof. */
const DELETE = 'DELETE /v1/workspaces/{workspace_id}';

/** An operation of a superadmin whose path names a workspace, for which the copy documents no `request.not_found`. */
const SUPERADMIN_DELETE = 'DELETE /v1/superadmin/workspaces/{workspace_id}';

/** The workspace that the requests name. */
const WORKSPACE = '7c6b5a49-3827-4f16-8e5d-4c3b2a190807';

/** The request of {@link DELETE} of {@link WORKSPACE}. */
const deletion = { operation: DELETE, path: { workspace_id: WORKSPACE } } as const;

/** The refusal of a workspace of which the person is no member. */
const NOT_FOUND = { kind: 'refusal', status: 404, code: 'request.not_found' } as const;

/** The answer of 204 to {@link DELETE}. */
const DELETED = { kind: 'success', status: 204, body: null } as const;

/**
 * Gives the bridge an answer to a refusal of `request.not_found` that says `went`, an answer to a
 * refusal of a permission that says the same, and an answer to a refusal of the proof that says it
 * passed, and gives the workspaces that the first was asked of, in turn, and how many times each
 * other was asked.
 */
function answering(went: boolean) {
  const asked: { workspaces: string[]; permissions: number; proofs: number } = {
    workspaces: [],
    permissions: 0,
    proofs: 0,
  };
  answerWith({
    reauthentication: () => {
      asked.proofs += 1;
      return Promise.resolve(true);
    },
    permissionDenied: () => {
      asked.permissions += 1;
      return Promise.resolve(went);
    },
    notFound: (workspace) => {
      asked.workspaces.push(workspace);
      return Promise.resolve(went);
    },
  });
  return asked;
}

test('shell_085_a_refusal_of_not_found_asks_the_answer_with_the_workspace_and_where_it_went_the_request_ends_as_answered', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, NOT_FOUND, DELETED);
  const asked = answering(true);

  await expect(send(deletion)).rejects.toEqual({ kind: 'answered', code: 'request.not_found' });
  expect(asked).toEqual({ workspaces: [WORKSPACE], permissions: 0, proofs: 0 });
  expect(shell.requestsOf(DELETE)).toHaveLength(1);
});

test('shell_085_where_the_answer_says_that_the_person_is_a_member_the_refusal_ends_the_request', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, NOT_FOUND, DELETED);
  const asked = answering(false);

  await expect(send(deletion)).rejects.toEqual({
    kind: 'refusal',
    status: 404,
    code: 'request.not_found',
    trace_id: TRACE_ID,
  });
  expect(asked.workspaces).toHaveLength(1);
  expect(shell.requestsOf(DELETE)).toHaveLength(1);
});

test('shell_085_the_request_waits_while_the_answer_is_asked', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, NOT_FOUND);
  let answer: (went: boolean) => void = () => undefined;
  answerWith({ notFound: () => new Promise((given) => (answer = given)) });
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

test('shell_085_a_refusal_of_not_found_of_the_request_sent_again_after_a_proof_is_answered_so_too', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, PROOF, NOT_FOUND);
  const asked = answering(true);

  await expect(send(deletion)).rejects.toEqual({ kind: 'answered', code: 'request.not_found' });
  expect(asked).toEqual({ workspaces: [WORKSPACE], permissions: 0, proofs: 1 });
  expect(shell.requestsOf(DELETE)).toHaveLength(2);
});

test('shell_085_a_refusal_of_not_found_that_the_copy_doesnt_document_for_the_operation_or_its_status_asks_no_answer', async () => {
  // TEST-04's exception: the copy documents neither refusal. The path of each request names the
  // workspace, and the copy documents `request.not_found` for no status of the superadmin's
  // deletion, and for none but 404 of the other, so the test shows that the bridge asks for no
  // answer to a refusal that the copy doesn't document for the operation with its status.
  const shell = shellTakingLines();
  shell.replies(SUPERADMIN_DELETE, { ...NOT_FOUND, checked: false });
  shell.replies(DELETE, { ...NOT_FOUND, status: 410, checked: false });
  const asked = answering(true);

  await expect(
    send({ operation: SUPERADMIN_DELETE, path: { workspace_id: WORKSPACE } }),
  ).rejects.toMatchObject({ kind: 'refusal', status: 404 });
  await expect(send(deletion)).rejects.toMatchObject({ kind: 'refusal', status: 410 });
  expect(asked.workspaces).toEqual([]);
});

test('shell_085_a_refusal_of_another_code_asks_no_answer', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, { kind: 'refusal', status: 403, code: 'request.origin_not_allowed' });
  const asked = answering(true);

  await expect(send(deletion)).rejects.toMatchObject({ code: 'request.origin_not_allowed' });
  expect(asked.workspaces).toEqual([]);
});

test('shell_085_where_the_composition_file_gave_no_answer_to_it_the_refusal_ends_the_request', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, NOT_FOUND);
  answerWith({ permissionDenied: () => Promise.resolve(true) });

  await expect(send(deletion)).rejects.toMatchObject({ kind: 'refusal', code: 'request.not_found' });
  expect(shell.requestsOf(DELETE)).toHaveLength(1);
});

test('shell_083_send_as_is_asks_no_answer_to_a_refusal_of_not_found', async () => {
  const shell = shellTakingLines();
  shell.replies(DELETE, NOT_FOUND);
  const asked = answering(true);

  await expect(sendAsIs(deletion)).rejects.toMatchObject({ kind: 'refusal', code: 'request.not_found' });
  expect(asked.workspaces).toEqual([]);
});

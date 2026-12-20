import { afterEach, expect, test } from 'vitest';
import {
  answering,
  DELETE,
  DENIED,
  deletion,
  expectAnsweredWhereSentAgainAfterTheProof,
  expectAnsweredWhereTheAnswerSaysItWent,
  expectNoAnswerAskedOfAnotherCode,
  expectTheRefusalWhereNoAnswerToItIsGiven,
  expectTheRefusalWhereTheAnswerSaysItDidntGo,
  expectTheRequestWaitsForItsAnswer,
  PROOF,
  SUPERADMIN_DELETE,
  TRANSFER,
  TRANSFERRED,
  transfer,
  WORKSPACE,
} from '../../tests/window/answers';
import { removeStandInShell, shellTakingLines } from '../../tests/window/shell';
import { send, sendAsIs } from './index';

afterEach(removeStandInShell);

test('shell_082_a_refusal_of_a_permission_asks_the_answer_with_the_workspace_and_the_permission_and_where_it_went_the_request_ends_as_answered', async () => {
  await expectAnsweredWhereTheAnswerSaysItWent(DENIED);
});

test('shell_082_where_the_answer_says_that_the_permission_didnt_go_the_refusal_ends_the_request', async () => {
  await expectTheRefusalWhereTheAnswerSaysItDidntGo(DENIED);
});

test('shell_082_the_request_waits_while_the_answer_is_asked', async () => {
  const { sent } = await expectTheRequestWaitsForItsAnswer(DENIED, (asked) => ({ permissionDenied: asked }));

  await expect(sent).rejects.toEqual({ kind: 'answered', code: 'request.permission_denied' });
});

test('shell_082_a_refusal_of_a_permission_of_the_request_sent_again_after_a_proof_is_answered_so_too', async () => {
  await expectAnsweredWhereSentAgainAfterTheProof(DENIED);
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
  await expectNoAnswerAskedOfAnotherCode();
});

test('shell_082_where_the_composition_file_gave_no_answer_to_it_the_refusal_ends_the_request', async () => {
  await expectTheRefusalWhereNoAnswerToItIsGiven(DENIED);
});

test('shell_083_send_as_is_asks_for_none_of_the_answers', async () => {
  const shell = shellTakingLines();
  shell.replies(TRANSFER, DENIED, PROOF, TRANSFERRED);
  const asked = answering(true);

  await expect(sendAsIs(transfer)).rejects.toMatchObject({
    kind: 'refusal',
    code: 'request.permission_denied',
  });
  await expect(sendAsIs(transfer)).rejects.toMatchObject({
    kind: 'refusal',
    code: 'request.reauthentication_required',
  });
  await expect(sendAsIs(transfer)).resolves.toEqual({ operation: TRANSFER, status: 204, body: null });
  expect(asked).toEqual({ permissions: [], workspaces: [], proofs: 0 });
  expect(shell.requestsOf(TRANSFER)).toEqual([transfer, transfer, transfer]);
});

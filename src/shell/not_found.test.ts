import { afterEach, expect, test } from 'vitest';
import {
  answeredOf,
  answering,
  DELETE,
  deletion,
  expectAnsweredWhereSentAgainAfterTheProof,
  expectAnsweredWhereTheAnswerSaysItWent,
  expectNoAnswerAskedOfAnotherCode,
  expectTheRefusalWhereNoAnswerToItIsGiven,
  expectTheRefusalWhereTheAnswerSaysItDidntGo,
  expectTheRequestWaitsForItsAnswer,
  GONE,
  refusedOf,
  SUPERADMIN_DELETE,
  TRANSFER,
  transfer,
  WORKSPACE,
} from '../../tests/window/answers';
import { removeStandInShell, shellTakingLines } from '../../tests/window/shell';
import { send, sendAsIs } from './index';

afterEach(removeStandInShell);

test('shell_085_a_refusal_of_not_found_asks_the_answer_with_the_workspace_and_where_it_went_the_request_ends_as_answered', async () => {
  await expectAnsweredWhereTheAnswerSaysItWent(GONE);
});

test('shell_085_where_the_answer_says_that_the_person_is_a_member_the_refusal_ends_the_request', async () => {
  await expectTheRefusalWhereTheAnswerSaysItDidntGo(GONE);
});

test('shell_085_the_request_waits_while_the_answer_is_asked', async () => {
  const { sent } = await expectTheRequestWaitsForItsAnswer(GONE, (asked) => ({ notFound: asked }));

  await expect(sent).rejects.toEqual(answeredOf(GONE));
});

test('shell_085_a_refusal_of_not_found_of_the_request_sent_again_after_a_proof_is_answered_so_too', async () => {
  await expectAnsweredWhereSentAgainAfterTheProof(GONE);
});

test('shell_085_a_refusal_of_not_found_that_the_copy_doesnt_document_for_the_operation_or_its_status_asks_no_answer', async () => {
  // TEST-04's exception: the copy documents neither refusal. The path of each request names the
  // workspace, and the copy documents `request.not_found` for no status of the superadmin's
  // deletion, and for none but 404 of the other, so the test shows that the bridge asks for no
  // answer to a refusal that the copy doesn't document for the operation with its status.
  const shell = shellTakingLines();
  shell.replies(SUPERADMIN_DELETE, { ...GONE, checked: false });
  shell.replies(DELETE, { ...GONE, status: 410, checked: false });
  const asked = answering(true);

  await expect(
    send({ operation: SUPERADMIN_DELETE, path: { workspace_id: WORKSPACE } }),
  ).rejects.toMatchObject({ kind: 'refusal', status: 404 });
  await expect(send(deletion)).rejects.toMatchObject({ kind: 'refusal', status: 410 });
  expect(asked.workspaces).toEqual([]);
});

test('shell_085_a_refusal_of_not_found_of_an_operation_whose_path_names_no_workspace_asks_no_answer', async () => {
  // TEST-04's exception: the copy documents `request.not_found` of no operation whose path names
  // no workspace, so the test gives it as a refusal of the read of the person's account that the
  // copy doesn't document, which the bridge answers as it answers each such refusal: it asks for no
  // answer. No refusal that the copy documents has the bridge's check of the path decide anything:
  // of an operation whose path names no workspace, the copy documents `request.permission_denied`
  // only where the operation names no `x-permission`, and the bridge asks for no answer to that
  // refusal whatever the path.
  const shell = shellTakingLines();
  shell.replies('GET /v1/users/me', { ...GONE, checked: false });
  const asked = answering(true);

  await expect(send({ operation: 'GET /v1/users/me' })).rejects.toEqual(refusedOf(GONE));
  expect(asked).toEqual({ workspaces: [], permissions: [], proofs: 0 });
});

test('shell_085_a_refusal_of_another_code_asks_no_answer', async () => {
  await expectNoAnswerAskedOfAnotherCode();
});

test('shell_085_where_the_composition_file_gave_no_answer_to_it_the_refusal_ends_the_request', async () => {
  await expectTheRefusalWhereNoAnswerToItIsGiven(GONE);
});

test('shell_083_send_as_is_asks_no_answer_to_a_refusal_of_not_found', async () => {
  const shell = shellTakingLines();
  shell.replies(TRANSFER, GONE);
  const asked = answering(true);

  await expect(sendAsIs(transfer)).rejects.toMatchObject({ kind: 'refusal', code: 'request.not_found' });
  expect(asked.workspaces).toEqual([]);
  expect(shell.requestsOf(TRANSFER)).toEqual([transfer]);
});

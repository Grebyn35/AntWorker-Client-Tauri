import { afterEach, expect, test, vi } from 'vitest';
import {
  answering,
  ENDED,
  expectTheRequestWaitsForItsAnswer,
  OTHERS,
  PROOF,
  SIGN_OUT,
  TRANSFER,
  TRANSFERRED,
  transfer,
} from '../../tests/window/answers';
import { removeStandInShell, shellTakingLines, TRACE_ID } from '../../tests/window/shell';
import { send } from './index';

afterEach(removeStandInShell);

test('shell_067_a_refusal_of_the_proof_asks_the_answer_and_where_it_passed_the_request_is_sent_again_once', async () => {
  const shell = shellTakingLines();
  shell.replies(TRANSFER, PROOF, TRANSFERRED);
  const asked = answering(true);

  const answer = await send(transfer);

  expect(answer).toEqual({ operation: TRANSFER, status: 204, body: null });
  expect(asked.proofs).toBe(1);
  expect(shell.requestsOf(TRANSFER)).toEqual([transfer, transfer]);
});

test('shell_067_the_request_waits_while_the_answer_is_asked', async () => {
  const { shell, sent } = await expectTheRequestWaitsForItsAnswer(
    PROOF,
    (asked) => ({ reauthentication: asked }),
    { request: { operation: OTHERS }, after: [ENDED] },
  );

  await expect(sent).resolves.toEqual({ operation: OTHERS, status: 204, body: null });
  expect(shell.requestsOf(OTHERS)).toHaveLength(2);
});

test('shell_067_the_request_sent_again_ends_as_it_ends_also_where_it_is_refused_for_the_proof_again', async () => {
  const shell = shellTakingLines();
  shell.replies(OTHERS, PROOF, PROOF);
  const asked = answering(true);

  await expect(send({ operation: OTHERS })).rejects.toEqual({
    kind: 'refusal',
    status: 403,
    code: 'request.reauthentication_required',
    trace_id: TRACE_ID,
  });
  expect(asked.proofs).toBe(1);
  expect(shell.requestsOf(OTHERS)).toHaveLength(2);
});

test('shell_067_a_proof_that_was_given_up_ends_the_request_as_answered', async () => {
  const shell = shellTakingLines();
  shell.replies(OTHERS, PROOF, ENDED);
  const asked = answering(true, false);

  await expect(send({ operation: OTHERS })).rejects.toEqual({
    kind: 'answered',
    code: 'request.reauthentication_required',
  });
  expect(asked.proofs).toBe(1);
  expect(shell.requestsOf(OTHERS)).toHaveLength(1);
});

test('shell_067_a_refusal_of_the_proof_that_the_copy_doesnt_document_for_the_operation_or_its_status_asks_no_answer', async () => {
  // TEST-04's exception: the copy documents neither refusal, which the test gives to show that the
  // bridge asks for no proof of a refusal that the copy doesn't document.
  const shell = shellTakingLines();
  const undocumented = { ...PROOF, checked: false } as const;
  shell.replies(SIGN_OUT, undocumented, ENDED);
  shell.replies(OTHERS, { ...undocumented, status: 400 }, ENDED);
  const asked = answering(true);

  await expect(send({ operation: SIGN_OUT })).rejects.toMatchObject({ kind: 'refusal', status: 403 });
  await expect(send({ operation: OTHERS })).rejects.toMatchObject({ kind: 'refusal', status: 400 });
  expect(asked.proofs).toBe(0);
  expect(shell.requestsOf(SIGN_OUT)).toHaveLength(1);
  expect(shell.requestsOf(OTHERS)).toHaveLength(1);
});

test('shell_067_a_refusal_of_another_code_asks_no_answer', async () => {
  const shell = shellTakingLines();
  shell.replies(OTHERS, { kind: 'refusal', status: 403, code: 'request.origin_not_allowed' }, ENDED);
  const asked = answering(true);

  await expect(send({ operation: OTHERS })).rejects.toMatchObject({ code: 'request.origin_not_allowed' });
  expect(asked.proofs).toBe(0);
  expect(shell.requestsOf(OTHERS)).toHaveLength(1);
});

test('shell_067_before_the_composition_file_gives_an_answer_the_refusal_ends_the_request', async () => {
  const shell = shellTakingLines();
  shell.replies(OTHERS, PROOF, ENDED);
  // A bridge that no test of this file gave an answer.
  vi.resetModules();
  const bridge = await import('./index');

  await expect(bridge.send({ operation: OTHERS })).rejects.toMatchObject({
    kind: 'refusal',
    code: 'request.reauthentication_required',
  });
  expect(shell.requestsOf(OTHERS)).toHaveLength(1);
});

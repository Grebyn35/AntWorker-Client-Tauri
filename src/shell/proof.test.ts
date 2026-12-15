import { afterEach, expect, test, vi } from 'vitest';
import { removeStandInShell, shellTakingLines, TRACE_ID } from '../../tests/window/shell';
import { answerWith, send } from './index';

afterEach(removeStandInShell);

/** An operation for which the copy of the contract documents `request.reauthentication_required` with the status 403. */
const OTHERS = 'DELETE /v1/users/me/sessions/others';

/** An operation for which the copy documents no refusal of `request.reauthentication_required`. */
const CURRENT = 'DELETE /v1/users/me/sessions/current';

/** The refusal that asks for a proof of who the person is, of the status that the copy documents it with. */
const PROOF = { kind: 'refusal', status: 403, code: 'request.reauthentication_required' } as const;

/** The answer of 204 that ends the other sessions. */
const ENDED = { kind: 'success', status: 204, body: null } as const;

/** What `answer` asks for each proof, by how many proofs were asked for, and what each gave. */
function answering(proved: boolean) {
  const asked = { count: 0 };
  answerWith({
    reauthentication: () => {
      asked.count += 1;
      return Promise.resolve(proved);
    },
  });
  return asked;
}

test('shell_067_a_refusal_of_the_proof_asks_the_answer_and_where_it_passed_the_request_is_sent_again_once', async () => {
  const shell = shellTakingLines();
  shell.replies(OTHERS, PROOF, ENDED);
  const asked = answering(true);

  const answer = await send({ operation: OTHERS });

  expect(answer).toEqual({ operation: OTHERS, status: 204, body: null });
  expect(asked.count).toBe(1);
  expect(shell.requestsOf(OTHERS)).toEqual([{ operation: OTHERS }, { operation: OTHERS }]);
});

test('shell_067_the_request_waits_while_the_answer_is_asked', async () => {
  const shell = shellTakingLines();
  shell.replies(OTHERS, PROOF, ENDED);
  let pass: (proved: boolean) => void = () => undefined;
  answerWith({ reauthentication: () => new Promise((settle) => (pass = settle)) });
  let ended = false;

  const sent = send({ operation: OTHERS }).then(() => {
    ended = true;
  });
  await vi.waitFor(() => expect(shell.requestsOf(OTHERS)).toHaveLength(1));
  await new Promise((turned) => setTimeout(turned));

  expect(ended).toBe(false);
  expect(shell.requestsOf(OTHERS)).toHaveLength(1);
  pass(true);
  await sent;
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
  expect(asked.count).toBe(1);
  expect(shell.requestsOf(OTHERS)).toHaveLength(2);
});

test('shell_067_a_proof_that_was_given_up_ends_the_request_as_answered', async () => {
  const shell = shellTakingLines();
  shell.replies(OTHERS, PROOF, ENDED);
  const asked = answering(false);

  await expect(send({ operation: OTHERS })).rejects.toEqual({
    kind: 'answered',
    code: 'request.reauthentication_required',
  });
  expect(asked.count).toBe(1);
  expect(shell.requestsOf(OTHERS)).toHaveLength(1);
});

test('shell_067_a_refusal_of_the_proof_that_the_copy_doesnt_document_for_the_operation_or_its_status_asks_no_answer', async () => {
  // TEST-04's exception: the copy documents neither refusal, which the test gives to show that the
  // bridge asks for no proof of a refusal that the copy doesn't document.
  const shell = shellTakingLines();
  const undocumented = { ...PROOF, checked: false } as const;
  shell.replies(CURRENT, undocumented, ENDED);
  shell.replies(OTHERS, { ...undocumented, status: 400 }, ENDED);
  const asked = answering(true);

  await expect(send({ operation: CURRENT })).rejects.toMatchObject({ kind: 'refusal', status: 403 });
  await expect(send({ operation: OTHERS })).rejects.toMatchObject({ kind: 'refusal', status: 400 });
  expect(asked.count).toBe(0);
  expect(shell.requestsOf(CURRENT)).toHaveLength(1);
  expect(shell.requestsOf(OTHERS)).toHaveLength(1);
});

test('shell_067_a_refusal_of_another_code_asks_no_answer', async () => {
  const shell = shellTakingLines();
  shell.replies(OTHERS, { kind: 'refusal', status: 403, code: 'request.origin_not_allowed' }, ENDED);
  const asked = answering(true);

  await expect(send({ operation: OTHERS })).rejects.toMatchObject({ code: 'request.origin_not_allowed' });
  expect(asked.count).toBe(0);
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

// What the window tests of the general refusals that the bridge asks the window's areas to answer
// share (TEST-07): the operations and the workspace that their requests name, the deletion of the
// workspace and its answer of 204, and how a test reads that a request waits for its answer.

import { expect, vi } from 'vitest';
import { answerWith, send } from '../../src/shell';
import { ACME } from './frame_reads';
import { type Reply, shellTakingLines } from './shell';

/**
 * An operation of a workspace, whose `x-permission` is `workspace.delete`, for which the copy
 * documents `request.permission_denied` and `request.reauthentication_required` with 403, and
 * `request.not_found` with 404.
 */
export const DELETE = 'DELETE /v1/workspaces/{workspace_id}';

/**
 * An operation of a superadmin whose path names a workspace, which names no `x-permission`, and for
 * which the copy documents `request.permission_denied` with 403, and no `request.not_found`.
 */
export const SUPERADMIN_DELETE = 'DELETE /v1/superadmin/workspaces/{workspace_id}';

/** The workspace that the requests name, Acme. */
export const WORKSPACE = ACME.id;

/** The request of {@link DELETE} of {@link WORKSPACE}. */
export const deletion = { operation: DELETE, path: { workspace_id: WORKSPACE } } as const;

/** The answer of 204 to {@link DELETE}. */
export const DELETED = { kind: 'success', status: 204, body: null } as const;

/** The answers that the window's composition file gives the bridge. */
type Answers = Parameters<typeof answerWith>[0];

/**
 * Fails unless {@link deletion}, which the stand-in refuses with `refusal`, waits while the bridge
 * asks the answer that `answers` gives with `asked` as the answer to that refusal, and ends once
 * `asked` says that the person lost what the request needs.
 */
export async function expectTheRequestWaitsForItsAnswer(
  refusal: Reply,
  answers: (asked: () => Promise<boolean>) => Answers,
): Promise<void> {
  const shell = shellTakingLines();
  shell.replies(DELETE, refusal);
  let answer: (went: boolean) => void = () => undefined;
  answerWith(answers(() => new Promise((given) => (answer = given))));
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
}

/**
 * A failure of each kind that ARCH-05 names, as the stand-in gives them for a request: a refusal
 * of 500, no answer, an answer that the copy doesn't document, and a general refusal that an area
 * answered, by `answered`, the code of a refusal that the copy documents for the test's operation.
 */
export function failuresOfEachKind(answered: string): readonly Reply[] {
  return [
    { kind: 'refusal', status: 500, code: 'request.internal_error' },
    { kind: 'no_answer' },
    { kind: 'undocumented' },
    { kind: 'answered', code: answered },
  ];
}

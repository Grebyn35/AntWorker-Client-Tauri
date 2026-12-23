// What the window tests of the general refusals that the bridge asks the window's areas to answer
// share (TEST-07): the operations and the workspace that their requests name, the deletion of the
// workspace, its transfer, whose request has a path and a body, and the request of `OTHERS`, each
// with its answer of 204, the refusals of a permission, of a workspace of which the person is no
// member and of a request that needs a fresh proof, `DENIED`, `GONE` and `PROOF`, what the code
// that sent a request gets back where such a refusal comes back to it or the request ends as
// answered, the answers that a test gives the bridge, which keep what each was asked, how a test
// reads that a request waits for its answer, the tests that the bridge's answers to `DENIED` and to
// `GONE` share, which take the refusal, and the test of a refusal of another code, which they share
// with the answer to `PROOF`; and the refusal of 500, `INTERNAL_ERROR`, the one of too many
// requests, `TOO_MANY`, and a failure of each kind that ARCH-05 names, `failuresOfEachKind`, which
// other tests share too. Of the window's code, this
// file imports `shell`'s alone.

import { expect, vi } from 'vitest';
import { answerWith, send } from '../../src/shell';
import { deferred } from './page';
import { type Reply, type StandInShell, shellTakingLines, TRACE_ID } from './shell';
import { ACME } from './workspaces';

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

/**
 * The operation of an area's control that names no workspace, for which the copy documents
 * `request.reauthentication_required` with 403.
 */
export const OTHERS = 'DELETE /v1/users/me/sessions/others';

/** The answer of 204 to {@link OTHERS}. */
export const ENDED = { kind: 'success', status: 204, body: null } as const;

/**
 * The operation of the sign-out, for which the copy documents 403 with
 * `request.origin_not_allowed` alone, and no `request.reauthentication_required`.
 */
export const SIGN_OUT = 'DELETE /v1/users/me/sessions/current';

/** The workspace that the requests name, Acme. */
export const WORKSPACE = ACME.id;

/** The request of {@link DELETE} of {@link WORKSPACE}. */
export const deletion = { operation: DELETE, path: { workspace_id: WORKSPACE } } as const;

/** The answer of 204 to {@link DELETE}. */
export const DELETED = { kind: 'success', status: 204, body: null } as const;

/**
 * An operation of a workspace whose request has a path and a body, whose `x-permission` is
 * `workspace.transfer`, for which the copy documents `request.permission_denied` and
 * `request.reauthentication_required` with 403, and `request.not_found` with 404.
 */
export const TRANSFER = 'POST /v1/workspaces/{workspace_id}/transfer';

/** The request of {@link TRANSFER} of {@link WORKSPACE}, to the member whose ID its body names. */
export const transfer = {
  operation: TRANSFER,
  path: { workspace_id: WORKSPACE },
  body: { user_id: '5e4d3c2b-1a09-4f8e-9d7c-6b5a49382716' },
} as const;

/** The answer of 204 to {@link TRANSFER}. */
export const TRANSFERRED = { kind: 'success', status: 204, body: null } as const;

/** The refusal of a permission, `request.permission_denied` of 403, as the stand-in gives it. */
export const DENIED = { kind: 'refusal', status: 403, code: 'request.permission_denied' } as const;

/**
 * The refusal of a workspace of which the person is no member, `request.not_found` of 404, as the
 * stand-in gives it.
 */
export const GONE = { kind: 'refusal', status: 404, code: 'request.not_found' } as const;

/**
 * The refusal of a request that needs a fresh proof of who the person is,
 * `request.reauthentication_required` of 403, as the stand-in gives it.
 */
export const PROOF = { kind: 'refusal', status: 403, code: 'request.reauthentication_required' } as const;

/**
 * A refusal that has the bridge ask the window's areas an answer, as the stand-in gives it: of a
 * permission, {@link DENIED}, which the answer `permissionDenied` answers (SHELL-082), or of a
 * workspace of which the person is no member, {@link GONE}, which the answer `notFound` answers
 * (SHELL-085).
 */
export type AskingRefusal = typeof DENIED | typeof GONE;

/** A refusal of {@link DENIED}, {@link GONE} or {@link PROOF}, each of which the bridge asks an answer of. */
type AnsweredRefusal = AskingRefusal | typeof PROOF;

/** What the code that sent a request gets back where `refusal` comes back to it. */
export function refusedOf(refusal: AnsweredRefusal) {
  return { ...refusal, trace_id: TRACE_ID };
}

/** What the code that sent a request gets back where an answer to `refusal` answered it: the request ended as answered. */
export function answeredOf(refusal: AnsweredRefusal) {
  return { kind: 'answered', code: refusal.code };
}

/** The answers that the window's composition file gives the bridge. */
type Answers = Parameters<typeof answerWith>[0];

/** What the answers that {@link answering} gives the bridge were asked, in turn. */
interface Asked {
  /** The workspace and the permission of each refusal of a permission that the answer was asked of. */
  readonly permissions: [string, string][];
  /** The workspace of each refusal of `request.not_found` that the answer was asked of. */
  readonly workspaces: string[];
  /** How many times the answer to a refusal of the proof was asked. */
  proofs: number;
}

/**
 * Gives the bridge an answer to a refusal of a permission and an answer to a refusal of
 * `request.not_found`, each of which says `went`, and an answer to a refusal of the proof that says
 * `proved`, that the proof passed where nothing is given, and gives what each was asked, in turn.
 */
export function answering(went: boolean, proved = true): Asked {
  const asked: Asked = { permissions: [], workspaces: [], proofs: 0 };
  answerWith({
    reauthentication: () => {
      asked.proofs += 1;
      return Promise.resolve(proved);
    },
    permissionDenied: (workspace, permission) => {
      asked.permissions.push([workspace, permission]);
      return Promise.resolve(went);
    },
    notFound: (workspace) => {
      asked.workspaces.push(workspace);
      return Promise.resolve(went);
    },
  });
  return asked;
}

/** What {@link expectTheRequestWaitsForItsAnswer} sends, and what the stand-in answers it after its refusal. */
interface Waiting {
  /** The request that the bridge's `send` sends, {@link deletion} where none is given. */
  readonly request?: Parameters<typeof send>[0];
  /** What the stand-in answers each request of its operation after the refusal, in turn, none where none is given. */
  readonly after?: readonly Reply[];
}

/** The request of {@link expectTheRequestWaitsForItsAnswer}, once it ended, and the stand-in that it was sent to. */
interface Waited {
  /** The stand-in, which keeps each request that it took. */
  readonly shell: StandInShell;
  /** What the bridge's `send` gave for the request, settled. */
  readonly sent: Promise<unknown>;
}

/**
 * Fails unless `request`, {@link deletion} where none is given, which the stand-in refuses with
 * `refusal` and answers after it with each of `after`, in turn, waits, and isn't sent again, while
 * the bridge asks the answer that `answers` gives with `asked` as the answer to that refusal, and
 * ends, with an answer or a failure, once `asked` gives `true`. Gives what the bridge's `send` gave
 * for it, settled, and the stand-in.
 */
export async function expectTheRequestWaitsForItsAnswer(
  refusal: Reply,
  answers: (asked: () => Promise<boolean>) => Answers,
  { request = deletion, after = [] }: Waiting = {},
): Promise<Waited> {
  const shell = shellTakingLines();
  shell.replies(request.operation, refusal, ...after);
  const answer = deferred<boolean>();
  answerWith(answers(() => answer.promise));
  let ended = false;
  const end = () => {
    ended = true;
  };

  const sent = send(request);
  const settled = sent.then(end, end);
  await vi.waitFor(() => expect(shell.requestsOf(request.operation)).toHaveLength(1));
  await new Promise((turned) => setTimeout(turned));

  expect(ended).toBe(false);
  expect(shell.requestsOf(request.operation)).toHaveLength(1);
  answer.resolve(true);
  await settled;
  expect(ended).toBe(true);
  return { shell, sent };
}

/**
 * What {@link answering} gives once the bridge has asked the answer to `refusal` of
 * {@link deletion} once, and the answer to a refusal of the proof `proofs` times, none where none is
 * given: the deletion's workspace and its permission, `workspace.delete`, where `refusal` is
 * {@link DENIED}, and its workspace where it is {@link GONE}.
 */
function askedOnce(refusal: AskingRefusal, proofs = 0): Asked {
  const denied = refusal.code === DENIED.code;
  return {
    permissions: denied ? [[WORKSPACE, 'workspace.delete']] : [],
    workspaces: denied ? [] : [WORKSPACE],
    proofs,
  };
}

/**
 * Fails unless {@link deletion}, which the stand-in refuses with `refusal`, ends as answered, with
 * the refusal's code, where the answer to it says that what the request needs went, once the
 * bridge has asked the answer as {@link askedOnce} says, with the deletion sent once (SHELL-082,
 * SHELL-085).
 */
export async function expectAnsweredWhereTheAnswerSaysItWent(refusal: AskingRefusal): Promise<void> {
  const shell = shellTakingLines();
  shell.replies(DELETE, refusal, DELETED);
  const asked = answering(true);

  await expect(send(deletion)).rejects.toEqual(answeredOf(refusal));
  expect(asked).toEqual(askedOnce(refusal));
  expect(shell.requestsOf(DELETE)).toHaveLength(1);
}

/**
 * Fails unless {@link deletion}, which the stand-in refuses with `refusal`, ends with that refusal,
 * where the answer to it says that what the request needs didn't go, once the bridge has asked the
 * answer as {@link askedOnce} says, with the deletion sent once (SHELL-082, SHELL-085).
 */
export async function expectTheRefusalWhereTheAnswerSaysItDidntGo(refusal: AskingRefusal): Promise<void> {
  const shell = shellTakingLines();
  shell.replies(DELETE, refusal, DELETED);
  const asked = answering(false);

  await expect(send(deletion)).rejects.toEqual(refusedOf(refusal));
  expect(asked).toEqual(askedOnce(refusal));
  expect(shell.requestsOf(DELETE)).toHaveLength(1);
}

/**
 * Fails unless {@link deletion}, which the stand-in refuses with {@link PROOF}, and with `refusal`
 * once the bridge has sent it again after the proof passed, ends as answered, with the refusal's
 * code, where the answer to it says that what the request needs went, once the bridge has asked
 * the answers as {@link askedOnce} says, of one proof, with the deletion sent twice (SHELL-082,
 * SHELL-085).
 */
export async function expectAnsweredWhereSentAgainAfterTheProof(refusal: AskingRefusal): Promise<void> {
  const shell = shellTakingLines();
  shell.replies(DELETE, PROOF, refusal);
  const asked = answering(true);

  await expect(send(deletion)).rejects.toEqual(answeredOf(refusal));
  expect(asked).toEqual(askedOnce(refusal, 1));
  expect(shell.requestsOf(DELETE)).toHaveLength(2);
}

/**
 * Fails unless {@link deletion}, which the stand-in refuses with `request.origin_not_allowed` of
 * 403, and would answer with {@link DELETED} after it, ends with that refusal, with none of the
 * answers that {@link answering} gives asked, and the deletion sent once (SHELL-067, SHELL-082,
 * SHELL-085).
 */
export async function expectNoAnswerAskedOfAnotherCode(): Promise<void> {
  const shell = shellTakingLines();
  shell.replies(DELETE, { kind: 'refusal', status: 403, code: 'request.origin_not_allowed' }, DELETED);
  const asked = answering(true);

  await expect(send(deletion)).rejects.toMatchObject({ code: 'request.origin_not_allowed' });
  expect(asked).toEqual({ permissions: [], workspaces: [], proofs: 0 });
  expect(shell.requestsOf(DELETE)).toHaveLength(1);
}

/**
 * Fails unless {@link deletion}, which the stand-in refuses with `refusal`, ends with that refusal,
 * with the deletion sent once, where the window's composition file gave the bridge each answer but
 * the one to `refusal`, each of which says that what it is asked of went, or that the proof passed
 * (SHELL-082, SHELL-085).
 */
export async function expectTheRefusalWhereNoAnswerToItIsGiven(refusal: AskingRefusal): Promise<void> {
  const shell = shellTakingLines();
  shell.replies(DELETE, refusal);
  const yes = () => Promise.resolve(true);
  answerWith(
    refusal.code === DENIED.code
      ? { reauthentication: yes, notFound: yes }
      : { reauthentication: yes, permissionDenied: yes },
  );

  await expect(send(deletion)).rejects.toMatchObject({ kind: 'refusal', code: refusal.code });
  expect(shell.requestsOf(DELETE)).toHaveLength(1);
}

/**
 * The refusal of 500, `request.internal_error`, as the stand-in gives it: a refusal that the copy
 * of the contract documents for each operation.
 */
export const INTERNAL_ERROR: Extract<Reply, { kind: 'refusal' }> = {
  kind: 'refusal',
  status: 500,
  code: 'request.internal_error',
};

/**
 * The refusal of too many requests, `request.rate_limited` of 429, as the stand-in gives it, with a
 * `Retry-After`, which says when the person can try again: 720 seconds, 12 minutes, from it.
 */
export const TOO_MANY: Extract<Reply, { kind: 'refusal' }> = {
  kind: 'refusal',
  status: 429,
  code: 'request.rate_limited',
  retry_after: 720,
};

/**
 * A failure of each kind that ARCH-05 names, as the stand-in gives them for a request: a refusal
 * of 500, {@link INTERNAL_ERROR}, no answer, an answer that the copy doesn't document, and a
 * general refusal that an area answered, by `answered`, the code of a refusal that the copy
 * documents for the test's operation.
 */
export function failuresOfEachKind(
  answered: string,
): readonly Exclude<Reply, { kind: 'waits' | 'success' }>[] {
  return [
    INTERNAL_ERROR,
    { kind: 'no_answer' },
    { kind: 'undocumented' },
    { kind: 'answered', code: answered },
  ];
}

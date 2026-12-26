// What the window's areas answer of the general refusals that the shell gives back to the bridge
// (UI-06): the answers that the window's composition file gives, and how a request that is refused so
// goes on or ends (ADR-0041, ADR-0054, ADR-0056).

import {
  type DownloadRequest,
  type Operation,
  type OperationRequest,
  operations,
  type Permission,
  type UploadRequest,
} from '../contract';
import type { SendFailure } from './bridge';

/** A request of the window's, of any kind. */
type AnyRequest = OperationRequest | UploadRequest | DownloadRequest;

/** The code of the refusal that asks for a proof of who the person is, which `sign_in` answers (UI-06). */
const PROOF = 'request.reauthentication_required';

/** The code of the refusal of a permission in a workspace, which `workspaces` answers (UI-06). */
const DENIED = 'request.permission_denied';

/** The code of the refusal of a workspace of which the person is no member, which `workspaces` answers (UI-06). */
const NOT_FOUND = 'request.not_found';

/**
 * What the window's areas answer of the general refusals that UI-06 gives them, which the window's
 * composition file gives the bridge, each where an area answers that refusal (ADR-0041,
 * ADR-0054, ADR-0056).
 */
interface Answers {
  /**
   * Asks the person to prove who they are, where a request was refused with
   * `request.reauthentication_required`: resolves `true` once the proof passed, and `false` where
   * it was given up (SHELL-067).
   */
  readonly reauthentication?: () => Promise<boolean>;
  /**
   * Asks whether `permission` went from the workspace whose ID is `workspace`, where a request of
   * an operation that names it as its `x-permission` was refused with `request.permission_denied`:
   * resolves `true` where it went, and `false` where it didn't (SHELL-082).
   */
  readonly permissionDenied?: (workspace: string, permission: Permission) => Promise<boolean>;
  /**
   * Asks whether the person is no member of the workspace whose ID is `workspace`, where a
   * request of an operation whose path names it was refused with `request.not_found`: resolves
   * `true` where they aren't, and `false` where they are, or where the area can't tell (SHELL-085).
   */
  readonly notFound?: (workspace: string) => Promise<boolean>;
}

/** The answers that the window's composition file gave the bridge, or none before it gives them. */
let answers: Answers = {};

/** Gives the bridge the answers of the window's areas, which the bridge asks for (SHELL-067, SHELL-082, SHELL-085). */
export function answerWith(given: Answers): void {
  answers = given;
}

/**
 * What a request, `request`, that was rejected with `failure` ends with: `answered`, with the refusal's
 * code, where the failure is a refusal of `request.permission_denied` or of `request.not_found` that the
 * bridge asks an answer for, and the answer that {@link answerWith} gave says that the person lost what
 * the request needs, and otherwise the failure as it is (SHELL-082, SHELL-085).
 */
export async function endOf(request: AnyRequest, failure: unknown): Promise<unknown> {
  const code = await answered(request, operations[request.operation], failure);
  return code === null ? failure : ({ kind: 'answered', code } satisfies SendFailure);
}

/** The code of `failure`, of a request of `operation`, where an answer ends the request, as {@link endOf} says, and `null` where none does. */
async function answered(request: AnyRequest, operation: Operation, failure: unknown): Promise<string | null> {
  const { permissionDenied, notFound } = answers;
  const workspace = workspaceOf(request);
  if (workspace === null) {
    return null;
  }
  if (
    permissionDenied !== undefined &&
    operation.permission !== null &&
    documented(operation, failure, DENIED)
  ) {
    return (await permissionDenied(workspace, operation.permission)) ? DENIED : null;
  }
  if (notFound !== undefined && documented(operation, failure, NOT_FOUND)) {
    return (await notFound(workspace)) ? NOT_FOUND : null;
  }
  return null;
}

/**
 * What `sends` gives, which sends `request`: where that is refused with
 * `request.reauthentication_required`, which the copy documents for its operation, and
 * {@link answerWith} has given an answer to it, it is sent again, once, where the proof passed, and ends
 * as `answered` where it was given up (SHELL-067).
 */
export async function proven<T>(request: AnyRequest, sends: () => Promise<T>): Promise<T> {
  try {
    return await sends();
  } catch (failure) {
    const { reauthentication } = answers;
    if (reauthentication === undefined || !documented(operations[request.operation], failure, PROOF)) {
      throw failure;
    }
    if (!(await reauthentication())) {
      throw { kind: 'answered', code: PROOF } satisfies SendFailure;
    }
    return sends();
  }
}

/** The ID of the workspace that `request` names in its path, or `null` where it names none. */
function workspaceOf(request: AnyRequest): string | null {
  return 'path' in request && 'workspace_id' in request.path ? request.path.workspace_id : null;
}

/**
 * Whether `failure`, which a request of `operation` was rejected with, is a refusal of `code` whose
 * status the copy documents for that code of the operation.
 */
export function documented(operation: Operation, failure: unknown, code: string): boolean {
  if (typeof failure !== 'object' || failure === null) {
    return false;
  }
  const refused = failure as { kind?: unknown; status?: unknown; code?: unknown };
  return (
    refused.kind === 'refusal' &&
    refused.code === code &&
    operation.refusals.some(([status, of]) => status === refused.status && of === code)
  );
}

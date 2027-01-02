// What the area holds of the workspace that is open (ARCH-13), and what an answer that waits for a read of
// it is told of how the read ended.

import type { Workspace, WorkspaceItem } from '../contract';
import type { SendFailure } from '../shell';
import { sameWorkspace } from './kept';

/** The open workspace, as an item of the person's workspaces and an answer of a workspace by its ID both give one. */
export type OpenWorkspace = Omit<WorkspaceItem, 'joined_at'>;

/**
 * The `ETag` of the last version of each name that an answer of the open workspace by its ID gave since it
 * opened, which a change of it names (ARCH-13, ADR-0075). It holds none until such an answer came: an item of
 * the person's workspaces has no `ETag`.
 */
type Versions = ReadonlyMap<string, string | undefined>;

/** The versions of a workspace that opened, of which no answer by its ID came yet. */
const NO_VERSIONS: Versions = new Map();

/** What the area holds once the workspace that opens is read. */
interface Opened {
  readonly state: 'read';
  /** The open workspace, or `null` where the person is in none. */
  readonly open: OpenWorkspace | null;
  readonly versions: Versions;
  /** The name of the workspace that went where none opened since, which No workspace says (WORKSPACES-016). */
  readonly went: string | null;
}

/**
 * What the area holds: the read of the workspace that opens under way, for which the window waits, that
 * read's failure, or what it answered, as changed since.
 */
export type OpenState = { readonly state: 'reading' } | { readonly state: 'failed' } | Opened;

/**
 * What the area holds as the workspace `open` opens, or as the person comes to be in none, where it is `null`:
 * the workspace with its ID in the form in which two texts of one ID are the same, by which what reads the open
 * workspace names what is under way of it.
 */
export function opens(open: OpenWorkspace | null, went: string | null = null): Opened {
  const held = open === null ? null : { ...open, id: open.id.toLowerCase() };
  return { state: 'read', open: held, versions: NO_VERSIONS, went };
}

/** What the area holds while a workspace is open. */
export type OpenedOne = Opened & { readonly open: OpenWorkspace };

/**
 * What the area holds in the place of `held` once an answer of its open workspace by its ID gave `answered`,
 * of the version `etag`: the workspace keeps its ID as it was, whatever the case of its letters in the answer.
 */
export function withAnswer(held: OpenedOne, answered: Workspace, etag: string | undefined): OpenedOne {
  const { name, role, permissions, picture_url } = answered;
  const picture = picture_url === undefined ? {} : { picture_url };
  return {
    ...held,
    open: { id: held.open.id, name, role, permissions, ...picture },
    versions: new Map(held.versions).set(name, etag),
  };
}

/** What the area holds in the place of `held` once the open workspace's picture was removed, of a version that no answer gave. */
export function withoutPicture({ open: { picture_url: _, ...open }, ...held }: OpenedOne): OpenedOne {
  return { ...held, open };
}

/**
 * How the read that an answer waits for ended: a read of the open workspace again, with the
 * workspace that it read, with a refusal of `request.not_found` (WORKSPACES-018), or with another
 * failure, or, where the workspace that the ask named went, the read of the person's workspaces
 * after it, as `gone`. Where neither read of the workspace that the ask named begins, or the area
 * isn't drawn as the read ends (WORKSPACES-023), the answer learns it as a failure of no request.
 */
export type Ended =
  | { readonly kind: 'read'; readonly workspace: Workspace; readonly etag: string | undefined }
  | { readonly kind: 'gone' }
  | { readonly kind: 'failed'; readonly failure: SendFailure | null };

/** What an answer is told where no read of its workspace began, or ended while the area was drawn. */
export const UNREAD: Ended = { kind: 'failed', failure: null };

/** An answer to a refusal, or to a page, that waits for a read of the open workspace again. */
type Answer = (ended: Ended) => void;

/** An answer that waits for a read again, with the workspace that its ask named. */
export interface Waiting {
  readonly workspace: string;
  readonly answer: Answer;
}

/**
 * How a read of a workspace by its ID that ended with `failure` ended: as of a workspace that the person is
 * in no more, where the failure is a refusal of `request.not_found`, of the status 404 that the copy
 * documents for the read (WORKSPACES-015), and otherwise as one that failed.
 */
export function endedWith(failure: SendFailure): Ended {
  const isGone = failure.kind === 'refusal' && failure.status === 404 && failure.code === 'request.not_found';
  return isGone ? { kind: 'gone' } : { kind: 'failed', failure };
}

/** Gives each of `waiting` how the read that they waited for ended. */
export function give(waiting: readonly Waiting[], ended: Ended): void {
  for (const { answer } of waiting) {
    answer(ended);
  }
}

/**
 * Splits `waiting` into the answers whose ask named the workspace `id`, which the read of it
 * answers, and the others, which learn at once that no read of theirs began.
 */
export function ofWorkspace(waiting: readonly Waiting[], id: string): Waiting[] {
  give(
    waiting.filter(({ workspace }) => !sameWorkspace(workspace, id)),
    UNREAD,
  );
  return waiting.filter(({ workspace }) => sameWorkspace(workspace, id));
}

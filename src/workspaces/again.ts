// What changes the open workspace once it is open: the frames that say that it changed, and the
// refusals of a permission in it, after which the area reads it again,
// `GET /v1/workspaces/{workspace_id}`, one read at a time, and holds what the read answers in its
// place (WORKSPACES-012 to WORKSPACES-014, ARCH-13, ADR-0054).

import type { Frame, Permission, Workspace, WorkspaceItem } from '../contract';
import { sendAsIs } from '../shell';
import { sameWorkspace } from './kept';

/** What an answer to a refusal of a permission is given of the read again that it waits for: its answer, or `null` where it failed. */
type Answer = (read: Workspace | null) => void;

/**
 * What the area holds as a frame comes: the open workspace, `null` where none is open, as where the
 * person is in none or the read of the workspace that opens failed, or `opening` while that read is
 * under way.
 */
export type Holds = WorkspaceItem | null | 'opening';

/**
 * `open`, with the fields that `read`, the answer of a read of it, holds too: its name, the role,
 * the permissions and the picture, which it has only where `read` has one. The `joined_at` that the
 * answer doesn't hold stays `open`'s.
 */
function withRead(open: WorkspaceItem, read: Workspace): WorkspaceItem {
  return {
    id: open.id,
    joined_at: open.joined_at,
    name: read.name,
    role: read.role,
    permissions: read.permissions,
    ...(read.picture_url === undefined ? {} : { picture_url: read.picture_url }),
  };
}

/**
 * The reads of the open workspace again: `holds` gives what the area holds as a frame comes, or
 * `null` where the area isn't drawn, and `hold` holds a workspace that a read again answered
 * in the open one's place.
 */
export class ReadsAgain {
  /** Whether a read of the open workspace again is under way. */
  private reading = false;
  /** Whether a frame asked for a read again while one was under way. */
  private more = false;
  /**
   * The IDs, in small letters, that frames named while the read of the workspace that opens was
   * under way, and whether a frame said that the replay was cut short then.
   */
  private named = new Set<string>();
  private cut = false;
  /** The answers to refusals of a permission that wait for the next read again that begins. */
  private waiting: Answer[] = [];
  /** The answers to refusals of a permission that the read again under way gives what it read. */
  private answering: Answer[] = [];

  constructor(
    private readonly holds: () => Holds,
    private readonly hold: (workspace: WorkspaceItem) => void,
  ) {}

  /** Forgets the frames that came while an earlier read of the workspace that opens was under way. */
  opening(): void {
    this.named.clear();
    this.cut = false;
  }

  /**
   * Reads the workspace that opened, `open`, again where a frame that came while the read that
   * opened it was under way named it, or said that the replay was cut short (WORKSPACES-013).
   */
  opened(open: WorkspaceItem | null): void {
    const named = open !== null && (this.cut || this.named.has(open.id.toLowerCase()));
    this.opening();
    if (named) {
      this.readAgain();
    }
  }

  /**
   * Takes a frame that the area asked for: `workspace.updated` and `workspace.transferred`, which
   * have it read the open workspace again where they name it, and `stream.opened`, which has it
   * read it again where it says that the replay was cut short (WORKSPACES-012).
   */
  readonly frame = (frame: Frame): void => {
    const holds = this.holds();
    if (frame.event === 'stream.opened' && frame.data.truncated) {
      if (holds === 'opening') {
        this.cut = true;
      } else if (holds !== null) {
        this.readAgain();
      }
    } else if (frame.event === 'workspace.updated' || frame.event === 'workspace.transferred') {
      const { workspace_id: named } = frame.data;
      if (holds === 'opening') {
        this.named.add(named.toLowerCase());
      } else if (holds !== null && sameWorkspace(holds.id, named)) {
        this.readAgain();
      }
    }
  };

  /**
   * Answers whether `permission` went from the workspace `workspace`, where the bridge asks after a
   * refusal of `request.permission_denied` (SHELL-082): where that workspace is the open one, once
   * the first read of it again that begins after the ask has ended, `true` where that read answered
   * the workspace with permissions that don't hold `permission`, and otherwise at once, `false`
   * (WORKSPACES-014).
   */
  readonly permissionDenied = (workspace: string, permission: Permission): Promise<boolean> => {
    const holds = this.holds();
    if (holds === null || holds === 'opening' || !sameWorkspace(holds.id, workspace)) {
      return Promise.resolve(false);
    }
    return new Promise((answer) => {
      this.waiting.push((read) =>
        answer(read !== null && sameWorkspace(read.id, workspace) && !read.permissions.includes(permission)),
      );
      this.readAgain();
    });
  };

  /**
   * Reads the open workspace again, where one is open and no read again is under way, and once the
   * read under way has ended where one is (WORKSPACES-013). Its read asks the bridge for no answer
   * to its refusal, since it is the answer's own (ADR-0054). Where no workspace is open, the answers
   * that wait are given nothing.
   */
  private readAgain(): void {
    if (this.reading) {
      this.more = true;
      return;
    }
    const holds = this.holds();
    if (holds === null || holds === 'opening') {
      const waiting = this.waiting;
      this.waiting = [];
      for (const answer of waiting) {
        answer(null);
      }
      return;
    }
    this.reading = true;
    this.answering = this.waiting;
    this.waiting = [];
    const { id } = holds;
    sendAsIs({ operation: 'GET /v1/workspaces/{workspace_id}', path: { workspace_id: id } }).then(
      (answer) => this.ended(id, answer.body),
      // A read that fails leaves the area what it holds (WORKSPACES-012).
      () => this.ended(id, null),
    );
  }

  /**
   * Holds `read`, the answer of the read again of the workspace `id`, or `null` where it failed,
   * where that workspace is still the open one, gives it each answer that waited for that read, and
   * reads the open workspace again where a frame or an answer asked for it while the read was under
   * way.
   */
  private ended(id: string, read: Workspace | null): void {
    this.reading = false;
    const holds = this.holds();
    if (read !== null && holds !== null && holds !== 'opening' && holds.id === id) {
      this.hold(withRead(holds, read));
    }
    const answering = this.answering;
    this.answering = [];
    for (const answer of answering) {
      answer(read);
    }
    if (this.more) {
      this.more = false;
      this.readAgain();
    }
  }
}

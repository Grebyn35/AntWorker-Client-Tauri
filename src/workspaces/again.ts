// What changes the open workspace once it is open: the frames that say that it changed, after
// which the area reads it again, `GET /v1/workspaces/{workspace_id}`, one read at a time, and holds
// what the read answers in its place (WORKSPACES-012, WORKSPACES-013, ARCH-13).

import type { Frame, Workspace, WorkspaceItem } from '../contract';
import { send } from '../shell';
import { sameWorkspace } from './kept';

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
   * Reads the open workspace again, where one is open and no read again is under way, and once the
   * read under way has ended where one is (WORKSPACES-013).
   */
  private readAgain(): void {
    if (this.reading) {
      this.more = true;
      return;
    }
    const holds = this.holds();
    if (holds === null || holds === 'opening') {
      return;
    }
    this.reading = true;
    const { id } = holds;
    send({ operation: 'GET /v1/workspaces/{workspace_id}', path: { workspace_id: id } }).then(
      (answer) => this.ended(id, answer.body),
      // A read that fails leaves the area what it holds (WORKSPACES-012).
      () => this.ended(id, null),
    );
  }

  /**
   * Holds `read`, the answer of the read again of the workspace `id`, or `null` where it failed,
   * where that workspace is still the open one, and reads the open workspace again where a frame
   * asked for it while the read was under way.
   */
  private ended(id: string, read: Workspace | null): void {
    this.reading = false;
    const holds = this.holds();
    if (read !== null && holds !== null && holds !== 'opening' && holds.id === id) {
      this.hold(withRead(holds, read));
    }
    if (this.more) {
      this.more = false;
      this.readAgain();
    }
  }
}

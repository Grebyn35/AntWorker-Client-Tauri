// Who added each file of the list: a file names its uploader by their ID alone, so the page reads
// each of them as a member of the workspace, once for all their files, while it shows (ARCH-13,
// WORKSPACE_FILES-003, WORKSPACE_FILES-019).

import { useEffect, useState } from 'react';
import type { File, Frame, Member } from '../contract';
import { idOf } from '../file_list';
import { type SendFailure, send } from '../shell';
import { useFrames } from '../startup';
import { useMaySend } from '../workspaces';

/** The operation that reads a member of a workspace. */
const MEMBER = 'GET /v1/workspaces/{workspace_id}/members/{user_id}';

/**
 * What is known of who added a file: that they are read, that they left the workspace, who they
 * are, or nothing, where the read of them failed, and where the person may not read the members.
 */
export type Uploader = 'reading' | 'left' | 'unknown' | Pick<Member, 'name' | 'avatar_url'>;

/** The uploaders of the files of one workspace, by their ID, and their reads. */
class Uploaders {
  private readonly held = new Map<string, Uploader>();
  /** Whose read is under way, by their ID, each with whether a frame asked for another meanwhile. */
  private readonly under = new Map<string, boolean>();
  /** Whether the person may read the members of the workspace. */
  private mayRead = false;

  constructor(
    private readonly workspace: string,
    private readonly draw: (held: ReadonlyMap<string, Uploader>) => void,
  ) {}

  /** Reads each of `ids` whom no read has answered yet, or where the person may not read them, nobody, and holds nobody any more. */
  readonly need = (ids: readonly string[], mayRead: boolean): void => {
    this.mayRead = mayRead;
    if (!mayRead) {
      this.held.clear();
      return;
    }
    for (const id of ids) {
      const held = this.held.get(id);
      if (held === undefined || held === 'unknown') {
        this.read(id);
      }
    }
  };

  /**
   * Reads again whom a frame of a member names, where a file of the list is theirs, and everyone
   * where the replay of the stream was cut short (WORKSPACE_FILES-019).
   */
  readonly frame = (frame: Frame): void => {
    switch (frame.event) {
      case 'stream.opened':
        if (frame.data.truncated) {
          [...this.held.keys()].forEach(this.read);
        }
        break;
      case 'member.updated':
      case 'member.joined':
      case 'member.left':
      case 'member.removed':
        if (
          idOf(frame.data.workspace_id) === idOf(this.workspace) &&
          this.held.has(idOf(frame.data.user_id))
        ) {
          this.read(idOf(frame.data.user_id));
        }
        break;
    }
  };

  /** Reads the member `id`, once the read of them under way has ended where one is (ARCH-13). */
  private readonly read = (id: string): void => {
    if (this.under.has(id)) {
      this.under.set(id, true);
      return;
    }
    this.under.set(id, false);
    const held = this.held.get(id);
    const before = held === undefined || held === 'reading' ? 'unknown' : held;
    if (before === 'unknown') {
      this.hold(id, 'reading');
    }
    send({ operation: MEMBER, path: { workspace_id: this.workspace, user_id: id } }).then(
      ({ body }) => this.ended(id, body),
      (failure: SendFailure) => {
        const left = failure.kind === 'refusal' && failure.code === 'workspaces.member_not_found';
        // What a read answered before stays where another fails.
        this.ended(id, left ? 'left' : before);
      },
    );
  };

  /** Holds `uploader`, what a read of the member `id` ended with, but where a frame asked for another meanwhile. */
  private ended(id: string, uploader: Uploader): void {
    const again = this.under.get(id) === true;
    this.under.delete(id);
    if (!this.mayRead) {
      return;
    }
    if (again) {
      this.read(id);
    } else {
      this.hold(id, uploader);
    }
  }

  private hold(id: string, uploader: Uploader): void {
    this.held.set(id, uploader);
    this.draw(new Map(this.held));
  }
}

/**
 * Who added each file of `files`, of the workspace `workspace`: `left` where the file names nobody,
 * as once their account was deleted.
 */
export function useUploaders(
  workspace: string,
  files: readonly File[],
): (file: Pick<File, 'uploader_id'>) => Uploader {
  const [held, draw] = useState<ReadonlyMap<string, Uploader>>(new Map());
  const [uploaders] = useState(() => new Uploaders(workspace, draw));
  const mayRead = useMaySend()(MEMBER);
  useEffect(() => {
    const ids = files.flatMap(({ uploader_id: id }) => (id === null ? [] : [idOf(id)]));
    uploaders.need([...new Set(ids)], mayRead);
  }, [uploaders, files, mayRead]);
  useFrames('member.updated', uploaders.frame);
  useFrames('member.left', uploaders.frame);
  useFrames('member.removed', uploaders.frame);
  useFrames('member.joined', uploaders.frame);
  useFrames('stream.opened', uploaders.frame);
  return ({ uploader_id: id }) => {
    if (id === null) {
      return 'left';
    }
    return mayRead ? (held.get(idOf(id)) ?? 'reading') : 'unknown';
  };
}

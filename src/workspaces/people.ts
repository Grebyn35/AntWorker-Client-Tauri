// The people whom the things of a list name by their ID alone, such as who added a file, or who did what an
// entry of the audit log says: each is read as a member of the workspace, once for all the things that name
// them, while the list shows (ARCH-13).

import { useEffect, useState } from 'react';
import type { Frame, Member } from '../contract';
import { type SendFailure, send } from '../shell';
import { useFrames } from '../startup';
import { useMaySend } from './open';

/** The operation that reads a member of a workspace. */
const MEMBER = 'GET /v1/workspaces/{workspace_id}/members/{user_id}';

/**
 * What is known of someone whom a thing names by their ID: that they are read, that they are no member of
 * the workspace, as one who left, who they are, or nothing, where the read of them failed, and where the
 * person may not read the members.
 */
export type SomeoneNamed = 'reading' | 'no_member' | 'unknown' | Pick<Member, 'name' | 'avatar_url'>;

/** The ID `id` in the form in which two texts of one universally unique identifier (UUID) are the same. */
const idOf = (id: string): string => id.toLowerCase();

/** The people whom the things of one workspace name, by their ID, and their reads. */
class People {
  private readonly held = new Map<string, SomeoneNamed>();
  /** Whose read is under way, by their ID, each with whether a frame asked for another meanwhile. */
  private readonly under = new Map<string, boolean>();
  /** Whether the person may read the members of the workspace. */
  private mayRead = false;

  constructor(
    private readonly workspace: string,
    private readonly draw: (held: ReadonlyMap<string, SomeoneNamed>) => void,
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
   * Reads again whom a frame of a member names, where they were read, and everyone who was where the
   * replay of the stream was cut short.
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
        const isNone = failure.kind === 'refusal' && failure.code === 'workspaces.member_not_found';
        // What a read answered before stays where another fails.
        this.ended(id, isNone ? 'no_member' : before);
      },
    );
  };

  /** Holds `someone`, what a read of the member `id` ended with, but where a frame asked for another meanwhile. */
  private ended(id: string, someone: SomeoneNamed): void {
    const again = this.under.get(id) === true;
    this.under.delete(id);
    if (!this.mayRead) {
      return;
    }
    if (again) {
      this.read(id);
    } else {
      this.hold(id, someone);
    }
  }

  private hold(id: string, someone: SomeoneNamed): void {
    this.held.set(id, someone);
    this.draw(new Map(this.held));
  }
}

/**
 * Who each ID is that `idsOf` gives of the things `things`, of the workspace `workspace`, among its members.
 * The IDs are read as `things` changes, whose object stays the same while the list does, and `idsOf` is one
 * function for as long as what calls this is drawn.
 */
export function usePeople<Thing>(
  workspace: string,
  things: readonly Thing[],
  idsOf: (thing: Thing) => readonly (string | null)[],
): (id: string) => SomeoneNamed {
  const [held, draw] = useState<ReadonlyMap<string, SomeoneNamed>>(new Map());
  const [people] = useState(() => new People(workspace, draw));
  const mayRead = useMaySend()(MEMBER);
  useEffect(() => {
    const ids = things.flatMap(idsOf).flatMap((id) => (id === null ? [] : [idOf(id)]));
    people.need([...new Set(ids)], mayRead);
  }, [people, things, idsOf, mayRead]);
  useFrames('member.updated', people.frame);
  useFrames('member.left', people.frame);
  useFrames('member.removed', people.frame);
  useFrames('member.joined', people.frame);
  useFrames('stream.opened', people.frame);
  return (id) => (mayRead ? (held.get(idOf(id)) ?? 'reading') : 'unknown');
}

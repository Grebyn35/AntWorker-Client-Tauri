// The members of a workspace as the page Members reads and holds them (ARCH-13): the pages of the
// list, and what the frames of the stream change of it, row by row, as they arrive (MEMBERS-010 to
// MEMBERS-017, ADR-0061).

import { useCallback } from 'react';
import type { Frame, Member, Role } from '../contract';
import { type LiveKind, type LiveList, send, useLiveList } from '../shell';
import { useFrames } from '../startup';

/** The operations that read the members of a workspace, and one of them. */
export const MEMBERS = 'GET /v1/workspaces/{workspace_id}/members';
export const MEMBER = 'GET /v1/workspaces/{workspace_id}/members/{user_id}';

/** The code of the refusal that says that the workspace has no such member. */
export const NO_MEMBER = 'workspaces.member_not_found';

/** How many members a page of the list holds: the contract's default for `limit`. */
const PAGE = 50;

/** What the list's pages are asked for: the search, and the role that the filter chose, or `null` for every one. */
export interface Asks {
  readonly search: string;
  readonly role: Role | null;
}

/** What the list is asked for as the page shows: every member. */
const EVERYONE: Asks = { search: '', role: null };

/** The ID `id` in the form in which two texts of one universally unique identifier (UUID) are the same. */
export function idOf(id: string): string {
  return id.toLowerCase();
}

/** The list of the members of the workspace `workspace`, the latest joined first. */
function membersOf(workspace: string): LiveKind<Member, Asks> {
  const path = { workspace_id: workspace };
  return {
    readPage: async ({ search, role }, cursor) => {
      const query = {
        limit: PAGE,
        ...(search === '' ? {} : { search }),
        ...(role === null ? {} : { role }),
        ...(cursor === null ? {} : { cursor }),
      };
      return (await send({ operation: MEMBERS, path, query })).body;
    },
    held: (member) => ({ ...member, user_id: idOf(member.user_id) }),
    idOf: ({ user_id }) => user_id,
    one: {
      read: async (id) => (await send({ operation: MEMBER, path: { ...path, user_id: id } })).body,
      goneAs: NO_MEMBER,
      timeOf: ({ joined_at }) => joined_at,
    },
    fits: ({ role }, member) => role === null || role === member.role,
  };
}

/**
 * The list of the members of `workspace`, whose pages it reads as it is drawn, and which the frames of the
 * stream change as they arrive, with how each row that moves does (ARCH-13, MEMBERS-010 to MEMBERS-017):
 * those of a member of the workspace, whatever the case of the ID's letters, `workspace.transferred` of it,
 * which changes the roles of two, and `stream.opened`, where it says that the replay was cut short.
 */
export function useMembers(workspace: string): LiveList<Member, Asks> {
  const held = useLiveList(membersOf(workspace), EVERYONE);
  const { live } = held;
  const { now } = held.list;
  const frame = useCallback(
    (frame: Frame): void => {
      /** Takes that the member `id` was given `role`, and has them read where the filter chose it and the rows may lack them. */
      const given = (id: string, role: Role): void => {
        live.told(id, (member) => ({ ...member, role }));
        if (now().asks.role === role && live.mayLack(id)) {
          live.changed(id, true);
        }
      };
      if (frame.event === 'stream.opened') {
        if (frame.data.truncated) {
          live.follow();
        }
        return;
      }
      if (!('workspace_id' in frame.data) || idOf(frame.data.workspace_id) !== idOf(workspace)) {
        return;
      }
      switch (frame.event) {
        case 'member.joined':
        case 'member.updated':
          live.changed(idOf(frame.data.user_id), frame.event === 'member.joined');
          break;
        case 'member.left':
        case 'member.removed':
          live.gone(idOf(frame.data.user_id));
          break;
        case 'member.role_changed':
          given(idOf(frame.data.user_id), frame.data.role);
          break;
        case 'workspace.transferred':
          given(idOf(frame.data.previous_owner_id), 'admin');
          given(idOf(frame.data.owner_id), 'owner');
          break;
      }
    },
    [live, now, workspace],
  );
  useFrames('member.joined', frame);
  useFrames('member.left', frame);
  useFrames('member.removed', frame);
  useFrames('member.role_changed', frame);
  useFrames('member.updated', frame);
  useFrames('workspace.transferred', frame);
  useFrames('stream.opened', frame);
  return held;
}

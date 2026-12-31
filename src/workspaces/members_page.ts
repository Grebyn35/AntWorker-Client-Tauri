// The members of a workspace as the area lists them for a person to choose from: the new owner of a transfer,
// and who did what the audit log says. The read of a page of them, and the frames that have a list of them
// read again (ARCH-13).

import { useCallback } from 'react';
import type { Frame, Member } from '../contract';
import { type List, type ListPage, type ReadPage, send, useList } from '../shell';
import { useFrames } from '../startup';
import { sameWorkspace } from './kept';

/** The operation that reads a page of a workspace's members. */
export const MEMBERS = 'GET /v1/workspaces/{workspace_id}/members';

/** How many members a page of a list holds: the contract's default for `limit`. */
const PAGE = 50;

/** What a list of members is asked for: its search. */
interface Asks {
  readonly search: string;
}

/** Everyone, as a list of members is asked for as it shows. */
const EVERYONE: Asks = { search: '' };

/** What reads a page of the members of the workspace `id`, but those that `leavesOut` names. */
function readsOf(id: string, leavesOut: (member: Member) => boolean): ReadPage<Member, Asks> {
  return async ({ search }, cursor): Promise<ListPage<Member>> => {
    const { body } = await send({
      operation: MEMBERS,
      path: { workspace_id: id },
      query: {
        limit: PAGE,
        ...(search === '' ? {} : { search }),
        ...(cursor === null ? {} : { cursor }),
      },
    });
    return { ...body, items: body.items.filter((member) => !leavesOut(member)) };
  };
}

/** Whether `frame`, one of those that {@link useMembersToChoose} asks for, may have changed the members of the workspace `id`. */
function mayChange(frame: Frame, id: string): boolean {
  if (frame.event === 'stream.opened') {
    return frame.data.truncated;
  }
  return 'workspace_id' in frame.data && sameWorkspace(frame.data.workspace_id, id);
}

/**
 * The list of the members of the workspace `id`, but those that `leavesOut` names, which it reads as it is
 * drawn, and again where a frame says that a member joined, changed or went. It takes of the two what it is
 * given as it is first drawn.
 */
export function useMembersToChoose(id: string, leavesOut: (member: Member) => boolean): List<Member, Asks> {
  const list = useList(readsOf(id, leavesOut), EVERYONE, ({ user_id }) => user_id.toLowerCase());
  const { follow } = list;
  const follows = useCallback(
    (frame: Frame) => {
      if (mayChange(frame, id)) {
        follow();
      }
    },
    [id, follow],
  );
  useFrames('member.joined', follows);
  useFrames('member.left', follows);
  useFrames('member.removed', follows);
  useFrames('member.updated', follows);
  useFrames('member.role_changed', follows);
  useFrames('workspace.transferred', follows);
  useFrames('stream.opened', follows);
  return list;
}

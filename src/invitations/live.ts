// The invitations of a workspace as the tab Invitations reads and holds them (ARCH-13): the pages of the list,
// and what the frames of the stream change of it, row by row, as they arrive.

import { useCallback } from 'react';
import type { Frame, Invitation } from '../contract';
import { type LiveKind, type LiveList, send, useLiveList } from '../shell';
import { useFrames } from '../startup';
import { PAGE } from './count';

/** The operations of a workspace's invitations. */
export const INVITATIONS = 'GET /v1/workspaces/{workspace_id}/invitations';
export const INVITATION = 'GET /v1/workspaces/{workspace_id}/invitations/{invitation_id}';

/** What the list's pages are asked for: the search. */
export interface Asks {
  readonly search: string;
}

/** What the list is asked for as the tab shows: every invitation. */
const EVERY_ONE: Asks = { search: '' };

/** The ID `id` in the form in which two texts of one universally unique identifier (UUID) are the same. */
export function idOf(id: string): string {
  return id.toLowerCase();
}

/**
 * `invitation`, as an answer of the API gave it, as the area holds it: with its ID in the form of {@link idOf},
 * so that what the area holds of it, such as that a change of it is under way, is found by its ID.
 */
export function named<Invited extends { readonly id: string }>(invitation: Invited): Invited {
  return { ...invitation, id: idOf(invitation.id) };
}

/** The list of the invitations of the workspace `workspace`, the latest created first. */
function invitationsOf(workspace: string): LiveKind<Invitation, Asks> {
  const path = { workspace_id: workspace };
  return {
    readPage: async ({ search }, cursor) => {
      const query = {
        limit: PAGE,
        ...(search === '' ? {} : { search }),
        ...(cursor === null ? {} : { cursor }),
      };
      const { body } = await send({ operation: INVITATIONS, path, query });
      return { ...body, items: body.items.map(named) };
    },
    idOf: ({ id }) => id,
    one: {
      read: async (id) =>
        named((await send({ operation: INVITATION, path: { ...path, invitation_id: id } })).body),
      goneAs: 'invitations.not_found',
      timeOf: ({ created_at }) => created_at,
    },
    fits: () => true,
  };
}

/** Whether `frame` is of the workspace `workspace`, whatever the case of the letters of its ID. */
export function isOf(frame: Frame, workspace: string): boolean {
  return 'workspace_id' in frame.data && idOf(frame.data.workspace_id) === idOf(workspace);
}

/**
 * The list of the invitations of `workspace`, whose pages it reads as it is drawn, and which the frames of the
 * stream change as they arrive. Someone joins a workspace by accepting an invitation to it, which no frame
 * names, so `member.joined` has the first page read again, as `stream.opened` does where it says that the
 * replay was cut short.
 */
export function useInvitations(workspace: string): LiveList<Invitation, Asks> {
  const held = useLiveList(invitationsOf(workspace), EVERY_ONE);
  const { live } = held;
  const frame = useCallback(
    (frame: Frame): void => {
      if (frame.event === 'stream.opened') {
        if (frame.data.truncated) {
          live.follow();
        }
        return;
      }
      if (!isOf(frame, workspace)) {
        return;
      }
      switch (frame.event) {
        case 'invitation.created':
        case 'invitation.updated':
          live.changed(idOf(frame.data.invitation_id), frame.event === 'invitation.created');
          break;
        case 'invitation.cancelled':
        case 'invitation.declined':
          live.gone(idOf(frame.data.invitation_id));
          break;
        case 'member.joined':
          live.follow();
          break;
      }
    },
    [live, workspace],
  );
  useFrames('invitation.created', frame);
  useFrames('invitation.updated', frame);
  useFrames('invitation.cancelled', frame);
  useFrames('invitation.declined', frame);
  useFrames('member.joined', frame);
  useFrames('stream.opened', frame);
  return held;
}

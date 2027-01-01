// The person's own invitations, those to their address in every workspace, as the bell's popover and No
// workspace each read and hold them (ARCH-13), with the person's answers to them, which `answers.ts` has.

import { useCallback, useLayoutEffect, useRef } from 'react';
import type { Frame, ReceivedInvitation } from '../contract';
import { type LiveKind, type LiveList, send, useLiveList } from '../shell';
import { useFrames, useSession } from '../startup';
import type { Answers } from './answers';
import { PAGE } from './count';
import { RECEIVED, useHeldInvitations } from './held';
import { type Asks, idOf, named } from './live';

/** What the list is asked for as it shows: every invitation. */
const EVERY_ONE: Asks = { search: '' };

/**
 * The list of the person's invitations, in the API's order, the latest first. Its frames name an invitation by
 * its ID, and no operation reads one of them by itself, so the first page is read again for one that came or
 * changed (SHELL-157).
 */
const OWN: LiveKind<ReceivedInvitation, Asks> = {
  readPage: async ({ search }, cursor) => {
    const query = {
      limit: PAGE,
      ...(search === '' ? {} : { search }),
      ...(cursor === null ? {} : { cursor }),
    };
    const { body } = await send({ operation: RECEIVED, query });
    return { ...body, items: body.items.map(named) };
  },
  idOf: ({ id }) => id,
  one: null,
  fits: () => true,
};

/** The list of the person's invitations, with their answers. */
export interface Received
  extends Omit<LiveList<ReceivedInvitation, Asks>, 'live'>,
    Pick<Answers, 'answerOf' | 'decline'> {
  /** The rows that show: those of the list, with the one of each invitation that the person is accepting, also where the list lacks it, but not among what a search found. None while the list shows none. */
  readonly rows: readonly ReceivedInvitation[];
  readonly accept: (invitation: ReceivedInvitation) => void;
  /** Whether the person has no invitation: the list was read whole, with no search, and holds none. */
  readonly isNone: boolean;
}

/**
 * Has the frames of the stream change the list of `live`, whose invitations `answers` says what became of. One
 * that the person is accepting, or whose row says that it is void, stays where a frame says that it went, so
 * that its row can say what became of it.
 */
function useReceivedFrames(live: LiveList<ReceivedInvitation, Asks>['live'], answers: Answers): void {
  const session = useSession();
  const own = session.kind === 'signed_in' ? session.session.id : null;
  // Read as a frame comes, which may be between two drawings.
  const last = useRef(answers);
  useLayoutEffect(() => {
    last.current = answers;
  });
  const frame = useCallback(
    (frame: Frame): void => {
      switch (frame.event) {
        case 'invitation.received':
          live.changed(idOf(frame.data.invitation_id), true);
          break;
        case 'invitation.revised':
          live.changed(idOf(frame.data.invitation_id), false);
          break;
        case 'invitation.withdrawn':
        case 'invitation.turned_down': {
          const id = idOf(frame.data.invitation_id);
          const row = live.rowOf(id);
          const answer = row === undefined ? null : last.current.answerOf(row);
          if (answer === 'accepting' || answer === 'void') {
            live.goneButShown(id);
          } else {
            live.gone(id);
          }
          break;
        }
        case 'membership.created':
          // What the person accepts here is known already: its row works until its workspace opens.
          if (own === null || idOf(frame.data.session_id) !== idOf(own)) {
            live.follow();
          }
          break;
        case 'stream.opened':
          if (frame.data.truncated) {
            live.follow();
          }
          break;
      }
    },
    [live, own],
  );
  useFrames('invitation.received', frame);
  useFrames('invitation.revised', frame);
  useFrames('invitation.withdrawn', frame);
  useFrames('invitation.turned_down', frame);
  useFrames('membership.created', frame);
  useFrames('stream.opened', frame);
}

/** `rows`, of the list as it was read with `asks`, with each of `accepted` that they lack, where its row stood, but not among what a search found. */
function withAccepted(
  rows: readonly ReceivedInvitation[],
  asks: Asks,
  accepted: Answers['accepted'],
): readonly ReceivedInvitation[] {
  const all = [...rows];
  for (const { invitation, place } of asks.search === '' ? accepted : []) {
    if (!rows.some(({ id }) => id === invitation.id)) {
      all.splice(place, 0, invitation);
    }
  }
  return all;
}

/**
 * The list of the person's invitations, whose pages it reads as it is drawn, and which the frames of the stream
 * change as they arrive, with the person's answers to each, also to one that they answered before it was drawn,
 * while `isOpen` holds, which say `onOpened`, the same at each drawing, once the workspace of one is open. Who
 * accepts one joins its workspace, of which `membership.created` tells their other devices: no frame names an
 * invitation that was accepted. A row that is going takes no answer.
 */
export function useReceived(onOpened: () => void, isOpen = true): Received {
  const { answers } = useHeldInvitations();
  const { list, live, moving } = useLiveList(OWN, EVERY_ONE);
  useReceivedFrames(live, answers);
  const { shows } = answers;
  useLayoutEffect(
    () =>
      isOpen
        ? shows({ rowOf: live.rowOf, gone: live.gone, goneMeanwhile: live.leaves, onOpened })
        : undefined,
    [isOpen, shows, live, onOpened],
  );
  const { shown } = list;
  const rows = shown.kind === 'rows' ? withAccepted(shown.rows, shown.asks, answers.accepted) : [];
  /** Whether the row of `invitation` shows and stays. */
  const stays = ({ id }: ReceivedInvitation): boolean => live.staying(id) !== undefined;
  return {
    list,
    moving,
    rows,
    isNone:
      shown.kind === 'rows' && rows.length === 0 && shown.next_cursor === null && shown.asks.search === '',
    answerOf: answers.answerOf,
    accept: (invitation) => {
      if (stays(invitation)) {
        answers.accept(invitation, rows.indexOf(invitation));
      }
    },
    decline: (invitation) => {
      if (stays(invitation)) {
        answers.decline(invitation);
      }
    },
  };
}

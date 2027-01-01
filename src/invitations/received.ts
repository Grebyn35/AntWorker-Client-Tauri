// The person's own invitations, those to their address in every workspace, as the bell's popover and No
// workspace each read and hold them (ARCH-13), and the person's answers to them.

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { Frame, ReceivedInvitation } from '../contract';
import {
  type Changes,
  type LiveKind,
  type LiveList,
  refusedAs,
  type SendFailure,
  send,
  toastFailed,
  toastFailure,
  useDrawn,
  useLiveList,
} from '../shell';
import { useFrames, useSession } from '../startup';
import { useOpenWorkspace } from '../workspaces';
import { PAGE } from './count';
import { type Asks, idOf, named } from './live';
import { say } from './words';

/** The operation that reads the person's own invitations. */
export const RECEIVED = 'GET /v1/users/me/invitations';

/** The operations by which the person answers one of them. */
const ACCEPT = 'POST /v1/users/me/invitations/{invitation_id}/accept';
const DECLINE = 'POST /v1/users/me/invitations/{invitation_id}/decline';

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

/**
 * Where an invitation is that the person answered: its acceptance or its refusal is under way, or done, until
 * its row has gone, or it is void, which the API said as they accepted it.
 */
export type Answer = 'accepting' | 'declining' | 'void';

/** The list of the person's invitations, with their answers. */
export interface Received extends Omit<LiveList<ReceivedInvitation, Asks>, 'live'> {
  /** Where the invitation is that the person answered, or `null` where it waits for an answer. */
  readonly answerOf: (invitation: ReceivedInvitation) => Answer | null;
  readonly accept: (invitation: ReceivedInvitation) => void;
  readonly decline: (invitation: ReceivedInvitation) => void;
}

/** What the part of the window that draws the list gives for the person's answers. */
interface Answering {
  /** What holds the answers that are under way, also once the list has gone. */
  readonly changes: Changes;
  /** Is called once an answer was given, after which one fewer may wait. */
  readonly onAnswered: () => void;
  /** Is called once the workspace of an accepted invitation is open. */
  readonly onOpened: () => void;
}

/** The names under which the answers to the invitation `id` are under way. */
const accepting = (id: string): string => `accept ${id}`;
const declining = (id: string): string => `decline ${id}`;

/** Whether `failure` of an acceptance says that the invitation is void: that it was withdrawn or answered elsewhere, or that it ran out. */
const isVoid = (failure: SendFailure): boolean =>
  refusedAs(failure, 'invitations.not_found') || refusedAs(failure, 'invitations.expired');

/** Where each invitation is that the person answered, as {@link Received.answerOf} gives it, by its ID. */
type Answers = (id: string) => Answer | null;

/**
 * Has the frames of the stream change the list of `live`, where `answers` says which invitations the person
 * answered, and `holdsAgain` takes the ID of one that was sent again. One that they are accepting, or whose row
 * says that it is void, stays where a frame says that it went, so that its row can say what became of
 * it.
 */
function useReceivedFrames(
  live: LiveList<ReceivedInvitation, Asks>['live'],
  answers: Answers,
  holdsAgain: (id: string) => void,
): void {
  const session = useSession();
  const own = session.kind === 'signed_in' ? session.session.id : null;
  // Read as a frame comes, which may be between two drawings.
  const answered = useRef(answers);
  useLayoutEffect(() => {
    answered.current = answers;
  });
  const frame = useCallback(
    (frame: Frame): void => {
      switch (frame.event) {
        case 'invitation.received':
          holdsAgain(idOf(frame.data.invitation_id));
          live.changed(idOf(frame.data.invitation_id), true);
          break;
        case 'invitation.revised':
          live.changed(idOf(frame.data.invitation_id), false);
          break;
        case 'invitation.withdrawn':
        case 'invitation.turned_down': {
          const id = idOf(frame.data.invitation_id);
          const answer = answered.current(id);
          if (answer !== 'accepting' && answer !== 'void') {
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
    [live, holdsAgain, own],
  );
  useFrames('invitation.received', frame);
  useFrames('invitation.revised', frame);
  useFrames('invitation.withdrawn', frame);
  useFrames('invitation.turned_down', frame);
  useFrames('membership.created', frame);
  useFrames('stream.opened', frame);
}

/**
 * The list of the person's invitations, whose pages it reads as it is drawn, and which the frames of the stream
 * change as they arrive, with the person's answers to each. Who accepts one joins its workspace, which opens,
 * and of which `membership.created` tells their other devices: no frame names an invitation that was accepted.
 */
export function useReceived({ changes, onAnswered, onOpened }: Answering): Received {
  const { changing, change } = changes;
  const { list, live, moving } = useLiveList(OWN, EVERY_ONE);
  const { openById } = useOpenWorkspace();
  const drawn = useDrawn();
  // What the API said of each that the person answered here, by its ID.
  const [became, setBecame] = useState<ReadonlyMap<string, Answer>>(new Map());
  const becomes = (id: string, answer: Answer): void =>
    setBecame((before) => new Map(before).set(id, answer));
  const holdsAgain = useCallback(
    (id: string) => setBecame((before) => new Map([...before].filter(([each]) => each !== id))),
    [],
  );
  const underWay = (id: string): Answer | null =>
    changing.has(accepting(id)) ? 'accepting' : changing.has(declining(id)) ? 'declining' : null;
  const answerOf = (id: string): Answer | null => became.get(id) ?? underWay(id);
  useReceivedFrames(live, answerOf, holdsAgain);
  /** Takes that the invitation `id` was answered, `answer`, whose row goes, and takes no answer as it does. */
  const goes = (id: string, answer: Answer): void => {
    becomes(id, answer);
    live.gone(id);
  };

  const accept = async ({ id, workspace_id }: ReceivedInvitation): Promise<void> => {
    try {
      await send({ operation: ACCEPT, path: { invitation_id: id } });
    } catch (thrown) {
      const failure = thrown as SendFailure;
      // Where the person is a member already, what they asked for holds.
      if (!refusedAs(failure, 'invitations.already_member')) {
        refused(id, failure);
        return;
      }
    }
    onAnswered();
    try {
      await openById(workspace_id);
    } catch (failure) {
      goes(id, 'accepting');
      toastFailure(say.couldntOpen, failure as SendFailure);
      return;
    }
    onOpened();
  };
  /** Says that the acceptance of the invitation `id` ended with `failure`: in its row, where that shows and the invitation is void, and otherwise by a toast. */
  const refused = (id: string, failure: SendFailure): void => {
    if (!isVoid(failure)) {
      toastFailure(say.couldntAccept, failure);
      return;
    }
    onAnswered();
    if (drawn.current) {
      becomes(id, 'void');
    } else {
      toastFailed(say.couldntAccept, say.noLongerValid);
    }
  };
  const decline = async ({ id }: ReceivedInvitation): Promise<void> => {
    try {
      await send({ operation: DECLINE, path: { invitation_id: id } });
    } catch (thrown) {
      const failure = thrown as SendFailure;
      // Where it was withdrawn or answered meanwhile, what the person asked for holds (UI-06).
      if (!refusedAs(failure, 'invitations.not_found')) {
        toastFailure(say.couldntDecline, failure);
        return;
      }
    }
    goes(id, 'declining');
    onAnswered();
  };
  return {
    list,
    moving,
    answerOf: ({ id }) => answerOf(id),
    accept: (invitation) => change(accepting(invitation.id), () => accept(invitation)),
    decline: (invitation) => change(declining(invitation.id), () => decline(invitation)),
  };
}

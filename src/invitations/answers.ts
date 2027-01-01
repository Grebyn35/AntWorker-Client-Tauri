// The person's answers to their own invitations, and what became of each, for every list that shows the
// invitations meanwhile: an answer of the API can come once the list in which the person pressed has gone, and
// another shows (INVITATIONS-028 to INVITATIONS-031).

import { useCallback, useState } from 'react';
import type { ReceivedInvitation } from '../contract';
import { type Changes, refusedAs, type SendFailure, send, toastFailed, toastFailure } from '../shell';
import { useUntilSessionEnds } from '../startup';
import { useOpenWorkspace } from '../workspaces';
import { say } from './words';

/** The operations by which the person answers one of them. */
const ACCEPT = 'POST /v1/users/me/invitations/{invitation_id}/accept';
const DECLINE = 'POST /v1/users/me/invitations/{invitation_id}/decline';

/**
 * Where an invitation is that the person answered: its acceptance or its refusal is under way, or done, until
 * its row has gone, or it is void, which the API said as they accepted it.
 */
export type Answer = 'accepting' | 'declining' | 'void';

/** A list of the person's invitations that shows, in the popover or on No workspace, which their answers change. */
interface Place {
  /** The invitation `id` as its row holds it, or `undefined` where no row shows it. */
  readonly rowOf: (id: string) => ReceivedInvitation | undefined;
  /** Has the row of the invitation `id` go. */
  readonly gone: (id: string) => void;
  /** Has the row of the invitation `id` go where a frame said that it went while the person was accepting it, since their acceptance said nothing of it. */
  readonly goneMeanwhile: (id: string) => void;
  /** Is called once the workspace of an accepted invitation is open. */
  readonly onOpened: () => void;
}

/** An invitation that the person is accepting, with the place of its row among those that showed as they did. */
interface Accepted {
  readonly invitation: ReceivedInvitation;
  readonly place: number;
}

/** The person's answers to their invitations. */
export interface Answers {
  /** The invitations that they are accepting, until each workspace is open: the API lists none of them once it has taken the acceptance. */
  readonly accepted: readonly Accepted[];
  /** Where `invitation` is that the person answered, as the list that gives it holds it, or `null` where it waits for an answer. */
  readonly answerOf: (invitation: ReceivedInvitation) => Answer | null;
  /** Accepts `invitation`, whose row stands at `place` among those that show. */
  readonly accept: (invitation: ReceivedInvitation, place: number) => void;
  readonly decline: (invitation: ReceivedInvitation) => void;
  /** Takes that the invitation `id` was sent again, and so holds again. */
  readonly holdsAgain: (id: string) => void;
  /** Has the answers change `place`, until the function that this gives is called. */
  readonly shows: (place: Place) => () => void;
}

/** The names under which the answers to the invitation `id` are under way. */
const accepting = (id: string): string => `accept ${id}`;
const declining = (id: string): string => `decline ${id}`;

/** Whether `failure` of an acceptance says that the invitation is void: that it was withdrawn or answered elsewhere, or that it ran out. */
const isVoid = (failure: SendFailure): boolean =>
  refusedAs(failure, 'invitations.not_found') || refusedAs(failure, 'invitations.expired');

/** What was said of the invitations in the rows of the lists that show them. */
function useSaid() {
  const [places] = useState(() => new Set<Place>());
  // What became of each invitation that the person answered, by the invitation as the row held it that showed
  // then: a list that is read again holds another, of which nothing was said.
  const [said, setSaid] = useState<ReadonlyMap<ReceivedInvitation, Answer>>(new Map());
  const shows = useCallback(
    (place: Place): (() => void) => {
      places.add(place);
      return () => {
        // A list that has gone shows no row, so nothing but this would tell.
        places.delete(place);
      };
    },
    [places],
  );
  /** Has `answer` stand in each row that shows the invitation `id`, and gives whether one does. */
  const says = (id: string, answer: Answer): boolean => {
    const rows = [...places].map((place) => place.rowOf(id)).filter((row) => row !== undefined);
    setSaid((before) => new Map([...before, ...rows.map((row) => [row, answer] as const)]));
    return rows.length > 0;
  };
  /** Has nothing stand in the rows of the invitation `id` any more. */
  const forgets = useCallback(
    (id: string): void => setSaid((before) => new Map([...before].filter(([row]) => row.id !== id))),
    [],
  );
  return { places, shows, said, says, forgets };
}

/** The person's answers, which `changes` holds while they are under way, and which have the invitations counted again by `countAgain`, but where one failed and changed nothing. */
export function useAnswers({ changing, change }: Changes, countAgain: () => void): Answers {
  const { openById } = useOpenWorkspace();
  const untilSessionEnds = useUntilSessionEnds();
  const { places, shows, said, says, forgets } = useSaid();
  const [accepted, setAccepted] = useState<readonly Accepted[]>([]);
  /** Takes that the invitation `id` was answered, whose row goes, and shows `answer` as it does. */
  const goes = (id: string, answer: Answer): void => {
    says(id, answer);
    for (const place of places) {
      place.gone(id);
    }
  };
  /** Says that the acceptance of the invitation `id` ended with `failure`: in its row, where one shows it and the invitation is void, and otherwise by a toast. */
  const refused = (id: string, failure: SendFailure): void => {
    if (!isVoid(failure)) {
      toastFailure(say.couldntAccept, failure);
      for (const place of places) {
        place.goneMeanwhile(id);
      }
      return;
    }
    countAgain();
    if (!says(id, 'void')) {
      toastFailed(say.couldntAccept, say.noLongerValid);
    }
  };
  const accepts = async ({ id, workspace_id, workspace_name }: ReceivedInvitation): Promise<void> => {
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
    countAgain();
    try {
      await openById(workspace_id);
    } catch (failure) {
      goes(id, 'accepting');
      // The toast names a workspace, so it goes with the session (ARCH-13).
      untilSessionEnds(
        toastFailure(say.couldntOpen, failure as SendFailure, (reference) =>
          say.youJoined(workspace_name, reference),
        ),
      );
      return;
    }
    for (const place of places) {
      place.onOpened();
    }
  };
  const declines = async ({ id }: ReceivedInvitation): Promise<void> => {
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
    countAgain();
  };
  const underWay = ({ id }: ReceivedInvitation): Answer | null =>
    changing.has(accepting(id)) ? 'accepting' : changing.has(declining(id)) ? 'declining' : null;
  return {
    answerOf: (invitation) => said.get(invitation) ?? underWay(invitation),
    accepted,
    accept: (invitation, place) =>
      change(accepting(invitation.id), async () => {
        setAccepted((before) => [...before, { invitation, place }]);
        await accepts(invitation);
        setAccepted((before) => before.filter((each) => each.invitation !== invitation));
      }),
    decline: (invitation) => change(declining(invitation.id), () => declines(invitation)),
    holdsAgain: forgets,
    shows,
  };
}

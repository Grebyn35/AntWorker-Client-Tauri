// What the area holds while the window's frame is drawn, which the window's composition file draws around it
// (ARCH-12): how many invitations wait for the person, which the bell shows, which changes of a role,
// sendings of one again, cancellations and answers to one are under way, and what became of each answer. It outlives
// the page, the tab and the popover in which the person pressed.

import { createContext, type ReactNode, use, useCallback } from 'react';
import type { Frame } from '../contract';
import { type Changes, send, useChanges } from '../shell';
import { useCapabilities, useFrames } from '../startup';
import { type Answers, useAnswers } from './answers';
import { PAGE, useCount } from './count';
import { idOf } from './live';

/** The operation that reads the person's own invitations. */
export const RECEIVED = 'GET /v1/users/me/invitations';

/** What the area holds. */
interface HeldOnes {
  /** How many invitations wait for the person, as {@link useCount} gives it. */
  readonly waiting: string | null;
  /** Counts them again. */
  readonly countAgain: () => void;
  /** The changes of an invitation's role, the sendings of one again, the cancellations and the answers to one that are under way, by a name that holds its ID. */
  readonly changes: Changes;
  readonly answers: Answers;
}

const Held = createContext<HeldOnes | null>(null);

/** What `HeldInvitations` holds. It is asked for in what that draws, and throws in what it doesn't draw. */
export function useHeldInvitations(): HeldOnes {
  const held = use(Held);
  if (held === null) {
    throw new Error('HeldInvitations draws nothing around this');
  }
  return held;
}

/** Reads the first page of the person's invitations, which the bell counts. */
const readFirst = async () => (await send({ operation: RECEIVED, query: { limit: PAGE } })).body;

/**
 * Holds what the area holds for `children`, the window's frame, while it is drawn. It counts the person's
 * invitations as it is drawn, while the deployment has invitations, and again where a frame or an answer may
 * have changed how many wait, and reads nothing else.
 */
export function HeldInvitations({ children }: { readonly children?: ReactNode }) {
  const [waiting, countAgain] = useCount(readFirst, useCapabilities().features.invitations === true);
  const changes = useChanges();
  const answers = useAnswers(changes, countAgain);
  const { holdsAgain } = answers;
  const frame = useCallback(
    (frame: Frame): void => {
      if (frame.event === 'invitation.received') {
        holdsAgain(idOf(frame.data.invitation_id));
      }
      if (frame.event !== 'stream.opened' || frame.data.truncated) {
        countAgain();
      }
    },
    [countAgain, holdsAgain],
  );
  useFrames('invitation.received', frame);
  useFrames('invitation.withdrawn', frame);
  useFrames('invitation.turned_down', frame);
  // Who accepts an invitation joins its workspace, which no frame of the invitation says.
  useFrames('membership.created', frame);
  useFrames('stream.opened', frame);
  return <Held value={{ waiting, countAgain, changes, answers }}>{children}</Held>;
}

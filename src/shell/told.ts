// What the shell holds and tells the window of by a message, as the window's code reads it: the
// code listens for the message, and asks the shell once it listens.

import { useEffect, useState } from 'react';
import { write } from './logger';

/** A listener of a message of the shell ({@link listened}). */
interface Listened {
  /** Resolves once the window listens, or once it can't. */
  readonly settled: Promise<void>;
  /** Stops listening, at once or as soon as the window listens. */
  readonly stop: () => void;
}

/**
 * The listener of the shell's message `message` that `listening`, as the bridge gives it, makes.
 * Where the window can't listen, the log gets the line `message.unheard`, and where the stop fails,
 * the line `message.unstopped`, each at `error`, with the message's name as `message`.
 */
export function listened(message: string, listening: Promise<() => Promise<void>>): Listened {
  let gone = false;
  let stops: (() => Promise<void>) | null = null;
  const stopped = (): void => {
    stops?.().catch(() => write('error', 'message.unstopped', { message }));
  };
  const settled = listening.then(
    (stop) => {
      stops = stop;
      if (gone) {
        stopped();
      }
    },
    () => write('error', 'message.unheard', { message }),
  );
  return {
    settled,
    stop: () => {
      gone = true;
      stopped();
    },
  };
}

/** What {@link useToldOrAsked} listens for, and what it asks. */
export interface Told<T> {
  /** The name of the shell's message, which the lines of the log name. */
  readonly message: string;
  /** Listens for the message, and resolves once the window listens, with the function that stops it. */
  readonly listen: (handler: (value: T) => void) => Promise<() => Promise<void>>;
  /** Asks the shell what it holds. */
  readonly ask: () => Promise<T>;
  /** The event of the log's line where the ask fails. */
  readonly unanswered: string;
}

/**
 * What the shell holds, as `told` gives its message and its question, `initial` until the shell
 * says otherwise. The hook listens for the message, and asks once it listens, or once it can't, so
 * that no message of the ask's time goes unheard. Where a message came since it listens, the ask's
 * answer tells it nothing, since the shell may have given the answer before the message's change.
 * Where the ask fails, the log gets the line of `told`'s `unanswered`, at `error`, and where the
 * window can't listen or can't stop, a line as {@link listened} says. Once its drawing ends, it stops
 * listening. `told` is the same at each drawing, as a value of its module is.
 */
export function useToldOrAsked<T>(initial: T, told: Told<T>): T {
  const [held, hold] = useState<T>(initial);
  useEffect(() => {
    let gone = false;
    let heard = false;
    const ask = (): void => {
      told.ask().then(
        (answer) => {
          if (!(gone || heard)) {
            hold(() => answer);
          }
        },
        () => write('error', told.unanswered, {}),
      );
    };
    const { settled, stop } = listened(
      told.message,
      told.listen((value) => {
        if (!gone) {
          heard = true;
          hold(() => value);
        }
      }),
    );
    const askOnceSettled = (): void => {
      if (!gone) {
        ask();
      }
    };
    settled.then(askOnceSettled, askOnceSettled);
    return () => {
      gone = true;
      stop();
    };
  }, [told]);
  return held;
}

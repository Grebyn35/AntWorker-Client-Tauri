// What the shell holds and tells the window of by a message, as the window's code reads it: the
// code listens for the message, and asks the shell once it listens.

import { useEffect, useState } from 'react';
import { write } from './logger';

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
 * Where the window can't listen, the log gets the line `message.unheard`, with the message's name
 * as `message`, and where the ask fails, the line of `told`'s `unanswered`, each at `error`. Once
 * its drawing ends, it stops listening, and where the stop fails, the log gets the line
 * `message.unstopped`, at `error`, with the message's name as `message`. `told` is the same at each
 * drawing, as a value of its module is.
 */
export function useToldOrAsked<T>(initial: T, told: Told<T>): T {
  const [held, hold] = useState<T>(initial);
  useEffect(() => {
    let gone = false;
    let heard = false;
    let stop: (() => void) | null = null;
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
    told
      .listen((value) => {
        if (!gone) {
          heard = true;
          hold(() => value);
        }
      })
      .then(
        (stopListening) => {
          const stopped = (): void => {
            stopListening().catch(() => write('error', 'message.unstopped', { message: told.message }));
          };
          if (gone) {
            stopped();
          } else {
            stop = stopped;
            ask();
          }
        },
        () => {
          write('error', 'message.unheard', { message: told.message });
          if (!gone) {
            ask();
          }
        },
      );
    return () => {
      gone = true;
      stop?.();
    };
  }, [told]);
  return held;
}

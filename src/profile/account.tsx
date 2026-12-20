// The person's own account, `GET /v1/users/me`, which the area reads as the window's frame is
// drawn, and holds while the window's frame is drawn (ARCH-13): the name, the email address and the
// `avatar_url` of the picture that the window's frame shows (PROFILE-001, PROFILE-004). It reads
// the account again where a frame `user.updated` comes, or a frame `stream.opened` whose `truncated`
// is `true`, while it holds the account, one read at a time (PROFILE-002, PROFILE-003).

import { createContext, type ReactNode, use, useCallback, useEffect, useRef, useState } from 'react';
import type { Frame, Profile } from '../contract';
import { send } from '../shell';
import { useFrames } from '../startup';

/** Where the read of the account is: under way, ended with a failure, or ended with the account. */
type AccountState =
  | { readonly state: 'reading' }
  | { readonly state: 'failed' }
  | { readonly state: 'read'; readonly account: Profile };

/** Where the read of the account is, and what sends it again. */
export type AccountRead = AccountState & {
  /** Sends the read again, as where it failed. */
  readonly again: () => void;
};

/** The read of the account that `HeldAccount` holds. */
const Held = createContext<AccountRead | null>(null);

/**
 * Reads the account, `GET /v1/users/me`, as it is drawn, and holds what the read answers, or that
 * it failed, for what it draws, `children`, until it reads again (PROFILE-001). Where a frame
 * `user.updated` comes, or a frame `stream.opened` whose `truncated` is `true`, while it holds the
 * account, it reads the account again, and holds what that read answers, or keeps what it holds
 * where that read fails (PROFILE-002). One read is under way at a time: such a frame that comes
 * during a read has it read again once that read has ended, where it is still drawn and then holds
 * the account (PROFILE-003).
 */
export function HeldAccount({ children }: { readonly children: ReactNode }) {
  const [read, setRead] = useState<AccountState>({ state: 'reading' });
  // What the area holds, as a frame reads it between drawings.
  const held = useRef<AccountState>(read);
  // Whether `HeldAccount` is drawn, so that a read that ends once it is gone holds nothing.
  const drawn = useRef(true);
  // Whether a read of the account is under way, and whether a frame asked for a read again while
  // one was.
  const reading = useRef(false);
  const more = useRef(false);
  const show = useCallback((next: AccountState) => {
    held.current = next;
    setRead(next);
  }, []);
  // Reads the account: as it is drawn and where `Try again` asks, `first`, which shows the read under
  // way and its failure, and otherwise again, which keeps what the area holds until it answers.
  const readAccount = useCallback(
    (first: boolean): void => {
      reading.current = true;
      if (first) {
        show({ state: 'reading' });
      }
      const ended = (account: Profile | null): void => {
        if (!drawn.current) {
          return;
        }
        reading.current = false;
        if (account !== null) {
          show({ state: 'read', account });
        } else if (first) {
          show({ state: 'failed' });
        }
        if (more.current) {
          more.current = false;
          if (held.current.state === 'read') {
            readAccount(false);
          }
        }
      };
      send({ operation: 'GET /v1/users/me' }).then(
        (answer) => ended(answer.body),
        // A read again that fails leaves the area what it holds (PROFILE-002).
        () => ended(null),
      );
    },
    [show],
  );
  const again = useCallback(() => readAccount(true), [readAccount]);
  const changed = useCallback(
    (frame: Frame) => {
      if (frame.event === 'stream.opened' && !frame.data.truncated) {
        return;
      }
      if (reading.current) {
        more.current = true;
      } else if (held.current.state === 'read') {
        readAccount(false);
      }
    },
    [readAccount],
  );
  useFrames('user.updated', changed);
  useFrames('stream.opened', changed);
  useEffect(() => {
    drawn.current = true;
    again();
    return () => {
      drawn.current = false;
    };
  }, [again]);
  return <Held value={{ ...read, again }}>{children}</Held>;
}

/** The read of the account that `HeldAccount` holds, in what it draws. Throws in what it doesn't draw. */
export function useAccountRead(): AccountRead {
  const read = use(Held);
  if (read === null) {
    throw new Error('the account is read by what HeldAccount draws');
  }
  return read;
}

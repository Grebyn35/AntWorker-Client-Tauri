// The person's own account, `GET /v1/users/me`, which the area reads as the window's frame is
// drawn, and holds while the frame is drawn (ARCH-13): the name and the email address that the
// frame shows (PROFILE-001).

import { createContext, type ReactNode, use, useCallback, useEffect, useRef, useState } from 'react';
import type { Profile } from '../contract';
import { send } from '../shell';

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
 * it failed, for what it draws, `children`, until it reads again (PROFILE-001).
 */
export function HeldAccount({ children }: { readonly children: ReactNode }) {
  const [read, setRead] = useState<AccountState>({ state: 'reading' });
  // Whether `HeldAccount` is drawn, so that a read that ends once it is gone holds nothing.
  const drawn = useRef(true);
  const again = useCallback(() => {
    setRead({ state: 'reading' });
    send({ operation: 'GET /v1/users/me' }).then(
      (answer) => {
        if (drawn.current) {
          setRead({ state: 'read', account: answer.body });
        }
      },
      () => {
        if (drawn.current) {
          setRead({ state: 'failed' });
        }
      },
    );
  }, []);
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

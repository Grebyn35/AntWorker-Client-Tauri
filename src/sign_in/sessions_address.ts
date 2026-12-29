// The email address of the account that the window's session signs in, as far as the window learned it,
// which Sign in shows filled in once that session ended from elsewhere (SIGN_IN-060).

import { useCallback, useState } from 'react';
import { useSession } from '../startup';

/** The address that the window learned of the account of the session `of`, by its ID, or `''` where it learned none. */
interface Learned {
  readonly of: string | null;
  readonly address: string;
}

/** Nothing learned, as while the window holds no session. */
const NOTHING: Learned = { of: null, address: '' };

/**
 * What Sign in shows filled in as it is first drawn: the address of the account of the session that ended,
 * where the window learned it, and `''` where it didn't, or where the person signed out; and what takes the
 * address of the account of the session that the window holds, as the window's composition file learns it from
 * the area that reads the account, and from the dialog that changes the address on Verify your email (ARCH-12).
 * A session that owes the proof of its address names it itself.
 */
export function useSessionsAddress(): readonly [string, (address: string) => void] {
  const held = useSession();
  const [learned, setLearned] = useState(NOTHING);
  const of = held.kind === 'signed_in' ? held.session.id : null;
  const named = held.kind === 'signed_in' ? held.session.email_to_verify : null;
  if (held.kind === 'none' && learned !== NOTHING) {
    // The address goes with the session of the person who signed out (ARCH-13), though nothing shows it: Sign
    // in, which showed it where the session had ended on the sign-out's way, is drawn anew without it.
    setLearned(NOTHING);
  } else if (of !== null && (learned.of !== of || (named !== null && learned.address !== named))) {
    setLearned({ of, address: named ?? '' });
  }
  const learn = useCallback((address: string) => setLearned({ of, address }), [of]);
  return [held.kind === 'ended' ? learned.address : '', learn];
}

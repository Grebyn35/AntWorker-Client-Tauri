// Whether the email with the first code that proves the account's address is on its way: the API sends
// one as a person registers with a password, and none as they sign in to an account that exists.

import type { Session } from '../contract';
import { useSession } from '../startup';

/** The ID of the session that the last registration with a password in this window began, or `null`. */
let registered: string | null = null;

/** Notes that `session` is one that a registration began, whose first code is on its way where it owes the proof. */
export function registeredWith(session: Session): void {
  registered = session.id;
}

/** Whether a registration in this window began the session that the window holds (SIGN_IN-063). */
export function useIsOfRegistration(): boolean {
  const held = useSession();
  return held.kind === 'signed_in' && held.session.id === registered;
}

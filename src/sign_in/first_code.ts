// Whether the email with the first code that proves the account's address is on its way: the API sends
// one as a person registers with a password, and none as they sign in to an account that exists.

import type { Session } from '../contract';
import { useSession } from '../startup';

/**
 * The sessions that a registration with a password in this window began, each as its answer gave it. The set
 * keeps none that the window holds no more (ARCH-13).
 */
const registered = new WeakSet<Session>();

/** Notes that `session` is one that a registration began, whose first code is on its way where it owes the proof. */
export function registeredWith(session: Session): void {
  registered.add(session);
}

/** Whether the session that the window holds is one that a registration in this window answered (SIGN_IN-063). */
export function useIsOfRegistration(): boolean {
  const held = useSession();
  return held.kind === 'signed_in' && registered.has(held.session);
}

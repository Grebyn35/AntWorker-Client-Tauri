// The sign-out, `DELETE /v1/users/me/sessions/current`, which Verify your email, Set up
// authenticator, but for its recovery codes, and Accept terms offer by their link `Sign out`, and
// which the window's composition file gives the window's frame's account menu.

import { useCallback } from 'react';
import { type SendFailure, send, toastFailure, waitAfter } from '../shell';
import { useHoldSession } from '../startup';
import { say } from './words';

/**
 * Sends the sign-out, and has `hold` hold no session once it has ended the session, by its 204 or
 * on its way, where it ends as `answered` (STARTUP-007), and otherwise calls `failed` with its
 * failure, and shows the toast of the failure where `says` doesn't say that the caller says it
 * (SIGN_IN-022, SIGN_IN-056).
 */
export function signOut(
  hold: (session: null) => void,
  failed: (failure: SendFailure) => void,
  says: (failure: SendFailure) => boolean = () => false,
): void {
  send({ operation: 'DELETE /v1/users/me/sessions/current' }).then(
    () => hold(null),
    (failure: SendFailure) => {
      if (failure.kind === 'answered') {
        hold(null);
        return;
      }
      failed(failure);
      if (!says(failure)) {
        toastFailure(say.couldntSignOut, failure);
      }
    },
  );
}

/**
 * The sign-out of the window's frame's account menu (NAVIGATION-008), which the window's
 * composition file gives the window's frame: it sends the sign-out as `signOut` does, and settles
 * once the sign-out has ended, with its refusal of `request.rate_limited` that holds a
 * `Retry-After`, which the account menu's `Sign out` waits after, and so with no toast, and
 * otherwise with `null`, whether it ended the session or failed (SIGN_IN-056).
 */
export function useSignOut(): () => Promise<SendFailure | null> {
  const hold = useHoldSession();
  return useCallback(
    () =>
      new Promise<SendFailure | null>((ended) => {
        const asksToWait = (failure: SendFailure): boolean => waitAfter(failure) !== null;
        signOut(
          (session) => {
            hold(session);
            ended(null);
          },
          (failure) => ended(asksToWait(failure) ? failure : null),
          asksToWait,
        );
      }),
    [hold],
  );
}

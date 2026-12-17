// The sign-out of a screen before the app, `DELETE /v1/users/me/sessions/current`, which Verify your
// email, Set up authenticator, but for its recovery codes, and Accept terms offer by their link
// `Sign out`.

import { type SendFailure, send, toastFailure } from '../shell';
import { say } from './words';

/**
 * Sends the sign-out, and has `hold` hold no session once it has ended the session, by its 204 or
 * on its way, where it ends as `answered` (STARTUP-007), and otherwise calls `failed`, and shows
 * the toast of its failure (SIGN_IN-022).
 */
export function signOut(hold: (session: null) => void, failed: () => void): void {
  send({ operation: 'DELETE /v1/users/me/sessions/current' }).then(
    () => hold(null),
    (failure: SendFailure) => {
      if (failure.kind === 'answered') {
        hold(null);
        return;
      }
      failed();
      toastFailure(say.couldntSignOut, failure);
    },
  );
}

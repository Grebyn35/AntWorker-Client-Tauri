// The screens before the app as the window's composition file draws them, in the start, beside the
// dialog that proves who the person is and the region of the toasts, on a stand-in for the shell, which
// the window tests of `sign_in`'s screens draw.

import { ChangeEmail } from '../../src/profile';
import { Toasts } from '../../src/shell';
import {
  AcceptTerms,
  ConfirmItsYou,
  SetUpAuthenticator,
  SignIn,
  useSessionsAddress,
  VerifyEmail,
} from '../../src/sign_in';
import { useCapabilities, useSession } from '../../src/startup';
import { type Reply, type SessionReply, shellTakingLines } from './shell';
import { Next, read, startedOn } from './start';

/**
 * What the start draws once it has read, as the window's composition file draws it: Sign in, while the
 * window holds no session or one that ended, and otherwise Set up authenticator, with Verify your email
 * where the account owes the proof of the address that it names and the capabilities have `email` on, and
 * Accept terms where it owes their acceptance and neither the proof nor the setup while the capabilities
 * name terms, beside what `Next` shows of the session but where Verify your email is given.
 */
function Screens() {
  const held = useSession();
  const { features, terms_of_service: terms } = useCapabilities();
  const [address, learn] = useSessionsAddress();
  if (held.kind !== 'signed_in') {
    return <SignIn key={held.kind} address={address} />;
  }
  const { email_to_verify: email, email_verification_required: owed } = held.session;
  const setup = held.session.second_factor_setup_required;
  const acceptance = held.session.terms_acceptance_due && !owed && !setup && terms !== null;
  const proof =
    owed && email !== null && features.email ? (
      <VerifyEmail email={email} changeEmail={ChangeEmail} onChanged={learn} />
    ) : null;
  return (
    <>
      <SetUpAuthenticator owed={setup && !owed} next={proof ?? (acceptance ? <AcceptTerms /> : null)} />
      {proof === null ? <Next /> : null}
    </>
  );
}

/**
 * Draws the start, with the screens and Confirm it's you once it has read, and the region of the
 * toasts, on a stand-in for the shell that answers each read of the capabilities with the next of
 * `reads`, and each ask for the session with the next of `sessions`.
 */
export function screensShown(sessions: SessionReply[], reads: Reply[] = [read()]) {
  return startedOn(
    shellTakingLines(),
    reads,
    sessions,
    <>
      <Screens />
      <ConfirmItsYou />
      <Toasts />
    </>,
  );
}

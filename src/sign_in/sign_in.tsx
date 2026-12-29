// The screens that the window's composition file shows while the window holds no session, or one that
// ended: the sign-in's form, the two-step code of an account with an authenticator app, Create account,
// Forgot password and Reset password.

import { useState } from 'react';
import { useWait } from '../shell';
import { useCapabilities, useHoldSession, useSession } from '../startup';
import { CreateAccount } from './create_account';
import { ForgotPassword } from './forgot_password';
import { PasswordForm } from './password';
import { ResetPassword } from './reset_password';
import { SecondFactor } from './second_factor';

/** Which of the screens shows. */
type Step =
  | { readonly kind: 'form'; readonly tookTooLong: boolean }
  /** The code of the challenge that the form's sign-in answered. */
  | { readonly kind: 'code'; readonly challenge: string }
  | { readonly kind: 'create' }
  | { readonly kind: 'forgot' }
  /** The new password of the account that uses `email`, to which the code went. */
  | { readonly kind: 'reset'; readonly email: string };

/** The sign-in's form, with no line of a code that took too long. */
const FORM: Step = { kind: 'form', tookTooLong: false };

/** What the sign-in takes. */
interface SignInProps {
  /** The email address that the form holds as it first shows (SIGN_IN-060). */
  readonly address: string;
}

/**
 * `Screen-03-Sign-in.dc.html`'s form, and the screens that it leads to: once the API answers it with a
 * challenge, `Screen-05-Two-step-code.dc.html`'s code, and by its links Create account, and, while the
 * deployment sends email, Forgot password and Reset password. The email address, as a field holds it,
 * and the waits of the buttons are kept from one to the other, each wait for the address that the API
 * counted. The session that an answer gives is the session that the window holds from then on
 * (STARTUP-024).
 */
export function SignIn({ address }: SignInProps) {
  const [email, setEmail] = useState(address);
  const [step, setStep] = useState<Step>(FORM);
  const hold = useHoldSession();
  const ended = useSession().kind === 'ended';
  const { features } = useCapabilities();
  const signInWait = useWait(email);
  const createWait = useWait(email);
  const forgotWait = useWait(email);
  const resetWait = useWait(step.kind === 'reset' ? step.email : '');
  const toSignIn = (): void => setStep(FORM);
  if ((step.kind === 'forgot' || step.kind === 'reset') && !features.email) {
    // The screen belongs to the feature, so it goes with it, and doesn't come back by itself (UI-04).
    toSignIn();
  }
  switch (step.kind) {
    case 'code':
      return (
        <SecondFactor
          challenge={step.challenge}
          signedIn={hold}
          back={(tookTooLong) => setStep({ kind: 'form', tookTooLong })}
        />
      );
    case 'create':
      return (
        <CreateAccount
          email={email}
          onEmail={setEmail}
          wait={createWait}
          signedIn={hold}
          toSignIn={toSignIn}
        />
      );
    case 'forgot':
      return (
        <ForgotPassword
          email={email}
          onEmail={setEmail}
          wait={forgotWait}
          codeSent={(to) => setStep({ kind: 'reset', email: to })}
          toSignIn={toSignIn}
        />
      );
    case 'reset':
      return <ResetPassword email={step.email} wait={resetWait} changed={toSignIn} toSignIn={toSignIn} />;
    case 'form':
      return (
        <PasswordForm
          email={email}
          onEmail={setEmail}
          wait={signInWait}
          why={step.tookTooLong ? 'took_too_long' : ended ? 'signed_out' : null}
          signedIn={hold}
          challenged={(challenge) => setStep({ kind: 'code', challenge })}
          toForgotPassword={features.email ? () => setStep({ kind: 'forgot' }) : null}
          toCreateAccount={() => setStep({ kind: 'create' })}
        />
      );
  }
}

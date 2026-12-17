// The sign-in, which the window's composition file shows while the window holds no session, or one
// that ended: its form, and the two-step code of an account with an authenticator app.

import { useState } from 'react';
import { useHoldSession, useSession } from '../startup';
import { PasswordForm } from './password';
import { SecondFactor } from './second_factor';

/** Where the sign-in is: its form, or the code of the challenge that the form's sign-in answered. */
type Step =
  | { readonly kind: 'form'; readonly tookTooLong: boolean }
  | { readonly kind: 'code'; readonly challenge: string };

/**
 * `Screen-03-Sign-in.dc.html`'s form, and once the API answers it with a challenge,
 * `Screen-05-Two-step-code.dc.html`'s code, with the email address, as the form's field holds it,
 * kept from one to the other. The session that either answers is the session that the window
 * holds from then on (STARTUP-024).
 */
export function SignIn() {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'form', tookTooLong: false });
  const hold = useHoldSession();
  const ended = useSession().kind === 'ended';
  if (step.kind === 'code') {
    return (
      <SecondFactor
        challenge={step.challenge}
        signedIn={hold}
        back={(tookTooLong) => setStep({ kind: 'form', tookTooLong })}
      />
    );
  }
  const why = step.tookTooLong ? 'took_too_long' : ended ? 'signed_out' : null;
  return (
    <PasswordForm
      email={email}
      onEmail={setEmail}
      why={why}
      signedIn={hold}
      challenged={(challenge) => setStep({ kind: 'code', challenge })}
    />
  );
}

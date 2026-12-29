// The screens that the window's composition file shows while the window holds no session, or one that
// ended: the sign-in's form, the two-step code of an account with an authenticator app, Create account,
// Forgot password, Reset password, and the wait for a provider's page.

import { useState } from 'react';
import { useWait } from '../shell';
import { useCapabilities, useHoldSession, useSession } from '../startup';
import { CreateAccount } from './create_account';
import { forgetTheRegistration } from './first_code';
import { ForgotPassword } from './forgot_password';
import { useOnceShown } from './once_shown';
import { PasswordForm } from './password';
import { useProviderSignIn } from './provider_sign_in';
import { ResetPassword } from './reset_password';
import { SecondFactor } from './second_factor';
import { ThroughProvider } from './through_provider';
import { say } from './words';

/** Which of the screens shows. */
type Step =
  /** The sign-in's form, with the line under its title that says why the person is back, where one does. */
  | { readonly kind: 'form'; readonly why: 'took_too_long' | { readonly inUseThrough: string } | null }
  /** The code of the challenge that a sign-in answered. */
  | { readonly kind: 'code'; readonly challenge: string }
  | { readonly kind: 'create' }
  | { readonly kind: 'forgot' }
  /** The new password of the account that uses `email`, to which the code went. */
  | { readonly kind: 'reset'; readonly email: string };

/** The sign-in's form, with no line that says why the person is back. */
const FORM: Step = { kind: 'form', why: null };

/** What the sign-in takes. */
interface SignInProps {
  /** The email address that the form holds as it first shows (SIGN_IN-060). */
  readonly address: string;
}

/** Which of the screens shows, what each keeps for the others, and the sign-in through a provider. */
function useSteps(address: string) {
  const [email, setEmail] = useState(address);
  const [step, setStep] = useState<Step>(FORM);
  const [termsChanged, setTermsChanged] = useState(false);
  const hold = useHoldSession();
  const signIn = useWait(email);
  const create = useWait(email);
  const forgot = useWait(email);
  const reset = useWait(email);
  const provider = useProviderSignIn({
    signedIn: hold,
    challenged: (challenge) => go({ kind: 'code', challenge }),
    inUse: (inUseThrough) => go({ kind: 'form', why: { inUseThrough } }),
    termsChanged: () => setTermsChanged(true),
  });
  const show = (to: Step): void => {
    setStep(to);
    if (to.kind !== step.kind) {
      setTermsChanged(false);
    }
  };
  const go = (to: Step): void => {
    show(to);
    provider.forget();
  };
  const giveUp = (): void => {
    if (step.kind !== 'form') {
      show(FORM);
    }
    // The button that the person pressed takes focus again, so this forgets nothing of the provider.
    provider.giveUp();
  };
  return {
    step,
    go,
    toSignIn: () => go(FORM),
    hold,
    email,
    setEmail,
    waits: { signIn, create, forgot, reset },
    provider,
    giveUp,
    termsChanged,
    onTermsChanged: () => setTermsChanged(true),
  };
}

/**
 * `Screen-03-Sign-in.dc.html`'s form, and the screens that it leads to: once the API answers it with a
 * challenge, `Screen-05-Two-step-code.dc.html`'s code, by its links Create account, and, while the
 * deployment sends email, Forgot password and Reset password, and by the button of a provider the wait for
 * its page, in the place of the form that holds the button. The email address, as a field holds it, and
 * the waits of the buttons of the four forms are kept from one to the other, each for the address that the API
 * counted, and so is the providers' one wait.
 * The session that an answer gives is the session that the window holds from then on (STARTUP-024).
 */
export function SignIn({ address }: SignInProps) {
  const steps = useSteps(address);
  useOnceShown(forgetTheRegistration);
  const { step, go, toSignIn, hold, email, setEmail, waits, provider, termsChanged } = steps;
  const ended = useSession().kind === 'ended';
  const { features } = useCapabilities();
  if ((step.kind === 'forgot' || step.kind === 'reset') && !features.email) {
    // The screen belongs to the feature, so it goes with it, and doesn't come back by itself (UI-04).
    toSignIn();
  }
  if (provider.through !== null) {
    return (
      <ThroughProvider
        title={step.kind === 'create' ? say.createAccount : say.signIn}
        provider={provider.through}
        isBack={provider.isBack}
        giveUp={steps.giveUp}
      />
    );
  }
  switch (step.kind) {
    case 'code':
      return (
        <SecondFactor
          challenge={step.challenge}
          signedIn={hold}
          back={(tookTooLong) => go({ kind: 'form', why: tookTooLong ? 'took_too_long' : null })}
        />
      );
    case 'create':
      return (
        <CreateAccount
          email={email}
          onEmail={setEmail}
          wait={waits.create}
          signedIn={hold}
          toSignIn={toSignIn}
          providers={provider.providers}
          termsChanged={termsChanged}
          onTermsChanged={steps.onTermsChanged}
        />
      );
    case 'forgot':
      return (
        <ForgotPassword
          email={email}
          onEmail={setEmail}
          wait={waits.forgot}
          codeSent={(to) => go({ kind: 'reset', email: to })}
          toSignIn={toSignIn}
        />
      );
    case 'reset':
      return <ResetPassword email={step.email} wait={waits.reset} changed={toSignIn} toSignIn={toSignIn} />;
    case 'form':
      return (
        <PasswordForm
          email={email}
          onEmail={setEmail}
          wait={waits.signIn}
          why={step.why ?? (ended ? 'signed_out' : null)}
          signedIn={hold}
          challenged={(challenge) => go({ kind: 'code', challenge })}
          toForgotPassword={features.email ? () => go({ kind: 'forgot' }) : null}
          toCreateAccount={() => go({ kind: 'create' })}
          providers={provider.providers}
          termsChanged={termsChanged}
        />
      );
  }
}

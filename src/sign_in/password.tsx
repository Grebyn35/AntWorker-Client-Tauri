// `Screen-03-Sign-in.dc.html`: the form that signs in with an email address and a password,
// `POST /v1/sessions`, and what it shows of each answer.

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Button, Link } from '../components';
import type { Session } from '../contract';
import {
  namesField,
  Panel,
  refusedAs,
  type SendFailure,
  send,
  toastFailure,
  useLostFocus,
  WaitLine,
} from '../shell';
import { useCapabilities } from '../startup';
import { EmailField } from './email_field';
import { LineWithLink } from './line_with_link';
import { PasswordField } from './password_field';
import { Providers, type ProvidersProps } from './providers';
import { TermsLine } from './terms';
import type { Wait } from './waits';
import { say } from './words';

/** The line under the title that says why the person is here, where one does. */
type Why = 'signed_out' | 'took_too_long' | { readonly inUseThrough: string } | null;

/** The words of that line. */
function whyWords(why: Exclude<Why, null>): string {
  if (typeof why === 'object') {
    return say.addressInUseThrough(why.inUseThrough);
  }
  return why === 'signed_out' ? say.signedOut : say.tookTooLong;
}

/** What the API refused of the form: its email address and its password, by their fields' errors, or both together. */
interface Refused {
  readonly email: string | null;
  readonly password: string | null;
  /** Whether the API refused the two together, as `auth.invalid_credentials` does. */
  readonly together: boolean;
}

/** Nothing refused. */
const NONE: Refused = { email: null, password: null, together: false };

/**
 * What the form shows of `failure` (SIGN_IN-005): of `auth.invalid_credentials`, the two fields
 * refused together, and of `request.invalid_fields`, each field of the form that its field errors
 * name. `null` for any other failure, and for field errors that name no field of the form.
 */
function refusedFields(failure: SendFailure): Refused | null {
  if (refusedAs(failure, 'auth.invalid_credentials')) {
    return { email: null, password: say.wrongEmailOrPassword, together: true };
  }
  const email = namesField(failure, '/email') ? say.validEmail : null;
  const password = namesField(failure, '/password') ? say.yourPassword : null;
  return email === null && password === null ? null : { email, password, together: false };
}

/** What the form takes: the email address and the wait, which the sign-in keeps, what it does with each answer, and where its links go. */
interface PasswordFormProps {
  readonly email: string;
  readonly onEmail: (email: string) => void;
  /** The wait of the button for the address that the field holds (SIGN_IN-006). */
  readonly wait: Wait;
  readonly why: Why;
  /** Holds the session that the API answered (STARTUP-024). */
  readonly signedIn: (session: Session) => void;
  /** Asks for the code of the account's second factor, of `challenge`. */
  readonly challenged: (challenge: string) => void;
  /** Goes to Forgot password, or `null` while the deployment sends no email (SIGN_IN-058). */
  readonly toForgotPassword: (() => void) | null;
  /** Goes to Create account (SIGN_IN-059). */
  readonly toCreateAccount: () => void;
  /** The buttons of the providers (SIGN_IN-078). */
  readonly providers: ProvidersProps;
  /** Whether the terms of service changed since the form showed (SIGN_IN-083). */
  readonly termsChanged: boolean;
}

/**
 * The sign-in's form, whose button sends `POST /v1/sessions` with the email address and the
 * password, and shows what the API answered: the session, which the window then holds, the
 * challenge of the second factor, or what the API refused, beside its field, under the button, or
 * in a toast (SIGN_IN-001 to SIGN_IN-007), with the line under its title that `why` names
 * (SIGN_IN-014), and the links to Forgot password and Create account.
 */
export function PasswordForm({
  email,
  onEmail,
  wait,
  why,
  signedIn,
  challenged,
  toForgotPassword,
  toCreateAccount,
  providers,
  termsChanged,
}: PasswordFormProps) {
  const terms = useCapabilities().terms_of_service;
  const [password, setPassword] = useState('');
  const [working, setWorking] = useState(false);
  const [refused, setRefused] = useState(NONE);
  const [until, waitOn] = wait;
  const emailField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  // Each refusal of a field moves focus to the first field that it refused: a new object for each,
  // so that a second refusal of the same field moves it too.
  const [focusOn, setFocusOn] = useState<{ readonly field: 'email' | 'password' } | null>(null);
  useEffect(() => {
    if (focusOn !== null) {
      (focusOn.field === 'email' ? emailField : passwordField).current?.focus();
    }
  }, [focusOn]);

  // The button of a provider can go while it holds focus, as once the capabilities list the provider no more.
  const focus = useLostFocus(() => (email === '' ? emailField : passwordField).current?.focus());

  const answered = (failure: SendFailure): void => {
    setWorking(false);
    const fields = refusedFields(failure);
    if (fields !== null) {
      setRefused(fields);
      setPassword('');
      setFocusOn({ field: fields.email !== null || fields.together ? 'email' : 'password' });
    } else if (waitOn(failure)) {
      setPassword('');
    } else {
      toastFailure(say.couldntSignIn, failure);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    // Whether a webview sends the form at Enter in a field while its button works or waits is the
    // webview's: the form sends nothing then all the same.
    if (working || until !== null) {
      return;
    }
    setWorking(true);
    setRefused(NONE);
    send({ operation: 'POST /v1/sessions', body: { email, password } }).then((answer) => {
      if (answer.status === 201) {
        signedIn(answer.body);
      } else if (answer.body.challenge === undefined) {
        // This client carries no cookie, in which the challenge would come in its place.
        setWorking(false);
        toastFailure(say.couldntSignIn, { kind: 'undocumented' });
      } else {
        challenged(answer.body.challenge);
      }
    }, answered);
  };

  return (
    <Panel>
      <div className="flex flex-col gap-2">
        <h1 className="type-title">{say.signIn}</h1>
        {why === null ? null : (
          // The line appears by itself, so a screen reader hears it as an alert (UI-10).
          <p role="alert" className="type-body text-ink-2">
            {whyWords(why)}
          </p>
        )}
      </div>
      {/* The screen checks nothing that the person typed before it sends it, as UI-05 says. */}
      <form className="flex flex-col gap-5" noValidate onSubmit={submit}>
        <div className="flex flex-col gap-3.5">
          <EmailField
            value={email}
            onChange={onEmail}
            isWaiting={working}
            error={refused.email}
            isInvalid={refused.together}
            // Focus starts on the first empty field (`Desk-02-Keyboard.dc.html`).
            autoFocus={email === ''}
            inputRef={emailField}
          />
          <PasswordField
            kind="held"
            value={password}
            onChange={setPassword}
            isWaiting={working}
            error={refused.password}
            autoFocus={email !== ''}
            inputRef={passwordField}
          />
          {toForgotPassword === null ? null : (
            <div className="flex justify-end">
              <Link isDisabled={working} onPress={toForgotPassword}>
                {say.forgotPassword}
              </Link>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Button type="submit" variant="primary" isPending={working} isWaiting={until !== null}>
            {working ? say.signingIn : say.signIn}
          </Button>
          {until === null ? null : <WaitLine until={until} words={say.tooManyTries} />}
        </div>
      </form>
      <Providers {...providers} focus={focus} isDisabled={working} />
      {terms === null || providers.providers.length === 0 ? null : (
        <TermsLine
          line={termsChanged ? say.termsChangedForProvider : say.providerAccepts}
          isStatus={termsChanged}
          isStrong={termsChanged}
          isDisabled={working}
        />
      )}
      <p className="type-body m-0 text-ink-2">
        <LineWithLink
          line={say.newHere}
          link={
            <Link isDisabled={working} onPress={toCreateAccount}>
              {say.createAccount}
            </Link>
          }
        />
      </p>
    </Panel>
  );
}

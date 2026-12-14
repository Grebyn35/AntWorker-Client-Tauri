// `Screen-03-Sign-in.dc.html`: the form that signs in with an email address and a password,
// `POST /v1/sessions`, and what it shows of each answer.

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Button, FieldError, Icons, InputGroup, Label, TextField, Tooltip } from '../components';
import type { Session } from '../contract';
import { type SendFailure, send, toastFailure } from '../shell';
import { Panel, useWait, WaitLine } from './panel';
import { say } from './words';

/** The line under the title that says why the person is here, where one does. */
export type Why = 'signed_out' | 'took_too_long' | null;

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
 * What the form shows of `failure`, a refusal of the fields that the API names in its field
 * errors, where it names a field of the form, and `null` otherwise.
 */
function refusedFields(failure: SendFailure): Refused | null {
  if (failure.kind !== 'refusal') {
    return null;
  }
  if (failure.code === 'auth.invalid_credentials') {
    return { email: null, password: say.wrongEmailOrPassword, together: true };
  }
  const fields =
    failure.code === 'request.invalid_fields' ? (failure.errors ?? []).map((error) => error.field) : [];
  const email = fields.includes('/email') ? say.validEmail : null;
  const password = fields.includes('/password') ? say.yourPassword : null;
  return email === null && password === null ? null : { email, password, together: false };
}

/** What the form takes: the email address, which the sign-in keeps, and what it does with each answer. */
export interface PasswordFormProps {
  readonly email: string;
  readonly onEmail: (email: string) => void;
  readonly why: Why;
  /** Holds the session that the API answered (STARTUP-024). */
  readonly signedIn: (session: Session) => void;
  /** Asks for the code of the account's second factor, of `challenge`. */
  readonly challenged: (challenge: string) => void;
}

/**
 * The sign-in's form, whose button sends `POST /v1/sessions` with the email address and the
 * password, and shows what the API answered: the session, which the window then holds, the
 * challenge of the second factor, or what the API refused, beside its field, under the button, or
 * in a toast (SIGN_IN-001 to SIGN_IN-007), with the line under its title that `why` names
 * (SIGN_IN-014).
 */
export function PasswordForm({ email, onEmail, why, signedIn, challenged }: PasswordFormProps) {
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [working, setWorking] = useState(false);
  const [refused, setRefused] = useState(NONE);
  const [until, waitOn] = useWait();
  const emailField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  // Each refusal of a field moves focus to the first field that it refused, once the fields take
  // focus again: a new object for each, so that a second refusal of the same field moves it too.
  const [focusOn, setFocusOn] = useState<{ readonly field: 'email' | 'password' } | null>(null);
  useEffect(() => {
    if (focusOn !== null) {
      (focusOn.field === 'email' ? emailField : passwordField).current?.focus();
    }
  }, [focusOn]);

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
          <p className="type-body text-ink-2">{why === 'signed_out' ? say.signedOut : say.tookTooLong}</p>
        )}
      </div>
      {/* The screen checks nothing that the person typed before it sends it, as UI-05 says. */}
      <form className="flex flex-col gap-5" noValidate onSubmit={submit}>
        <div className="flex flex-col gap-3.5">
          <TextField
            name="email"
            type="email"
            value={email}
            onChange={onEmail}
            isDisabled={working}
            isInvalid={refused.email !== null || refused.together}
            validationBehavior="aria"
            // Focus starts on the first empty field (`Desk-02-Keyboard.dc.html`).
            autoFocus={email === ''}
          >
            <Label>{say.email}</Label>
            <InputGroup>
              <InputGroup.Input ref={emailField} placeholder={say.emailExample} />
            </InputGroup>
            {refused.email === null ? null : <FieldError>{refused.email}</FieldError>}
          </TextField>
          <TextField
            name="password"
            type={shown ? 'text' : 'password'}
            value={password}
            onChange={setPassword}
            isDisabled={working}
            isInvalid={refused.password !== null}
            validationBehavior="aria"
            autoFocus={email !== ''}
          >
            <Label>{say.password}</Label>
            <InputGroup>
              <InputGroup.Input
                ref={passwordField}
                // The password goes on no clipboard, also while it shows (V3.4.3).
                onCopy={(copied) => copied.preventDefault()}
                onCut={(cut) => cut.preventDefault()}
              />
              <InputGroup.Suffix>
                <Tooltip>
                  <Button
                    variant="quiet"
                    size="sm"
                    aria-label={say.showPassword}
                    aria-pressed={shown}
                    isDisabled={working}
                    onPress={() => setShown(!shown)}
                  >
                    <Icons.Eye />
                  </Button>
                  <Tooltip.Content>{say.showPassword}</Tooltip.Content>
                </Tooltip>
              </InputGroup.Suffix>
            </InputGroup>
            {refused.password === null ? null : <FieldError>{refused.password}</FieldError>}
          </TextField>
        </div>
        <div className="flex flex-col gap-2">
          <Button type="submit" variant="primary" isPending={working} isDisabled={until !== null}>
            {working ? say.signingIn : say.signIn}
          </Button>
          {until === null ? null : <WaitLine until={until} />}
        </div>
      </form>
    </Panel>
  );
}

// `Screen-04-Create-account.dc.html`: the form that creates an account from a name, an email address
// and a password, `POST /v1/users`, and what it shows of each answer.

import { type FormEvent, useRef, useState } from 'react';
import { Button, FieldError, Input, Label, Link, TextField } from '../components';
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
import { useCapabilities, useReadCapabilitiesAgain } from '../startup';
import { EmailField } from './email_field';
import { registeredWith } from './first_code';
import { LineWithLink } from './line_with_link';
import { PasswordField } from './password_field';
import { Providers, type ProvidersProps } from './providers';
import { refusedPassword } from './refusals';
import { TermsLine } from './terms';
import type { Wait } from './waits';
import { say } from './words';

/** What the API refused of each field of the form, by the line that says why, or `null`. */
interface Refused {
  readonly name: string | null;
  readonly email: string | null;
  readonly password: string | null;
}

/** Nothing refused. */
const NONE: Refused = { name: null, email: null, password: null };

/** What the form shows beside its fields of `failure`, whose request sent `password` (SIGN_IN-064), or `null` where it names none. */
function refusedFields(failure: SendFailure, password: string): Refused | null {
  const refused: Refused = {
    name: namesField(failure, '/name') ? say.nameOfLength : null,
    email: refusedAs(failure, 'auth.email_in_use')
      ? say.addressInUse
      : namesField(failure, '/email')
        ? say.validEmail
        : null,
    password: namesField(failure, '/password') ? refusedPassword(password) : null,
  };
  return (refused.name ?? refused.email ?? refused.password) ? refused : null;
}

/** What the form takes: the email address, which the sign-in keeps, the wait of the address, and what it does with each answer. */
interface CreateAccountProps {
  readonly email: string;
  readonly onEmail: (email: string) => void;
  /** The wait of the button for the address that the field holds (SIGN_IN-066). */
  readonly wait: Wait;
  /** Holds the session that the API answered (STARTUP-024). */
  readonly signedIn: (session: Session) => void;
  /** Goes back to the sign-in's form. */
  readonly toSignIn: () => void;
  /** The buttons of the providers (SIGN_IN-078). */
  readonly providers: ProvidersProps;
  /** Whether the terms of service changed since the form showed, and what says that they did (SIGN_IN-065, SIGN_IN-083). */
  readonly termsChanged: boolean;
  readonly onTermsChanged: () => void;
}

/**
 * Create account, whose button sends `POST /v1/users` with what the fields hold and the version of the
 * terms of service that the line under it names, and shows what the API answered (SIGN_IN-061 to
 * SIGN_IN-066).
 */
export function CreateAccount({
  email,
  onEmail,
  wait,
  signedIn,
  toSignIn,
  providers,
  termsChanged,
  onTermsChanged,
}: CreateAccountProps) {
  const terms = useCapabilities().terms_of_service;
  const readCapabilitiesAgain = useReadCapabilitiesAgain();
  const [until, waitOn] = wait;
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [working, setWorking] = useState(false);
  const [refused, setRefused] = useState(NONE);
  const nameField = useRef<HTMLInputElement>(null);
  const emailField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);

  // The button of a provider can go while it holds focus, as once the capabilities list the provider no more.
  const empty = name === '' ? nameField : email === '' ? emailField : passwordField;
  const focus = useLostFocus(() => empty.current?.focus());

  const answered = (failure: SendFailure): void => {
    if (refusedAs(failure, 'auth.terms_version_not_current')) {
      readCapabilitiesAgain(() => {
        setWorking(false);
        onTermsChanged();
      });
      return;
    }
    setWorking(false);
    const fields = refusedFields(failure, password);
    if (fields !== null) {
      setRefused(fields);
      const first = fields.name !== null ? nameField : fields.email !== null ? emailField : passwordField;
      first.current?.focus();
    } else if (!waitOn(failure)) {
      toastFailure(say.couldntCreateAccount, failure);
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
    const accepted = terms === null ? {} : { terms_version: terms.version };
    send({ operation: 'POST /v1/users', body: { name, email, password, ...accepted } }).then((answer) => {
      registeredWith(answer.body);
      signedIn(answer.body);
    }, answered);
  };

  return (
    <Panel>
      <h1 className="type-title">{say.createAccount}</h1>
      {/* The screen checks nothing that the person typed before it sends it, as UI-05 says. */}
      <form className="flex flex-col gap-5" noValidate onSubmit={submit}>
        <div className="flex flex-col gap-3.5">
          <TextField
            name="name"
            purpose="name"
            value={name}
            onChange={setName}
            isWaiting={working}
            isInvalid={refused.name !== null}
            validationBehavior="aria"
            // A provider's button that was pressed takes focus from it, where it still shows (SIGN_IN-085).
            autoFocus
          >
            <Label>{say.name}</Label>
            <Input ref={nameField} placeholder={say.nameExample} />
            {refused.name === null ? null : <FieldError>{refused.name}</FieldError>}
          </TextField>
          <EmailField
            value={email}
            onChange={onEmail}
            isWaiting={working}
            error={refused.email}
            autoFocus={false}
            inputRef={emailField}
          />
          <PasswordField
            chosen="password"
            value={password}
            onChange={setPassword}
            isWaiting={working}
            error={refused.password}
            autoFocus={false}
            inputRef={passwordField}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Button type="submit" variant="primary" isPending={working} isWaiting={until !== null}>
            {working ? say.creatingAccount : say.createAccount}
          </Button>
          {until === null ? null : <WaitLine until={until} words={say.tooManyTries} />}
        </div>
      </form>
      <Providers {...providers} focus={focus} isDisabled={working} />
      {terms === null ? null : (
        <TermsLine
          line={termsChanged ? say.termsChangedMeanwhile : say.creatingAccepts}
          isStatus={termsChanged}
          isStrong={termsChanged}
          isDisabled={working}
        />
      )}
      <p className="type-body m-0 text-ink-2">
        <LineWithLink
          line={say.haveAccount}
          link={
            <Link isDisabled={working} onPress={toSignIn}>
              {say.signIn}
            </Link>
          }
        />
      </p>
    </Panel>
  );
}

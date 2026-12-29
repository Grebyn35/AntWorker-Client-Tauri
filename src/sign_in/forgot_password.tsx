// `Screen-06-Forgot-password.dc.html`: the form that asks for a code that resets the password of the
// account that uses an email address, `POST /v1/password-resets`.

import { type FormEvent, useRef, useState } from 'react';
import { Button, Link } from '../components';
import { Panel, type SendFailure, send, toastFailure, WaitLine } from '../shell';
import { EmailField } from './email_field';
import { names } from './refusals';
import type { Wait } from './waits';
import { say } from './words';

/** What the form takes: the email address, which the sign-in keeps, the wait of the address, and where it goes. */
interface ForgotPasswordProps {
  readonly email: string;
  readonly onEmail: (email: string) => void;
  /** The wait of the button for the address that the field holds (SIGN_IN-069). */
  readonly wait: Wait;
  /** Goes on to Reset password, once the API has taken the request for `email`. */
  readonly codeSent: (email: string) => void;
  /** Goes back to the sign-in's form. */
  readonly toSignIn: () => void;
}

/**
 * Forgot password, whose button `Send code` sends `POST /v1/password-resets` with the address, and
 * which goes on to Reset password whatever the address is (SIGN_IN-067 to SIGN_IN-069).
 */
export function ForgotPassword({ email, onEmail, wait, codeSent, toSignIn }: ForgotPasswordProps) {
  const [until, waitOn] = wait;
  const [working, setWorking] = useState(false);
  const [refused, setRefused] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    // Whether a webview sends the form at Enter in a field while its button works or waits is the
    // webview's: the form sends nothing then all the same.
    if (working || until !== null) {
      return;
    }
    setWorking(true);
    setRefused(false);
    send({ operation: 'POST /v1/password-resets', body: { email } }).then(
      () => codeSent(email),
      (failure: SendFailure) => {
        setWorking(false);
        if (names(failure, '/email')) {
          setRefused(true);
          field.current?.focus();
        } else if (!waitOn(failure)) {
          toastFailure(say.couldntSendCode, failure);
        }
      },
    );
  };

  return (
    <Panel>
      <h1 className="type-title">{say.forgotPasswordTitle}</h1>
      <p className="type-body m-0 text-ink-2">{say.codeToReset}</p>
      {/* The screen checks nothing that the person typed before it sends it, as UI-05 says. */}
      <form className="flex flex-col gap-5" noValidate onSubmit={submit}>
        <EmailField
          value={email}
          onChange={onEmail}
          isWaiting={working}
          error={refused ? say.validEmail : null}
          autoFocus
          inputRef={field}
        />
        <div className="flex flex-col gap-2">
          <Button type="submit" variant="primary" isPending={working} isWaiting={until !== null}>
            {say.sendCode}
          </Button>
          {until === null ? null : <WaitLine until={until} words={say.tooManyTries} />}
        </div>
      </form>
      <div>
        <Link isDisabled={working} onPress={toSignIn}>
          {say.backToSignIn}
        </Link>
      </div>
    </Panel>
  );
}

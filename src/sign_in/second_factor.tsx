// `Screen-05-Two-step-code.dc.html`: the code of the account's authenticator app, or one of its
// recovery codes, which completes a sign-in that the API answered with a challenge,
// `POST /v1/sessions/second-factor`.

import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Button, FieldError, Input, InputOTP, Label, Link, TextField } from '../components';
import type { Session } from '../contract';
import { type SendFailure, send, toastFailure } from '../shell';
import { Panel, useWait, WaitLine } from './panel';
import { say } from './words';

/** What the code is: the authenticator app's, or one of the recovery codes. */
type Kind = 'app' | 'recovery';

/** The field of `kind`, by its JSON Pointer in the request's body. */
const FIELD: Readonly<Record<Kind, string>> = { app: '/code', recovery: '/recovery_code' };

/** What the screen takes: the challenge that the sign-in answered, and what it does with each answer. */
export interface SecondFactorProps {
  readonly challenge: string;
  /** Holds the session that the API answered (STARTUP-024). */
  readonly signedIn: (session: Session) => void;
  /** Goes back to the sign-in's form, with the line that says that the code took too long where `tookTooLong`. */
  readonly back: (tookTooLong: boolean) => void;
}

/**
 * The two-step code, whose button `Verify` sends `POST /v1/sessions/second-factor` with the
 * challenge and the code that the person typed, and shows what the API answered (SIGN_IN-008 to
 * SIGN_IN-013).
 */
export function SecondFactor({ challenge, signedIn, back }: SecondFactorProps) {
  const [kind, setKind] = useState<Kind>('app');
  const [code, setCode] = useState('');
  const [working, setWorking] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [until, waitOn] = useWait();
  const field = useRef<HTMLInputElement>(null);
  const lineId = useId();
  const errorId = useId();
  // Focus is on the code's field when the screen shows, when the kind of code changes, and after a
  // wrong code: a new object for each, so that each moves it.
  const [focusAt, setFocusAt] = useState({});
  useEffect(() => {
    if (focusAt) {
      field.current?.focus();
    }
  }, [focusAt]);

  const answered = (failure: SendFailure): void => {
    setWorking(false);
    if (failure.kind !== 'refusal') {
      toastFailure(say.couldntVerify, failure);
    } else if (failure.code === 'auth.invalid_challenge') {
      back(true);
    } else if (
      failure.code === 'auth.invalid_second_factor' ||
      (failure.code === 'request.invalid_fields' &&
        (failure.errors ?? []).some((error) => error.field === FIELD[kind]))
    ) {
      setWrong(true);
      setCode('');
      setFocusAt({});
    } else if (!waitOn(failure)) {
      toastFailure(say.couldntVerify, failure);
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
    setWrong(false);
    const body = kind === 'app' ? { challenge, code } : { challenge, recovery_code: code };
    send({ operation: 'POST /v1/sessions/second-factor', body }).then(
      (answer) => signedIn(answer.body),
      answered,
    );
  };
  const switchTo = (next: Kind): void => {
    setKind(next);
    setCode('');
    setWrong(false);
    setFocusAt({});
  };

  return (
    <Panel>
      <div className="flex flex-col gap-2">
        <h1 className="type-title">{say.twoStep}</h1>
        <p id={lineId} className="type-body text-ink-2">
          {kind === 'app' ? say.enterAppCode : say.enterRecoveryCode}
        </p>
      </div>
      <form className="flex flex-col gap-5" noValidate onSubmit={submit}>
        {kind === 'app' ? (
          <div className="flex flex-col gap-2">
            <InputOTP
              ref={field}
              maxLength={6}
              value={code}
              onChange={setCode}
              isDisabled={working}
              isInvalid={wrong}
              aria-labelledby={lineId}
              // HeroUI marks the boxes invalid for the eye alone: a screen reader hears the field so,
              // with the line that says why.
              aria-invalid={wrong}
              aria-describedby={wrong ? errorId : undefined}
            >
              <InputOTP.Group>
                <InputOTP.Slot index={0} />
                <InputOTP.Slot index={1} />
                <InputOTP.Slot index={2} />
              </InputOTP.Group>
              <InputOTP.Separator />
              <InputOTP.Group>
                <InputOTP.Slot index={3} />
                <InputOTP.Slot index={4} />
                <InputOTP.Slot index={5} />
              </InputOTP.Group>
            </InputOTP>
            {wrong ? (
              <p id={errorId} role="alert" className="type-meta text-red">
                {say.wrongAppCode}
              </p>
            ) : null}
          </div>
        ) : (
          <TextField
            name="recovery_code"
            value={code}
            onChange={setCode}
            isDisabled={working}
            isInvalid={wrong}
            validationBehavior="aria"
          >
            <Label>{say.recoveryCode}</Label>
            <Input ref={field} placeholder={say.recoveryCodeForm} />
            {wrong ? <FieldError>{say.wrongRecoveryCode}</FieldError> : null}
          </TextField>
        )}
        <div className="flex flex-col gap-2">
          <Button type="submit" variant="primary" isPending={working} isDisabled={until !== null}>
            {say.verify}
          </Button>
          {until === null ? null : <WaitLine until={until} />}
        </div>
      </form>
      <div className="flex flex-col items-start gap-2">
        <Link onPress={() => switchTo(kind === 'app' ? 'recovery' : 'app')}>
          {kind === 'app' ? say.useRecoveryCode : say.useApp}
        </Link>
        <Link onPress={() => back(false)}>{say.backToSignIn}</Link>
      </div>
    </Panel>
  );
}

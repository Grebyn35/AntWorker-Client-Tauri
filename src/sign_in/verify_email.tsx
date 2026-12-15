// `Screen-08-Verify-email.dc.html`: the proof of the account's email address with the 6-digit code
// of an email to it, `POST /v1/users/me/email/verification/confirm`, a new code, which
// `POST /v1/users/me/email/verification` sends, and the sign-out, `DELETE /v1/users/me/sessions/current`.

import { type FormEvent, type Ref, useEffect, useId, useRef, useState } from 'react';
import { Button, InputOTP, Link } from '../components';
import { type SendFailure, send, toastDone, toastFailure } from '../shell';
import { useHoldSession, useReadSessionAgain } from '../startup';
import { Panel, useWait, WaitLine } from './panel';
import { say } from './words';

/** The request of the screen that is under way, by the control that sent it, or `null` while none is. */
type Working = 'verify' | 'send' | 'sign_out' | null;

/** Why the API refused the code that was typed, or `null` while it refused none. */
type Refused = 'wrong' | 'expired' | null;

/** Why the API refused the code of `failure`, where it refused the code that was typed, and `null` otherwise. */
function refusedCode(failure: SendFailure): Refused {
  if (failure.kind !== 'refusal') {
    return null;
  }
  if (failure.code === 'auth.code_expired') {
    return 'expired';
  }
  const named =
    failure.code === 'request.invalid_fields' &&
    (failure.errors ?? []).some((error) => error.field === '/code');
  return failure.code === 'auth.wrong_code' || named ? 'wrong' : null;
}

/** Whether `failure` says that the address is proven already, as where the session that the window holds is old. */
const provenAlready = (failure: SendFailure): boolean =>
  failure.kind === 'refusal' && failure.code === 'auth.email_already_verified';

/**
 * Sends the sign-out, and has `hold` hold no session once it has ended the session, by its 204 or
 * on its way, where it ends as `answered` (STARTUP-007), and otherwise calls `failed`, and shows
 * the toast of its failure (SIGN_IN-022).
 */
function signOut(hold: (session: null) => void, failed: () => void): void {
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

/** What the code boxes take: the code, the line that names them, and why the API refused the last code. */
interface CodeBoxesProps {
  readonly code: string;
  readonly onCode: (code: string) => void;
  readonly isDisabled: boolean;
  readonly refused: Refused;
  /** The ID of the line that names the boxes. */
  readonly labelledBy: string;
  readonly field: Ref<HTMLInputElement>;
}

/**
 * The six code boxes, and the line under them, as an alert, that says why the API refused the
 * last code, which the boxes point to (SIGN_IN-017).
 */
function CodeBoxes({ code, onCode, isDisabled, refused, labelledBy, field }: CodeBoxesProps) {
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <InputOTP
        ref={field}
        maxLength={6}
        value={code}
        onChange={onCode}
        isDisabled={isDisabled}
        isInvalid={refused !== null}
        aria-labelledby={labelledBy}
        // HeroUI marks the boxes invalid for the eye alone: a screen reader hears the field so,
        // with the line that says why.
        aria-invalid={refused !== null}
        aria-describedby={refused === null ? undefined : errorId}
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
      {refused === null ? null : (
        <p id={errorId} role="alert" className="type-meta text-red">
          {refused === 'wrong' ? say.wrongEmailCode : say.codeExpired}
        </p>
      )}
    </div>
  );
}

/** What the screen's two buttons take: the request under way, the wait of each, and the press of `Send a new code`. */
interface ButtonsProps {
  readonly working: Working;
  readonly verifyUntil: Date | null;
  readonly sendUntil: Date | null;
  readonly onSend: () => void;
}

/**
 * `Verify`, which sends the form, and `Send a new code`, each working while its request is under
 * way, waiting while the other's is, and waiting with its line under it after
 * `request.rate_limited` (SIGN_IN-016, SIGN_IN-018, SIGN_IN-019).
 */
function Buttons({ working, verifyUntil, sendUntil, onSend }: ButtonsProps) {
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="submit"
        variant="primary"
        isPending={working === 'verify'}
        isDisabled={verifyUntil !== null || working === 'send' || working === 'sign_out'}
      >
        {say.verify}
      </Button>
      {verifyUntil === null ? null : <WaitLine until={verifyUntil} words={say.tooManyTries} />}
      <Button
        variant="secondary"
        isPending={working === 'send'}
        isDisabled={sendUntil !== null || working === 'verify' || working === 'sign_out'}
        onPress={onSend}
      >
        {say.sendNewCode}
      </Button>
      {sendUntil === null ? null : <WaitLine until={sendUntil} words={say.tooManyCodes} />}
    </div>
  );
}

/**
 * Verify your email, of the account whose address is `email`, the session's `email_to_verify`:
 * its button `Verify` sends the code that the person typed, `Send a new code` asks for an email
 * with a new one, and `Sign out` ends the session, each showing what the API answered
 * (SIGN_IN-015 to SIGN_IN-022). The screen sends one request at a time.
 */
export function VerifyEmail({ email }: { readonly email: string }) {
  const hold = useHoldSession();
  const readAgain = useReadSessionAgain();
  const [code, setCode] = useState('');
  const [working, setWorking] = useState<Working>(null);
  const [refused, setRefused] = useState<Refused>(null);
  // The address that the last code that the screen asked for went to, which the line names.
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [verifyUntil, verifyWaitsOn] = useWait();
  const [sendUntil, sendWaitsOn] = useWait();
  const field = useRef<HTMLInputElement>(null);
  const lineId = useId();
  // Focus is on the code boxes when the screen shows, and after a refused code: a new object for
  // each, so that each moves it.
  const [focusAt, setFocusAt] = useState({});
  useEffect(() => {
    if (focusAt) {
      field.current?.focus();
    }
  }, [focusAt]);

  const verify = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    // Whether a webview sends the form at Enter in a field while its button works or waits is the
    // webview's: the form sends nothing then all the same.
    if (working !== null || verifyUntil !== null) {
      return;
    }
    setWorking('verify');
    setRefused(null);
    send({ operation: 'POST /v1/users/me/email/verification/confirm', body: { code } }).then(
      (answer) => {
        setWorking(null);
        hold(answer.body);
      },
      (failure: SendFailure) => {
        setWorking(null);
        const why = refusedCode(failure);
        if (why !== null) {
          setRefused(why);
          setCode('');
          setFocusAt({});
        } else if (provenAlready(failure)) {
          readAgain();
        } else if (!verifyWaitsOn(failure)) {
          toastFailure(say.couldntVerify, failure);
        }
      },
    );
  };
  const sendCode = (): void => {
    if (working !== null || sendUntil !== null) {
      return;
    }
    setWorking('send');
    send({ operation: 'POST /v1/users/me/email/verification' }).then(
      (answer) => {
        setWorking(null);
        setSentTo(answer.body.email);
        setRefused(null);
        setCode('');
        toastDone(say.newCodeSent, say.useNewestEmail);
      },
      (failure: SendFailure) => {
        setWorking(null);
        if (provenAlready(failure)) {
          readAgain();
        } else if (!sendWaitsOn(failure)) {
          toastFailure(say.couldntSendCode, failure);
        }
      },
    );
  };
  const pressSignOut = (): void => {
    if (working !== null) {
      return;
    }
    setWorking('sign_out');
    signOut(hold, () => setWorking(null));
  };

  return (
    <Panel>
      <div className="flex flex-col gap-2">
        <h1 className="type-title">{say.verifyEmail}</h1>
        <p id={lineId} className="type-body text-ink-2">
          {sentTo === null ? say.sendCodeTo(email) : say.codeSentTo(sentTo)}
        </p>
      </div>
      <form className="flex flex-col gap-5" noValidate onSubmit={verify}>
        <CodeBoxes
          code={code}
          onCode={setCode}
          isDisabled={working !== null}
          refused={refused}
          labelledBy={lineId}
          field={field}
        />
        <Buttons working={working} verifyUntil={verifyUntil} sendUntil={sendUntil} onSend={sendCode} />
      </form>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <Link className="ms-auto" isDisabled={working !== null} onPress={pressSignOut}>
          {say.signOut}
        </Link>
      </div>
    </Panel>
  );
}

// `Screen-08-Verify-email.dc.html`: the proof of the account's email address with the 6-digit code
// of an email to it, `POST /v1/users/me/email/verification/confirm`, a new code, which
// `POST /v1/users/me/email/verification` sends, the dialog that changes the address, which is
// `profile`'s, and the sign-out, `DELETE /v1/users/me/sessions/current`.

import { type ComponentType, type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Button, Link } from '../components';
import { Panel, type SendFailure, send, toastDone, toastFailure, useWait, WaitLine } from '../shell';
import { useHoldSession, useReadSessionAgain } from '../startup';
import { CodeBoxes } from './code_boxes';
import { useIsOfRegistration } from './first_code';
import { signOut } from './sign_out';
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

/** What the screen's two buttons take: the request under way, the wait of each, and the press of `Send a new code`. */
interface ButtonsProps {
  readonly working: Working;
  readonly verifyUntil: Date | null;
  readonly sendUntil: Date | null;
  readonly onSend: () => void;
}

/**
 * `Verify`, which sends the form, and `Send a new code`, each working while its request is under
 * way, disabled while the other's or `Sign out`'s is, and waiting with its line under it after
 * `request.rate_limited` (SIGN_IN-016, SIGN_IN-018, SIGN_IN-019, SIGN_IN-022).
 */
function Buttons({ working, verifyUntil, sendUntil, onSend }: ButtonsProps) {
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="submit"
        variant="primary"
        isPending={working === 'verify'}
        isWaiting={verifyUntil !== null}
        isDisabled={working === 'send' || working === 'sign_out'}
      >
        {say.verify}
      </Button>
      {verifyUntil === null ? null : <WaitLine until={verifyUntil} words={say.tooManyTries} />}
      <Button
        variant="secondary"
        isPending={working === 'send'}
        isWaiting={sendUntil !== null}
        isDisabled={working === 'verify' || working === 'sign_out'}
        onPress={onSend}
      >
        {say.sendNewCode}
      </Button>
      {sendUntil === null ? null : <WaitLine until={sendUntil} words={say.tooManyCodes} />}
    </div>
  );
}

/** What the dialog that changes the account's email address takes, which another area draws (ARCH-12). */
interface ChangeEmailProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onChanged: (email: string) => void;
}

/** What the screen takes: the session's `email_to_verify`, and the dialog that `Change email address` opens. */
interface VerifyEmailProps {
  readonly email: string;
  readonly changeEmail: ComponentType<ChangeEmailProps>;
  /** Takes the account's new address, once the dialog has changed it, which the session's answer doesn't name. */
  readonly onChanged: (email: string) => void;
}

/**
 * Verify your email, of the account whose address is `email`, the session's `email_to_verify`:
 * its button `Verify` sends the code that the person typed, `Send a new code` asks for an email
 * with a new one, `Change email address` opens the dialog `changeEmail`, and `Sign out` ends the
 * session, each showing what the API answered (SIGN_IN-015 to SIGN_IN-022, SIGN_IN-057). The screen
 * sends one request at a time.
 */
export function VerifyEmail({ email, changeEmail: ChangeEmail, onChanged }: VerifyEmailProps) {
  const hold = useHoldSession();
  const readAgain = useReadSessionAgain();
  const registered = useIsOfRegistration();
  const [code, setCode] = useState('');
  const [working, setWorking] = useState<Working>(null);
  const [refused, setRefused] = useState<Refused>(null);
  // The address that the last code went to that the screen asked for, or that the registration sent the
  // first one to, which the line names.
  const [sentTo, setSentTo] = useState<string | null>(registered ? email : null);
  const [verifyUntil, verifyWaitsOn] = useWait();
  const [sendUntil, sendWaitsOn] = useWait();
  const [changes, setChanges] = useState(false);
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
          isWaiting={working !== null}
          error={refused === null ? null : refused === 'wrong' ? say.wrongEmailCode : say.codeExpired}
          labelledBy={lineId}
          field={field}
        />
        <Buttons working={working} verifyUntil={verifyUntil} sendUntil={sendUntil} onSend={sendCode} />
      </form>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <Link isDisabled={working !== null} onPress={() => setChanges(true)}>
          {say.changeEmail}
        </Link>
        <Link
          isWaiting={working === 'sign_out'}
          isDisabled={working === 'verify' || working === 'send'}
          onPress={pressSignOut}
        >
          {say.signOut}
        </Link>
      </div>
      <ChangeEmail isOpen={changes} onClose={() => setChanges(false)} onChanged={onChanged} />
    </Panel>
  );
}

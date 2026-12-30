// The proof of who the person is by their password in Confirm it's you, with the code of the account's
// authenticator app or a recovery code once the API asks for one,
// `POST /v1/users/me/sessions/current/reauthenticate`.

import { type FormEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { Button, Modal } from '../components';
import { type SendFailure, send, useLostFocus, useWait, WaitLine } from '../shell';
import { useHoldSession } from '../startup';
import { asks } from './asks';
import { CodeField, type CodeKind } from './code_field';
import { useOnceShown } from './once_shown';
import { PasswordField } from './password_field';
import { Providers, type ProvidersProps } from './providers';
import { say } from './words';

/** The code that the proof sends beside the password: none, the authenticator app's, or a recovery code. */
type Kind = 'none' | CodeKind;

/** The field of the code of each kind but none, by its JSON Pointer in the request's body. */
const FIELD = { app: '/code', recovery: '/recovery_code' } as const;

/** What the two proofs of the dialog share: whether a request of theirs is under way, which Esc reads, and the failure that the dialog's line says. */
export interface ProofState {
  readonly working: boolean;
  readonly onWorking: (working: boolean) => void;
  /** Takes the failure of a request, of which the person can fix nothing, or `null` as the next begins. */
  readonly failed: (failure: SendFailure | null) => void;
}

/** What the API refused of the fields: the line under the password, and whether the code was wrong. */
interface Refused {
  readonly password: string | null;
  readonly code: boolean;
}

/** Nothing refused. */
const NONE: Refused = { password: null, code: false };

/**
 * What the dialog shows of `failure`, a refusal of its fields, where it is one, while the field of
 * `kind` shows: the fields that it marks, and the field of the code that then shows, which is the
 * code boxes after `auth.wrong_second_factor` where no field of a code showed (SIGN_IN-027).
 */
function refusedFields(
  failure: SendFailure,
  kind: Kind,
): { readonly refused: Refused; readonly kind: Kind } | null {
  if (failure.kind !== 'refusal') {
    return null;
  }
  if (failure.code === 'auth.wrong_password') {
    return { refused: { password: say.wrongPassword, code: false }, kind };
  }
  if (failure.code === 'auth.wrong_second_factor') {
    return { refused: { password: null, code: true }, kind: kind === 'none' ? 'app' : kind };
  }
  if (failure.code !== 'request.invalid_fields') {
    return null;
  }
  const fields = (failure.errors ?? []).map((error) => error.field);
  const password = fields.includes('/password') ? say.yourPassword : null;
  const code = kind !== 'none' && fields.includes(FIELD[kind]);
  return password === null && !code ? null : { refused: { password, code }, kind };
}

/**
 * What the form of a proof holds, and what it does: its press of `Continue`, which sends the
 * password and the code that shows, and what it shows of each answer (SIGN_IN-024 to SIGN_IN-029),
 * and its links between the kinds of code (SIGN_IN-026).
 */
export function usePasswordProof({ working, onWorking, failed }: ProofState) {
  const hold = useHoldSession();
  const [password, setPassword] = useState('');
  const [kind, setKind] = useState<Kind>('none');
  const [code, setCode] = useState('');
  const [refused, setRefused] = useState(NONE);
  const [until, waitOn] = useWait();
  const passwordField = useRef<HTMLInputElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  // Focus moves to the field that an answer names, or to the field of the code that a link shows:
  // a new object for each, so that each moves it.
  const [focusOn, setFocusOn] = useState<{ readonly field: 'password' | 'code' } | null>(null);
  useEffect(() => {
    if (focusOn !== null) {
      (focusOn.field === 'password' ? passwordField : codeField).current?.focus();
    }
  }, [focusOn]);

  const answered = (failure: SendFailure): void => {
    onWorking(false);
    const fields = refusedFields(failure, kind);
    if (failure.kind === 'refusal' && failure.code === 'auth.second_factor_required') {
      setKind(kind === 'none' ? 'app' : kind);
      setFocusOn({ field: 'code' });
    } else if (fields !== null) {
      setRefused(fields.refused);
      setKind(fields.kind);
      if (fields.refused.code) {
        setCode('');
      }
      setFocusOn({ field: fields.refused.password === null ? 'code' : 'password' });
    } else if (waitOn(failure)) {
      setPassword('');
    } else {
      failed(failure);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    // Whether a webview sends the form at Enter in a field while its button works or waits is the
    // webview's: the form sends nothing then all the same.
    if (working || until !== null) {
      return;
    }
    onWorking(true);
    setRefused(NONE);
    failed(null);
    const body =
      kind === 'none'
        ? { password }
        : kind === 'app'
          ? { password, code }
          : { password, recovery_code: code };
    const opening = asks.opening();
    send({ operation: 'POST /v1/users/me/sessions/current/reauthenticate', body }).then((answer) => {
      onWorking(false);
      asks.passed(opening, () => hold(answer.body));
    }, answered);
  };
  const switchTo = (next: CodeKind): void => {
    setKind(next);
    setCode('');
    setRefused({ ...refused, code: false });
    setFocusOn({ field: 'code' });
  };
  return {
    password,
    setPassword,
    kind,
    code,
    setCode,
    refused,
    until,
    passwordField,
    codeField,
    submit,
    switchTo,
  };
}

/** What the form takes: the proof, and what the dialog shows beside it. */
interface ByPasswordProps {
  readonly proof: ReturnType<typeof usePasswordProof>;
  readonly working: boolean;
  /** Whether the password takes focus as the form shows. */
  readonly autoFocus: boolean;
  /** Whether `Cancel` held focus before the form showed, which takes it then, once. */
  readonly cancelHeld: RefObject<boolean>;
  /** The buttons of the providers under the fields, where the account has one too (SIGN_IN-087). */
  readonly providers: ProvidersProps;
  /** The line of a failure, above the buttons. */
  readonly failure: ReactNode;
}

/** The form of the proof: its line, its fields, its line of a wait or of a failure, and its buttons. */
export function ByPassword({ proof, working, autoFocus, cancelHeld, providers, failure }: ByPasswordProps) {
  const { kind, until, passwordField } = proof;
  // A provider's button can go while it holds focus, as once the capabilities list the provider no more.
  const focus = useLostFocus(() => passwordField.current?.focus());
  const cancel = useRef<HTMLButtonElement>(null);
  // The form takes the place of still bars in a dialog that is open. A field's own `autoFocus` waits a while
  // after a screen reader's press, until the dialog has taken focus itself, and then leaves it there.
  useOnceShown(() => {
    if (cancelHeld.current) {
      cancelHeld.current = false;
      cancel.current?.focus();
    } else if (autoFocus) {
      passwordField.current?.focus();
    }
  });
  const line =
    kind === 'none'
      ? say.enterPassword
      : kind === 'app'
        ? say.enterPasswordAndAppCode
        : say.enterPasswordAndRecoveryCode;
  const isWaiting = working || until !== null;
  return (
    // The form holds the buttons, so that Enter in a field sends it, beside the code's field too, and lays
    // out nothing itself. The dialog checks nothing that the person typed before it sends it, as UI-05 says.
    <form className="contents" noValidate onSubmit={proof.submit}>
      <Modal.Body className="flex flex-col gap-4">
        <p className="type-body text-ink-2">{line}</p>
        <PasswordField
          kind="held"
          value={proof.password}
          onChange={proof.setPassword}
          isWaiting={isWaiting}
          error={proof.refused.password}
          autoFocus={false}
          inputRef={passwordField}
        />
        {kind === 'none' ? null : (
          <CodeField
            kind={kind}
            code={proof.code}
            onCode={proof.setCode}
            wrong={proof.refused.code}
            isWaiting={isWaiting}
            fieldRef={proof.codeField}
            onSwitch={proof.switchTo}
          />
        )}
        <Providers {...providers} focus={focus} isDisabled={working} />
        {until === null ? null : <WaitLine until={until} words={say.tooManyTriesYouCan} />}
        {failure}
      </Modal.Body>
      <Modal.Footer>
        <Button ref={cancel} slot="close" variant="secondary" isDisabled={working}>
          {say.cancel}
        </Button>
        <Button type="submit" variant="primary" isPending={working} isWaiting={until !== null}>
          {say.continue}
        </Button>
      </Modal.Footer>
    </form>
  );
}

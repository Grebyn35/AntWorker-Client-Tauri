// `Dlg-02-Confirm-its-you.dc.html`: the dialog that proves who the person is, with their password,
// and, for an account with an authenticator app, the app's code or one of its recovery codes,
// `POST /v1/users/me/sessions/current/reauthenticate`, which opens where a request is refused with
// `request.reauthentication_required` (UI-06, ADR-0041).

import {
  type FormEvent,
  type Ref,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Button, Icons, InputOTP, Label, Link, Modal } from '../components';
import {
  FailureLine,
  type LineFailure,
  type SendFailure,
  send,
  toastFailure,
  useWait,
  WaitLine,
} from '../shell';
import { useHoldSession, useSession } from '../startup';
import { PasswordField } from './password_field';
import { RecoveryCodeField } from './recovery_code_field';
import { say } from './words';

/** The code that the proof sends beside the password: none, the authenticator app's, or a recovery code. */
type Kind = 'none' | 'app' | 'recovery';

/** The field of the code of each kind but none, by its JSON Pointer in the request's body. */
const FIELD = { app: '/code', recovery: '/recovery_code' } as const;

/**
 * The requests that wait for the dialog, each by what it is told at the dialog's end, and how many
 * dialogs are drawn where one can open: while the window holds the session that the API answered.
 */
class Asks {
  private waiting: ((passed: boolean) => void)[] = [];
  private drawn = 0;
  /** How many times the dialog has opened, so that each opening draws a dialog of its own. */
  private opened = 0;
  private readonly listeners = new Set<() => void>();

  /**
   * Asks for the proof: resolves `true` once it passed, and `false` once it was given up, or at
   * once where no dialog is drawn (SIGN_IN-023, SIGN_IN-031).
   */
  readonly ask = (): Promise<boolean> => {
    if (this.drawn === 0) {
      return Promise.resolve(false);
    }
    return new Promise((tell) => {
      this.waiting.push(tell);
      if (this.waiting.length === 1) {
        this.opened += 1;
        this.changed();
      }
    });
  };

  /** Tells each request that waits whether the proof `passed`, which closes the dialog. */
  readonly end = (passed: boolean): void => {
    const told = this.waiting;
    this.waiting = [];
    if (told.length > 0) {
      this.changed();
    }
    for (const tell of told) {
      tell(passed);
    }
  };

  /**
   * Counts a dialog that is drawn, until the function that it gives is called, which gives the
   * proof up where no other dialog is drawn.
   */
  readonly draw = (): (() => void) => {
    this.drawn += 1;
    return () => {
      this.drawn -= 1;
      if (this.drawn === 0) {
        this.end(false);
      }
    };
  };

  /** Calls `listener` at each opening and each end of the dialog. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Whether a request waits for the dialog, which is then open. */
  readonly isOpen = (): boolean => this.waiting.length > 0;

  /** How many times the dialog has opened. */
  readonly opening = (): number => this.opened;

  private changed(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

/** The requests that wait for the window's one dialog. */
const asks = new Asks();

/**
 * Asks the person to prove who they are, which the window's composition file gives the bridge as
 * its answer to `request.reauthentication_required` (SHELL-067): resolves `true` once the proof
 * passed, and `false` once it was given up, or at once where the window holds no session that the
 * API answered (SIGN_IN-025, SIGN_IN-030, SIGN_IN-031).
 */
export const proveWhoYouAre = asks.ask;

/**
 * Confirm it's you, which shows while a request waits for the proof, and which the window's
 * composition file draws once, in what `Start` draws (SIGN_IN-023 to SIGN_IN-032).
 */
export function ConfirmItsYou() {
  const signedIn = useSession().kind === 'signed_in';
  // Counted in the commit that draws the session, so that a request refused once the session shows
  // finds the dialog.
  useLayoutEffect(() => (signedIn ? asks.draw() : undefined), [signedIn]);
  const isOpen = useSyncExternalStore(asks.subscribe, asks.isOpen);
  const opening = useSyncExternalStore(asks.subscribe, asks.opening);
  // The opening whose proof is under way, or `null` while none is. A proof that a dialog sent
  // before it closed, as where the session ended (SIGN_IN-031), leaves the next opening alone: its
  // form takes a press as it opens, and that proof's answer, once it comes, ends none of its waits.
  const [workingOn, setWorkingOn] = useState<number | null>(null);
  const working = workingOn === opening;
  const setWorking = (now: boolean): void =>
    setWorkingOn((was) => (now ? opening : was === opening ? null : was));
  return (
    <Modal.Backdrop
      // Each opening draws a dialog of its own, also while the one before still fades out, so that
      // focus goes back to what held it when this one opened.
      key={opening}
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          asks.end(false);
        }
      }}
      isDismissable={false}
      isKeyboardDismissDisabled={working}
    >
      <Modal.Container>
        <Modal.Dialog>
          <Proof working={working} onWorking={setWorking} />
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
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

/** What the form of a proof takes: whether its request is under way, which the dialog's Esc reads, and what tells it so. */
interface ProofProps {
  readonly working: boolean;
  readonly onWorking: (working: boolean) => void;
}

/** The form of the proof: its line, its fields, its line of a wait or of a failure, and its buttons. */
function Proof({ working, onWorking }: ProofProps) {
  const proof = useProof(working, onWorking);
  const { kind, until, failure } = proof;
  const line =
    kind === 'none'
      ? say.enterPassword
      : kind === 'app'
        ? say.enterPasswordAndAppCode
        : say.enterPasswordAndRecoveryCode;
  return (
    <>
      <Modal.Header>
        <Modal.Icon>
          <Icons.Lock />
        </Modal.Icon>
        <Modal.Heading>{say.confirmItsYou}</Modal.Heading>
      </Modal.Header>
      {/* The form holds the buttons, so that Enter in a field sends it, beside the code's field too,
      and lays out nothing itself. The dialog checks nothing that the person typed before it sends
      it, as UI-05 says. */}
      <form className="contents" noValidate onSubmit={proof.submit}>
        <Modal.Body className="flex flex-col gap-4">
          <p className="type-body text-ink-2">{line}</p>
          <PasswordField
            value={proof.password}
            onChange={proof.setPassword}
            isWaiting={working || until !== null}
            error={proof.refused.password}
            autoFocus
            inputRef={proof.passwordField}
          />
          {kind === 'none' ? null : (
            <CodeField
              kind={kind}
              code={proof.code}
              onCode={proof.setCode}
              wrong={proof.refused.code}
              isWaiting={working || until !== null}
              fieldRef={proof.codeField}
              onSwitch={proof.switchTo}
            />
          )}
          {until === null ? null : <WaitLine until={until} words={say.tooManyTriesYouCan} />}
          {failure === null ? null : <FailureLine title={say.couldntConfirm} failure={failure} />}
        </Modal.Body>
        <Modal.Footer>
          <Button slot="close" variant="secondary" isDisabled={working}>
            {say.cancel}
          </Button>
          <Button type="submit" variant="primary" isPending={working} isWaiting={until !== null}>
            {say.continue}
          </Button>
        </Modal.Footer>
      </form>
    </>
  );
}

/**
 * What the form of a proof holds, and what it does: its press of `Continue`, which sends the
 * password and the code that shows, and what it shows of each answer (SIGN_IN-024 to SIGN_IN-029),
 * and its links between the kinds of code (SIGN_IN-026).
 */
function useProof(working: boolean, onWorking: (working: boolean) => void) {
  const hold = useHoldSession();
  const [password, setPassword] = useState('');
  const [kind, setKind] = useState<Kind>('none');
  const [code, setCode] = useState('');
  const [refused, setRefused] = useState(NONE);
  const [failure, setFailure] = useState<LineFailure | null>(null);
  const [until, waitOn] = useWait();
  const passwordField = useRef<HTMLInputElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  // Focus moves to the field that an answer names, or to the field of the code that a link shows:
  // a new object for each, so that each moves it, once the field takes focus again.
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
    } else if (failure.kind === 'refusal' || failure.kind === 'undocumented') {
      setFailure(failure);
    } else {
      // No answer shows the one toast of no connection, and `answered` shows nothing (UI-05).
      toastFailure(say.couldntConfirm, failure);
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
    setFailure(null);
    const body =
      kind === 'none'
        ? { password }
        : kind === 'app'
          ? { password, code }
          : { password, recovery_code: code };
    const opening = asks.opening();
    send({ operation: 'POST /v1/users/me/sessions/current/reauthenticate', body }).then((answer) => {
      onWorking(false);
      // An answer that comes once the dialog has closed, as where the session ended meanwhile,
      // changes nothing of what the window holds.
      if (asks.isOpen() && asks.opening() === opening) {
        hold(answer.body);
        asks.end(true);
      }
    }, answered);
  };
  const switchTo = (next: 'app' | 'recovery'): void => {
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
    failure,
    until,
    passwordField,
    codeField,
    submit,
    switchTo,
  };
}

/** What the field of a code takes. */
interface CodeFieldProps {
  readonly kind: 'app' | 'recovery';
  readonly code: string;
  readonly onCode: (code: string) => void;
  /** Whether the API refused the code. */
  readonly wrong: boolean;
  /**
   * Whether the field and the link wait: while the dialog's request is under way, and while
   * `Continue` waits after `request.rate_limited` (SIGN_IN-024, SIGN_IN-028).
   */
  readonly isWaiting: boolean;
  readonly fieldRef: Ref<HTMLInputElement>;
  readonly onSwitch: (kind: 'app' | 'recovery') => void;
}

/**
 * The code boxes of the authenticator app's code, or the field of a recovery code, with the link
 * that shows the other (SIGN_IN-026), and the line of a code that the API refused (SIGN_IN-027).
 */
function CodeField({ kind, code, onCode, wrong, isWaiting, fieldRef, onSwitch }: CodeFieldProps) {
  const labelId = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      {kind === 'app' ? (
        <div className="flex flex-col gap-2">
          <Label id={labelId}>{say.appCode}</Label>
          <InputOTP
            ref={fieldRef}
            maxLength={6}
            value={code}
            onChange={onCode}
            isWaiting={isWaiting}
            isInvalid={wrong}
            aria-labelledby={labelId}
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
        <RecoveryCodeField
          value={code}
          onChange={onCode}
          isWaiting={isWaiting}
          wrong={wrong}
          inputRef={fieldRef}
        />
      )}
      <div>
        <Link isDisabled={isWaiting} onPress={() => onSwitch(kind === 'app' ? 'recovery' : 'app')}>
          {kind === 'app' ? say.useRecoveryCode : say.useApp}
        </Link>
      </div>
    </div>
  );
}

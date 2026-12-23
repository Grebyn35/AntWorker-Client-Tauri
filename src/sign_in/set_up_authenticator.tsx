// `Screen-09-Set-up-authenticator.dc.html`: the setup of the authenticator app that the deployment
// requires of an account that has none, `POST /v1/users/me/second-factors/totp/setup`, which the
// screen sends as it shows, its confirmation with the app's first code,
// `POST /v1/users/me/second-factors/totp/setup/confirm`, and the sign-out,
// `DELETE /v1/users/me/sessions/current`. The recovery codes that the confirmation answers are
// `recovery_codes.tsx`'s.

import { type FormEvent, type ReactNode, type RefObject, useEffect, useId, useRef, useState } from 'react';
import { Button, Label, Link, QrCode, Skeleton } from '../components';
import type { SetupResponse } from '../contract';
import {
  CopyButton,
  FailureNote,
  Panel,
  type SendFailure,
  send,
  toastFailure,
  useLostFocus,
  useWait,
  WaitLine,
} from '../shell';
import { useHoldSession } from '../startup';
import { CodeBoxes } from './code_boxes';
import { useNoCopy } from './no_copy';
import { useOnceShown } from './once_shown';
import { RecoveryCodes } from './recovery_codes';
import { signOut } from './sign_out';
import { say } from './words';

/** The operation that starts a setup. */
const START = 'POST /v1/users/me/second-factors/totp/setup';

/** What the screen shows under its heading. */
type Shown =
  /** The bars, while the start that the screen sent as it showed, or at the note's `Try again`, is under way (SIGN_IN-033, SIGN_IN-043). */
  | { readonly kind: 'starting' }
  /** The note of a start that failed (SIGN_IN-043). */
  | { readonly kind: 'failed'; readonly failure: SendFailure }
  /** The start, given up in Confirm it's you (SIGN_IN-044). */
  | { readonly kind: 'given_up' }
  /** The setup to scan and to turn on (SIGN_IN-034). */
  | { readonly kind: 'scanning'; readonly setup: SetupResponse }
  /** A setup that ran out (SIGN_IN-041). */
  | { readonly kind: 'ran_out' };

/** The request that a control of the screen sent, which is under way, or `null` while none is. */
type Working = 'start_again' | 'turn_on' | 'sign_out' | null;

/** Where focus goes once the screen has drawn what it shows: a new object for each move. */
type FocusTo = { readonly to: 'boxes' | 'start_again' } | null;

/** Whether `failure` refuses the code that was typed (SIGN_IN-040). */
const wrongCode = (failure: SendFailure): boolean =>
  failure.kind === 'refusal' &&
  (failure.code === 'auth.wrong_code' ||
    (failure.code === 'request.invalid_fields' &&
      (failure.errors ?? []).some((error) => error.field === '/code')));

/** Whether `failure` ends a start that the person gave up in Confirm it's you (SIGN_IN-044). */
const givenUp = (failure: SendFailure): boolean =>
  failure.kind === 'answered' && failure.code === 'request.reauthentication_required';

/** The key, in groups of 4 characters, as the board writes it. */
const grouped = (secret: string): string => secret.match(/.{1,4}/gu)?.join(' ') ?? '';

/** What Set up authenticator takes. */
interface SetUpAuthenticatorProps {
  /** Whether the account of the session that the window holds owes the setup, and not the proof of its email address (STARTUP-025). */
  readonly owed: boolean;
  /**
   * What shows where `owed` doesn't hold and no codes show, such as Verify your email, where the
   * account owes the proof of its address, and Accept terms (STARTUP-025).
   */
  readonly next?: ReactNode;
}

/**
 * Set up authenticator, while the window holds a session whose account owes the setup, as `owed`
 * says, and while it shows the recovery codes that a confirmation answered, whatever `owed` says,
 * until their button has moved on (SIGN_IN-033 to SIGN_IN-045, ADR-0042), and otherwise `next`
 * (STARTUP-025).
 */
export function SetUpAuthenticator({ owed, next = null }: SetUpAuthenticatorProps) {
  const [codes, setCodes] = useState<readonly string[] | null>(null);
  if (codes !== null) {
    return <RecoveryCodes codes={codes} onMovedOn={() => setCodes(null)} />;
  }
  return owed ? <Setup onTurnedOn={setCodes} /> : next;
}

/**
 * The setup: its start as it shows, the setup to scan, its confirmation, and the panels of a start
 * that failed, that was given up, and of a setup that ran out, each with `Sign out`. The screen
 * sends one request at a time.
 */
function Setup({ onTurnedOn }: { readonly onTurnedOn: (codes: readonly string[]) => void }) {
  const setup = useSetup(onTurnedOn);
  const { shown } = setup;
  const focus = useLostFocus();
  return (
    <Panel>
      <h1 className="type-title">{say.setUpTwoStep}</h1>
      {shown.kind === 'starting' ? <Bars /> : null}
      {shown.kind === 'failed' ? (
        <FailureNote
          title={say.couldntStartSetup}
          failure={shown.failure}
          onTryAgain={setup.start}
          isDisabled={setup.working !== null}
          focus={focus}
        />
      ) : null}
      {shown.kind === 'given_up' || shown.kind === 'ran_out' ? (
        <StartAgain after={shown.kind} setup={setup} />
      ) : null}
      {shown.kind === 'scanning' ? <Scanning setup={setup} answered={shown.setup} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <Link
          className="ms-auto"
          isWaiting={setup.working === 'sign_out'}
          isDisabled={
            setup.working === 'turn_on' || setup.working === 'start_again' || shown.kind === 'starting'
          }
          onPress={setup.pressSignOut}
        >
          {say.signOut}
        </Link>
      </div>
    </Panel>
  );
}

/** The state of the setup that its panels read, and the presses that its requests answer. */
type SetupState = ReturnType<typeof useSetup>;

/** The state and the requests of the setup (SIGN_IN-033, SIGN_IN-036, SIGN_IN-040 to SIGN_IN-045). */
function useSetup(onTurnedOn: (codes: readonly string[]) => void) {
  const hold = useHoldSession();
  const [shown, setShown] = useState<Shown>({ kind: 'starting' });
  const [working, setWorking] = useState<Working>(null);
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  const [focusTo, setFocusTo] = useState<FocusTo>(null);
  const [turnOnUntil, turnOnWaitsOn] = useWait();
  const [startUntil, startWaitsOn] = useWait();
  const scanning = (setup: SetupResponse): void => {
    setShown({ kind: 'scanning', setup });
    setCode('');
    setWrong(false);
    setFocusTo({ to: 'boxes' });
  };
  const start = (): void => {
    setShown({ kind: 'starting' });
    send({ operation: START }).then(
      (answer) => scanning(answer.body),
      (failure: SendFailure) => {
        setShown(givenUp(failure) ? { kind: 'given_up' } : { kind: 'failed', failure });
        setFocusTo(givenUp(failure) ? { to: 'start_again' } : null);
      },
    );
  };
  const startAgain = (): void => {
    if (working !== null || startUntil !== null) {
      return;
    }
    setWorking('start_again');
    send({ operation: START }).then(
      (answer) => {
        setWorking(null);
        scanning(answer.body);
      },
      (failure: SendFailure) => {
        setWorking(null);
        if (!startWaitsOn(failure)) {
          toastFailure(say.couldntStartSetup, failure);
        }
      },
    );
  };
  const failedTurnOn = (failure: SendFailure): void => {
    if (wrongCode(failure)) {
      setWrong(true);
      setCode('');
      setFocusTo({ to: 'boxes' });
    } else if (failure.kind === 'refusal' && failure.code === 'auth.setup_expired') {
      setShown({ kind: 'ran_out' });
      setFocusTo({ to: 'start_again' });
    } else if (!turnOnWaitsOn(failure)) {
      toastFailure(say.couldntTurnOn, failure);
    }
  };
  const turnOn = turnOnWith({ code, working, turnOnUntil, setWorking, setWrong, onTurnedOn, failedTurnOn });
  const pressSignOut = (): void => {
    if (working === null && shown.kind !== 'starting') {
      setWorking('sign_out');
      signOut(hold, () => setWorking(null));
    }
  };
  useOnceShown(start);
  return {
    shown,
    working,
    code,
    setCode,
    wrong,
    focusTo,
    turnOnUntil,
    startUntil,
    start,
    startAgain,
    turnOn,
    pressSignOut,
  };
}

/** What `Turn on` takes of the setup's state. */
interface TurnOnInputs {
  readonly code: string;
  readonly working: Working;
  readonly turnOnUntil: Date | null;
  readonly setWorking: (working: Working) => void;
  readonly setWrong: (wrong: boolean) => void;
  readonly onTurnedOn: (codes: readonly string[]) => void;
  readonly failedTurnOn: (failure: SendFailure) => void;
}

/**
 * The press of `Turn on`, and Enter in the code boxes, which send the code as it was typed, and
 * give the recovery codes of a 200 to `onTurnedOn`, and a failure to `failedTurnOn` (SIGN_IN-036,
 * SIGN_IN-037).
 */
function turnOnWith(inputs: TurnOnInputs) {
  const { code, working, turnOnUntil, setWorking, setWrong, onTurnedOn, failedTurnOn } = inputs;
  return (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    // Whether a webview sends the form at Enter in a field while its button works or waits is the
    // webview's: the form sends nothing then all the same.
    if (working !== null || turnOnUntil !== null) {
      return;
    }
    setWorking('turn_on');
    setWrong(false);
    send({ operation: 'POST /v1/users/me/second-factors/totp/setup/confirm', body: { code } }).then(
      (answer) => {
        setWorking(null);
        onTurnedOn(answer.body.recovery_codes);
      },
      (failure: SendFailure) => {
        setWorking(null);
        failedTurnOn(failure);
      },
    );
  };
}

/** Moves focus to `target`, or to the first button inside it, once `focusTo` names `to`. */
function useFocusTo(focusTo: FocusTo, to: 'boxes' | 'start_again', target: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (focusTo?.to !== to) {
      return;
    }
    const element = target.current;
    (element instanceof HTMLDivElement ? element.querySelector('button') : element)?.focus();
  }, [focusTo, to, target]);
}

/** Still bars in the shape of the setup, while its start is under way (SIGN_IN-033). */
function Bars() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-5">
      <Skeleton animationType="none" className="h-5 w-full rounded-pill" />
      <div className="flex items-center gap-4">
        <Skeleton animationType="none" className="size-[132px] shrink-0 rounded-card" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton animationType="none" className="h-4 w-full rounded-pill" />
          <Skeleton animationType="none" className="h-4 w-3/4 rounded-pill" />
        </div>
      </div>
      <Skeleton animationType="none" className="h-11 w-full rounded-pill" />
      <Skeleton animationType="none" className="h-9 w-full rounded-pill" />
    </div>
  );
}

/**
 * The line of what `after` names, a setup that ran out, as an alert, or a start that was given up,
 * and `Start again`, which takes focus (SIGN_IN-041, SIGN_IN-042, SIGN_IN-044).
 */
function StartAgain({
  after,
  setup,
}: {
  readonly after: 'ran_out' | 'given_up';
  readonly setup: SetupState;
}) {
  const box = useRef<HTMLDivElement>(null);
  useFocusTo(setup.focusTo, 'start_again', box);
  return (
    <>
      {after === 'ran_out' ? (
        <p role="alert" className="type-body text-ink-2">
          {say.setupRanOut}
        </p>
      ) : (
        <p className="type-body text-ink-2">{say.confirmToGetCode}</p>
      )}
      <div ref={box} className="flex flex-col gap-2">
        <Button
          variant="primary"
          isPending={setup.working === 'start_again'}
          isWaiting={setup.startUntil !== null}
          isDisabled={setup.working === 'sign_out'}
          onPress={setup.startAgain}
        >
          {say.startAgain}
        </Button>
        {setup.startUntil === null ? null : <WaitLine until={setup.startUntil} words={say.tooManyTries} />}
      </div>
    </>
  );
}

/**
 * The setup to scan, `answered`: the line, the QR code of its `uri`, its key, `Copy key`, the code
 * boxes, which take focus, and `Turn on` (SIGN_IN-034 to SIGN_IN-036, SIGN_IN-040, SIGN_IN-045).
 * The element that holds the QR code, the line that names the key, the key and `Copy key` is
 * guarded by `useNoCopy`, so the page cancels each copy and each cut where a range of the
 * selection intersects it (SIGN_IN-046).
 */
function Scanning({ setup, answered }: { readonly setup: SetupState; readonly answered: SetupResponse }) {
  const labelId = useId();
  const field = useRef<HTMLInputElement>(null);
  useFocusTo(setup.focusTo, 'boxes', field);
  const key = useRef<HTMLDivElement>(null);
  useNoCopy(key);
  return (
    <>
      <p className="type-body text-ink-2">{say.needsApp}</p>
      <div ref={key} className="flex items-center gap-4">
        <QrCode value={answered.uri} size={132} aria-label={say.qrToScan} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="type-meta text-ink-2">{say.cantScan}</p>
          <span className="type-code wrap-anywhere text-ink">{grouped(answered.secret)}</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <CopyButton value={answered.secret} secret failedTitle={say.couldntCopyKey} size="sm">
              {say.copyKey}
            </CopyButton>
          </div>
        </div>
      </div>
      <form className="flex flex-col gap-5" noValidate onSubmit={setup.turnOn}>
        <div className="flex flex-col gap-2">
          <Label id={labelId}>{say.codeFromApp}</Label>
          <CodeBoxes
            code={setup.code}
            onCode={setup.setCode}
            isWaiting={setup.working !== null}
            error={setup.wrong ? say.wrongAppCode : null}
            labelledBy={labelId}
            field={field}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            variant="primary"
            isPending={setup.working === 'turn_on'}
            isWaiting={setup.turnOnUntil !== null}
            isDisabled={setup.working === 'sign_out'}
          >
            {say.turnOn}
          </Button>
          {setup.turnOnUntil === null ? null : (
            <WaitLine until={setup.turnOnUntil} words={say.tooManyTries} />
          )}
        </div>
      </form>
    </>
  );
}

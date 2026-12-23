// `Screen-10-Accept-terms.dc.html`: the acceptance of the version of the deployment's terms of
// service in force, which an account owes before the app while its session's
// `terms_acceptance_due` is `true`: the read of the terms, `GET /v1/users/me/terms`, which the
// screen sends as it shows, their acceptance, `POST /v1/users/me/terms/accept`, the opening of
// the terms in the system's browser, which the shell makes at the capabilities' address
// (ADR-0045), and the sign-out, `DELETE /v1/users/me/sessions/current`.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Link, Skeleton } from '../components';
import type { UserTerms } from '../contract';
import {
  FailureNote,
  type LostFocus,
  openTerms,
  Panel,
  type SendFailure,
  send,
  toastFailed,
  toastFailure,
  useLosesFocus,
  useLostFocus,
  useWait,
  WaitLine,
} from '../shell';
import {
  useCapabilities,
  useFrames,
  useHoldSession,
  useReadCapabilitiesAgain,
  useReadSessionAgain,
} from '../startup';
import { useOnceShown } from './once_shown';
import { signOut } from './sign_out';
import { say } from './words';

/** What the screen shows under its heading. */
type Shown =
  | { readonly kind: 'reading' }
  | { readonly kind: 'failed'; readonly failure: SendFailure }
  /** The terms of `version`, where `again` says that a refusal of an older one had them read. */
  | { readonly kind: 'terms'; readonly version: string; readonly again: boolean };

/** The request of the screen's that is under way, and that its other controls wait for. */
type Working = 'accept' | 'sign_out' | null;

/**
 * The heading, the read of the terms as the screen shows, with its bars, its note where it fails,
 * and once it answered, the line of its version, `Read the Terms of Service`, `Accept and continue`,
 * which takes focus, and `Sign out` (SIGN_IN-047 to SIGN_IN-055). The screen sends one request at
 * a time.
 */
export function AcceptTerms() {
  const terms = useTerms();
  const { shown, working } = terms;
  const focus = useLostFocus();
  return (
    <Panel>
      <h1 className="type-title">{say.updatedTerms}</h1>
      {shown.kind === 'reading' ? <Bars /> : null}
      {shown.kind === 'failed' ? (
        <FailureNote
          title={say.couldntReadTerms}
          failure={shown.failure}
          onTryAgain={() => terms.read(false)}
          isDisabled={working !== null}
          focus={focus}
        />
      ) : null}
      {shown.kind === 'terms' ? <InForce terms={terms} shown={shown} focus={focus} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <Link
          className="ms-auto"
          isWaiting={working === 'sign_out'}
          isDisabled={working === 'accept' || shown.kind === 'reading'}
          onPress={terms.pressSignOut}
        >
          {say.signOut}
        </Link>
      </div>
    </Panel>
  );
}

/**
 * The terms in force, as `shown` says: the line of their version, `Read the Terms of Service`, and
 * `Accept and continue`, which takes focus, and tells `focus` where it goes with it, as where the
 * note of a read that its press had sent takes its place (SIGN_IN-048, SIGN_IN-051, SIGN_IN-053).
 */
function InForce({
  terms,
  shown,
  focus,
}: {
  readonly terms: ReturnType<typeof useTerms>;
  readonly shown: Extract<Shown, { kind: 'terms' }>;
  readonly focus: LostFocus;
}) {
  const { working, acceptUntil } = terms;
  const accept = useLosesFocus(focus);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the button takes focus as the terms show, and again as those of a read again take their place.
  useEffect(() => accept.current?.focus(), [shown]);
  return (
    <>
      <p className="type-body text-ink-2">
        {shown.again ? say.termsChangedAgain(shown.version) : say.termsChanged(shown.version)}
      </p>
      <Link className="self-start" isDisabled={working !== null} onPress={terms.open}>
        {say.readTerms}
      </Link>
      <div className="flex flex-col gap-2">
        <Button
          ref={accept}
          variant="primary"
          isPending={working === 'accept'}
          isWaiting={acceptUntil !== null}
          isDisabled={working === 'sign_out'}
          onPress={terms.accept}
        >
          {say.acceptAndContinue}
        </Button>
        {acceptUntil === null ? null : <WaitLine until={acceptUntil} words={say.tooManyTries} />}
      </div>
    </>
  );
}

/** The state and the requests of the screen (SIGN_IN-047 to SIGN_IN-055). */
function useTerms() {
  const hold = useHoldSession();
  const readSessionAgain = useReadSessionAgain();
  const readCapabilitiesAgain = useReadCapabilitiesAgain();
  const capabilities = useCapabilities();
  // The capabilities that the window holds when a read of the terms answers (SIGN_IN-054).
  const held = useRef(capabilities);
  useEffect(() => {
    held.current = capabilities;
  });
  const [shown, setShown] = useState<Shown>({ kind: 'reading' });
  const [working, setWorking] = useState<Working>(null);
  const [acceptUntil, acceptWaitsOn] = useWait();
  const answered = (read: UserTerms, again: boolean): void => {
    setWorking(null);
    setShown({ kind: 'terms', version: read.version, again });
    if (read.version !== held.current.terms_of_service?.version) {
      readCapabilitiesAgain();
    }
    if (read.accepted_at !== null) {
      readSessionAgain();
    }
  };
  const read = (again: boolean): void => {
    if (!again) {
      setShown({ kind: 'reading' });
    }
    send({ operation: 'GET /v1/users/me/terms' }).then(
      (answer) => answered(answer.body, again),
      (failure: SendFailure) => {
        setWorking(null);
        setShown({ kind: 'failed', failure });
      },
    );
  };
  const accept = (): void => {
    if (working !== null || acceptUntil !== null || shown.kind !== 'terms') {
      return;
    }
    setWorking('accept');
    send({ operation: 'POST /v1/users/me/terms/accept', body: { version: shown.version } }).then(
      () =>
        readSessionAgain((end) => {
          setWorking(null);
          if (end === 'unread') {
            toastFailed(say.cantReachServer, say.checkConnection);
          }
        }),
      (failure: SendFailure) => {
        if (failure.kind === 'refusal' && failure.code === 'accounts.terms_version_not_current') {
          read(true);
          return;
        }
        setWorking(null);
        if (!acceptWaitsOn(failure)) {
          toastFailure(say.couldntAcceptTerms, failure);
        }
      },
    );
  };
  const open = (): void => {
    openTerms().catch(() => toastFailed(say.couldntOpenTerms, say.nothingChanged));
  };
  const pressSignOut = (): void => {
    if (working === null && shown.kind !== 'reading') {
      setWorking('sign_out');
      signOut(hold, () => setWorking(null));
    }
  };
  useOnceShown(() => read(false));
  useFrames(
    'terms.accepted',
    useCallback(() => readSessionAgain(), [readSessionAgain]),
  );
  return { shown, working, acceptUntil, read, accept, open, pressSignOut };
}

/** Still bars in the shape of the line, the link and the button that the read gives (SIGN_IN-047). */
function Bars() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton animationType="none" className="h-4 w-full rounded-pill" />
        <Skeleton animationType="none" className="h-4 w-3/4 rounded-pill" />
      </div>
      <Skeleton animationType="none" className="h-4 w-1/2 rounded-pill" />
      <Skeleton animationType="none" className="h-11 w-full rounded-pill" />
    </div>
  );
}

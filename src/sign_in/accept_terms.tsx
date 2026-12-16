// `Screen-10-Accept-terms.dc.html`: the acceptance of the version of the deployment's terms of
// service in force, which an account owes before the app while its session's
// `terms_acceptance_due` is `true`: the read of the terms, `GET /v1/users/me/terms`, which the
// screen sends as it shows, their acceptance, `POST /v1/users/me/terms/accept`, the opening of
// the terms in the system's browser, which the shell makes at the capabilities' address
// (ADR-0045), and the sign-out, `DELETE /v1/users/me/sessions/current`.

import { useEffect, useRef, useState } from 'react';
import { Button, Link, Skeleton } from '../components';
import type { UserTerms } from '../contract';
import {
  FailureNote,
  onFrame,
  openTerms,
  type SendFailure,
  send,
  toastFailed,
  toastFailure,
  write,
} from '../shell';
import { useCapabilities, useHoldSession, useReadCapabilitiesAgain, useReadSessionAgain } from '../startup';
import { Panel, useOnceShown, useWait, WaitLine } from './panel';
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
  const buttons = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown.kind === 'terms') {
      buttons.current?.querySelector('button')?.focus();
    }
  }, [shown]);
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
        />
      ) : null}
      {shown.kind === 'terms' ? (
        <>
          <p className="type-body text-ink-2">
            {shown.again ? say.termsChangedAgain(shown.version) : say.termsChanged(shown.version)}
          </p>
          <Link className="self-start" isDisabled={working !== null} onPress={terms.open}>
            {say.readTerms}
          </Link>
          <div ref={buttons} className="flex flex-col gap-2">
            <Button
              variant="primary"
              isPending={working === 'accept'}
              isDisabled={terms.acceptUntil !== null || working === 'sign_out'}
              onPress={terms.accept}
            >
              {say.acceptAndContinue}
            </Button>
            {terms.acceptUntil === null ? null : <WaitLine until={terms.acceptUntil} />}
          </div>
        </>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <Link
          className="ms-auto"
          isDisabled={working !== null || shown.kind === 'reading'}
          onPress={terms.pressSignOut}
        >
          {say.signOut}
        </Link>
      </div>
    </Panel>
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
  useAcceptedElsewhere(readSessionAgain);
  return { shown, working, acceptUntil, read, accept, open, pressSignOut };
}

/**
 * Has the window read the session again at each frame `terms.accepted` that the shell gives it
 * while the screen shows (SIGN_IN-055).
 */
function useAcceptedElsewhere(readSessionAgain: () => void): void {
  useEffect(() => {
    let gone = false;
    let stop: (() => void) | null = null;
    // A frame that the screen can't listen for, or stop listening for, is a line of the log, as
    // the start's are, and the screen goes on.
    onFrame((frame) => {
      if (frame.event === 'terms.accepted') {
        readSessionAgain();
      }
    }).then(
      (stopping) => {
        const stopped = () => {
          stopping().catch(() => write('error', 'message.unstopped', { message: 'frame' }));
        };
        if (gone) {
          stopped();
        } else {
          stop = stopped;
        }
      },
      () => write('error', 'message.unheard', { message: 'frame' }),
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, [readSessionAgain]);
}

/** Still bars in the shape of the line, the link and the button that the read gives (SIGN_IN-047). */
function Bars() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton animationType="none" className="h-4 w-full rounded-md" />
        <Skeleton animationType="none" className="h-4 w-3/4 rounded-md" />
      </div>
      <Skeleton animationType="none" className="h-4 w-1/2 rounded-md" />
      <Skeleton animationType="none" className="h-11 w-full rounded-md" />
    </div>
  );
}

// The start of the window: it reads the deployment's capabilities, then the session that the
// shell takes up, and shows the start-up screen of `Screen-02-Start-up.dc.html` until it has read
// both.

import { createContext, type ReactNode, use, useCallback, useEffect, useRef, useState } from 'react';
import { Button, Spinner } from '../components';
import type { Capabilities } from '../contract';
import { onSessionEnded, type SessionRead, send, session, write } from '../shell';
import { say } from './words';

/**
 * The session that the window holds (ARCH-13): none, one that ended, or the session that the API
 * answered, with its user's ID and the steps that its account owes.
 */
export type HeldSession = SessionRead;

/** Where the reads of the start are. */
type Read =
  | { readonly kind: 'reading' }
  | { readonly kind: 'failed'; readonly capabilities: Capabilities | null }
  | { readonly kind: 'read'; readonly capabilities: Capabilities; readonly session: HeldSession };

/** The capabilities that the start read, which the window holds while it runs (ARCH-13). */
const HeldCapabilities = createContext<Capabilities | null>(null);

/** The session that the start read, and that the shell's message changes (ARCH-13). */
const Held = createContext<HeldSession | null>(null);

/** A session that ended (STARTUP-009). */
const ended: HeldSession = { kind: 'ended' };

/**
 * The capabilities that the start read (STARTUP-004), which hold for what `Start` draws once
 * it has read them. Throws in what `Start` doesn't draw.
 */
export function useCapabilities(): Capabilities {
  const capabilities = use(HeldCapabilities);
  if (capabilities === null) {
    throw new Error('the capabilities are read by what the start draws once it has read them');
  }
  return capabilities;
}

/**
 * The session that the window holds (STARTUP-004, STARTUP-009), in what `Start` draws once it
 * has read it. Throws in what `Start` doesn't draw.
 */
export function useSession(): HeldSession {
  const held = use(Held);
  if (held === null) {
    throw new Error('the session is read by what the start draws once it has read it');
  }
  return held;
}

/**
 * Reads the capabilities, `GET /v1/capabilities`, then asks the shell for the session, and shows
 * the start-up screen until both reads succeed: the spinner while it reads, and a panel that says
 * the server can't be reached where a read fails, whose button reads again what failed
 * (STARTUP-001 to STARTUP-003). Draws `children` once both reads have succeeded, with the
 * capabilities and the session that they gave (STARTUP-004). From its first drawing, it holds a
 * session that ended once the shell says so (STARTUP-009).
 */
export function Start({ children }: { readonly children: ReactNode }) {
  const [read, setRead] = useState<Read>({ kind: 'reading' });
  // Whether the shell said that the session ended while the window asked for the session.
  const endedWhileAsked = useRef(false);

  const readSession = useCallback((capabilities: Capabilities) => {
    setRead({ kind: 'reading' });
    endedWhileAsked.current = false;
    session().then(
      (answer) =>
        setRead({
          kind: 'read',
          capabilities,
          session: endedWhileAsked.current ? ended : answer,
        }),
      () => setRead({ kind: 'failed', capabilities }),
    );
  }, []);

  const readCapabilities = useCallback(() => {
    setRead({ kind: 'reading' });
    send({ operation: 'GET /v1/capabilities' }).then(
      (answer) => readSession(answer.body),
      () => setRead({ kind: 'failed', capabilities: null }),
    );
  }, [readSession]);

  useEffect(() => {
    let stopListening: (() => void) | undefined;
    let gone = false;
    const sessionEnded = () => {
      endedWhileAsked.current = true;
      setRead((was) => (was.kind === 'read' ? { ...was, session: ended } : was));
    };
    // The reads start once the window listens, so that no message of their end goes unheard.
    const readOnce = () => {
      if (!gone) {
        readCapabilities();
      }
    };
    onSessionEnded(sessionEnded).then(
      (stop) => {
        if (gone) {
          stop();
        } else {
          stopListening = stop;
          readOnce();
        }
      },
      () => {
        write('error', 'session.unheard', {});
        readOnce();
      },
    );
    return () => {
      gone = true;
      stopListening?.();
    };
  }, [readCapabilities]);

  const tryAgain = () => {
    if (read.kind === 'failed' && read.capabilities !== null) {
      readSession(read.capabilities);
    } else {
      readCapabilities();
    }
  };

  switch (read.kind) {
    case 'reading':
      return (
        <div className="flex flex-1 items-center justify-center bg-canvas">
          <Spinner size="lg" aria-label={say.starting} />
        </div>
      );
    case 'failed':
      return (
        <div className="flex flex-1 items-center justify-center bg-canvas px-4 py-8">
          <div className="flex w-[400px] flex-col gap-5 rounded-window bg-surface p-8 shadow-card">
            <h1 className="type-title">{say.unreachable}</h1>
            <p className="type-body text-ink-2">{say.checkConnection}</p>
            <div className="flex flex-col gap-2">
              <Button variant="primary" onPress={tryAgain}>
                {say.tryAgain}
              </Button>
            </div>
          </div>
        </div>
      );
    case 'read':
      return (
        <HeldCapabilities value={read.capabilities}>
          <Held value={read.session}>{children}</Held>
        </HeldCapabilities>
      );
  }
}

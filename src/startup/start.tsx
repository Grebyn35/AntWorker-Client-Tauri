// The start of the window: it reads the deployment's capabilities, then the session that the
// shell takes up, and shows the start-up screen of `Screen-02-Start-up.dc.html` until it has read
// both.

import { createContext, type ReactNode, use, useEffect, useState } from 'react';
import { Button, Spinner } from '../components';
import type { Capabilities } from '../contract';
import { onFrame, onSessionEnded, write } from '../shell';
import { type HeldSession, type Read, Reads } from './reads';
import { say } from './words';

/** The capabilities that the start read, which the window holds while it runs (ARCH-13). */
const HeldCapabilities = createContext<Capabilities | null>(null);

/**
 * The session that the start read, which the shell's message and a read again change (ARCH-13).
 */
const Held = createContext<HeldSession | null>(null);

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
 * The session that the window holds (STARTUP-004, STARTUP-009, STARTUP-019), in what `Start`
 * draws once it has read it. Throws in what `Start` doesn't draw.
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
 * session that ended once the shell says so (STARTUP-009), and takes the frames of the stream,
 * of which one that says that the stream's replay was cut short has it read the session again
 * (STARTUP-018).
 */
export function Start({ children }: { readonly children: ReactNode }) {
  const [read, show] = useState<Read>({ kind: 'reading' });
  const [reads] = useState(() => new Reads(show));

  useEffect(() => {
    let gone = false;
    const stops: (() => void)[] = [];
    // A message that the window can't listen for is a line of the log, and the start goes on.
    const listened = (message: string, listening: Promise<() => void>) =>
      listening.then(
        (stop) => {
          if (gone) {
            stop();
          } else {
            stops.push(stop);
          }
        },
        () => write('error', 'message.unheard', { message }),
      );
    // The reads start once the window listens, so that no message of their time goes unheard.
    const startReads = () => {
      if (!gone) {
        reads.start();
      }
    };
    Promise.all([
      listened(
        'session_ended',
        onSessionEnded(() => reads.sessionEnded()),
      ),
      listened(
        'frame',
        onFrame((frame) => reads.frame(frame)),
      ),
    ]).then(startReads, startReads);
    return () => {
      gone = true;
      for (const stop of stops) {
        stop();
      }
    };
  }, [reads]);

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
              <Button variant="primary" onPress={() => reads.tryAgain()}>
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

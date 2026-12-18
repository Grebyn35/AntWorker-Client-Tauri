// The start of the window: it reads the deployment's capabilities, then the session that the
// shell takes up, and shows the start-up screen of `Screen-02-Start-up.dc.html` until it has read
// both.

import { createContext, type ReactNode, use, useEffect, useLayoutEffect, useState } from 'react';
import { Button, Spinner } from '../components';
import type { Capabilities, Frame, Session } from '../contract';
import { onFeatureDisabled, onFrame, onSessionEnded, onStepOwed, type SessionRead, write } from '../shell';
import { type Read, type ReadAgainEnd, Reads } from './reads';
import { say } from './words';

/** The capabilities that the start read, which a read again changes (ARCH-13). */
const HeldCapabilities = createContext<Capabilities | null>(null);

/**
 * The session that the start read, which the shell's message, a read again and a session that an
 * area's answer gave change (ARCH-13).
 */
const Held = createContext<SessionRead | null>(null);

/** What holds a session that an answer of the API gave, or none (STARTUP-024). */
const Holder = createContext<((session: Session | null) => void) | null>(null);

/** What reads the session again where an area asks for it (STARTUP-027). */
const Reader = createContext<((ended?: (end: ReadAgainEnd) => void) => void) | null>(null);

/** What reads the capabilities again where an area asks for it (STARTUP-029). */
const CapabilitiesReader = createContext<(() => void) | null>(null);

/** What gives an area the frames of a name that it asks for (STARTUP-030). */
const Frames = createContext<((event: Frame['event'], handler: (frame: Frame) => void) => () => void) | null>(
  null,
);

/**
 * The capabilities that the window holds (STARTUP-004, STARTUP-022), which hold for what `Start`
 * draws once it has read them. Throws in what `Start` doesn't draw.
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
export function useSession(): SessionRead {
  const held = use(Held);
  if (held === null) {
    throw new Error('the session is read by what the start draws once it has read it');
  }
  return held;
}

/**
 * What holds a session that an answer of the API gave, such as a sign-in's, as the session that
 * the window holds, or no session, given `null`, as after a sign-out, in place of the one that it
 * held (STARTUP-024), reads the session again where the session given owes neither the proof of
 * its email address nor the setup of a second factor, while the session held owed one of them
 * (STARTUP-026), and reads the capabilities again where the session given owes the proof of an
 * address while they say that no email is sent (STARTUP-028), in what `Start` draws once it has
 * read the session. Throws in what `Start` doesn't draw.
 */
export function useHoldSession(): (session: Session | null) => void {
  const hold = use(Holder);
  if (hold === null) {
    throw new Error('a session is held by what the start draws once it has read the session');
  }
  return hold;
}

/**
 * What reads the session again, as where the API says that the session that the window holds is
 * old, and calls the function that it is given, where it is, once that read has ended, with how it
 * ended (STARTUP-027), in what `Start` draws once it has read the session. Throws in what `Start`
 * doesn't draw.
 */
export function useReadSessionAgain(): (ended?: (end: ReadAgainEnd) => void) => void {
  const readAgain = use(Reader);
  if (readAgain === null) {
    throw new Error('the session is read again by what the start draws once it has read the session');
  }
  return readAgain;
}

/**
 * What reads the capabilities again, as where an area reads a version of the terms of service
 * that the capabilities that the window holds don't name (STARTUP-029), in what `Start` draws once
 * it has read the session. Throws in what `Start` doesn't draw.
 */
export function useReadCapabilitiesAgain(): () => void {
  const readAgain = use(CapabilitiesReader);
  if (readAgain === null) {
    throw new Error('the capabilities are read again by what the start draws once it has read the session');
  }
  return readAgain;
}

/**
 * Calls `handler` with each frame named `event` that the window takes while the component that
 * calls this is drawn (STARTUP-030), in what `Start` draws once it has read the session. Throws in
 * what `Start` doesn't draw.
 */
export function useFrames(event: Frame['event'], handler: (frame: Frame) => void): void {
  const ask = use(Frames);
  if (ask === null) {
    throw new Error('the frames are asked for by what the start draws once it has read the session');
  }
  // Asked in the commit that draws the component, so that a frame that comes once it shows finds it.
  useLayoutEffect(() => ask(event, handler), [ask, event, handler]);
}

/**
 * Reads the capabilities, `GET /v1/capabilities`, then asks the shell for the session, and shows
 * the start-up screen until both reads succeed: the spinner while it reads, and a panel that says
 * the server can't be reached where a read fails, whose button reads again what failed
 * (STARTUP-001 to STARTUP-003). Draws `children` once both reads have succeeded, with the
 * capabilities and the session that they gave (STARTUP-004). From its first drawing, it holds a
 * session that ended once the shell says so (STARTUP-009), and takes the frames of the stream,
 * of which one that says that the stream's replay was cut short has it read the session again
 * (STARTUP-018), as the shell's message that the account owes a step does (STARTUP-021), and
 * the shell's message that a feature is off has it read the capabilities again (STARTUP-022).
 */
export function Start({ children }: { readonly children: ReactNode }) {
  const [read, show] = useState<Read>({ kind: 'reading' });
  const [reads] = useState(() => new Reads(show));

  useEffect(() => {
    let gone = false;
    const stops: (() => void)[] = [];
    // A message that the window can't listen for is a line of the log, and the start goes on. So
    // is one that it can't stop listening for as the start goes.
    const listened = (message: string, listening: Promise<() => Promise<void>>) =>
      listening.then(
        (stop) => {
          const stopped = () => {
            stop().catch(() => write('error', 'message.unstopped', { message }));
          };
          if (gone) {
            stopped();
          } else {
            stops.push(stopped);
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
      listened(
        'step_owed',
        onStepOwed(() => reads.stepOwed()),
      ),
      listened(
        'feature_disabled',
        onFeatureDisabled(() => reads.featureDisabled()),
      ),
    ]).then(startReads, startReads);
    return () => {
      gone = true;
      for (const stopped of stops) {
        stopped();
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
            {/* The panel takes the spinner's place by itself (UI-10). */}
            <div role="alert" className="flex flex-col gap-5">
              <h1 className="type-title">{say.unreachable}</h1>
              <p className="type-body text-ink-2">{say.checkConnection}</p>
            </div>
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
          <Held value={read.session}>
            <Holder value={reads.holdGiven}>
              <Reader value={reads.readAgain}>
                <CapabilitiesReader value={reads.askedForCapabilities}>
                  <Frames value={reads.askForFrames}>{children}</Frames>
                </CapabilitiesReader>
              </Reader>
            </Holder>
          </Held>
        </HeldCapabilities>
      );
  }
}

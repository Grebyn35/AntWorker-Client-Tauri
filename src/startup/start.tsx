// The start of the window: it reads the deployment's capabilities, then the session that the
// shell takes up, and shows the start-up screen of `Screen-02-Start-up.dc.html` until it has read
// both.

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { Capabilities, Frame, Session } from '../contract';
import {
  type LostFocus,
  listened,
  onFeatureDisabled,
  onFrame,
  onSessionEnded,
  onStepOwed,
  type SessionRead,
  useLostFocus,
  write,
} from '../shell';
import { idOf, type Read, type ReadAgainEnd, Reads } from './reads';
import { Starting, Unreachable } from './start_screen';

/** The capabilities that the start read, which a read again changes (ARCH-13). */
const HeldCapabilities = createContext<Capabilities | null>(null);

/**
 * The session that the start read, which the shell's message, a read again and a session that an
 * area's answer gave change (ARCH-13).
 */
const Held = createContext<SessionRead | null>(null);

/** What holds a session that an answer of the API gave, or none (STARTUP-024). */
const Holder = createContext<Reads['holdGiven'] | null>(null);

/** What has something of an area's called as the session ends (STARTUP-035). */
const Ends = createContext<Reads['untilSessionEnds'] | null>(null);

/** What reads the session again where an area asks for it (STARTUP-027). */
const Reader = createContext<((ended?: (end: ReadAgainEnd) => void) => void) | null>(null);

/** What reads the capabilities again where an area asks for it (STARTUP-029). */
const CapabilitiesReader = createContext<Reads['askedForCapabilities'] | null>(null);

/** What gives an area the frames of a name that it asks for (STARTUP-030). */
const Frames = createContext<((event: Frame['event'], handler: (frame: Frame) => void) => () => void) | null>(
  null,
);

/**
 * What the start holds of the focus of the `Try again` of its panel, and of the panel of what it
 * draws ({@link useStartsFocus}).
 */
const PanelsFocus = createContext<LostFocus | null>(null);

/**
 * The focus that the `Try again` of the panel `Can't reach the server` lost, which the start holds
 * for its own panel and for the one of `Waits`, since the second may show again what a press on the
 * first asked for (STARTUP-003, STARTUP-032). Throws in what `Start` doesn't draw.
 */
export function useStartsFocus(): LostFocus {
  const focus = use(PanelsFocus);
  if (focus === null) {
    throw new Error("the focus of the start-up screen's panel is held by the start");
  }
  return focus;
}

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
 * held (STARTUP-024). The answer is of the session that the window held as what calls this was last
 * drawn: where the window doesn't hold that one any more, as where it ended meanwhile, the answer
 * changes nothing, but that no session takes the place of one that ended (STARTUP-036). It reads the
 * session again where the session given owes neither the proof of its email address nor the setup of a second
 * factor, while the session held owed one of them (STARTUP-026), and the capabilities again where the
 * session given owes the proof of an address while they say that no email is sent (STARTUP-028), in
 * what `Start` draws once it has read the session. Throws in what `Start` doesn't draw.
 */
export function useHoldSession(): (session: Session | null) => void {
  const hold = use(Holder);
  if (hold === null) {
    throw new Error('a session is held by what the start draws once it has read the session');
  }
  const of = idOf(useSession());
  return useCallback((session) => hold(of, session), [hold, of]);
}

/**
 * What has the function that it is given called, once, as the session that the window held as what calls
 * this was last drawn ends, or is given up, as by a sign-out, and at once where the window doesn't hold it
 * any more, or held none: what takes away a thing of the session's that nothing else takes with it, such as a toast that
 * names the person's address (STARTUP-035), in what `Start` draws once it has read the session. Throws in
 * what `Start` doesn't draw.
 */
export function useUntilSessionEnds(): (end: () => void) => void {
  const untilSessionEnds = use(Ends);
  if (untilSessionEnds === null) {
    throw new Error('the end of the session is told by what the start draws once it has read the session');
  }
  const of = idOf(useSession());
  return useCallback((end) => untilSessionEnds(of, end), [untilSessionEnds, of]);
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
 * that the capabilities that the window holds don't name, and calls the function that it is given,
 * where it is, once that read has ended (STARTUP-029), in what `Start` draws once it has read the
 * session. Throws in what `Start` doesn't draw.
 */
export function useReadCapabilitiesAgain(): (ended?: () => void) => void {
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
 * Gives the log the line `window.drawn`, once, where `ended` says that the start's reads have, and
 * what the start draws then is drawn (STARTUP-033).
 */
function useSaysDrawn(ended: boolean): void {
  const said = useRef(false);
  useEffect(() => {
    if (!ended || said.current) {
      return;
    }
    // In a turn of its own: where an effect of the same drawing threw, the start is gone by then.
    const turn = setTimeout(() => {
      said.current = true;
      write('info', 'window.drawn', {});
    });
    return () => clearTimeout(turn);
  }, [ended]);
}

/**
 * Reads the capabilities, `GET /v1/capabilities`, then asks the shell for the session, and shows
 * the start-up screen until both reads succeed: the spinner while it reads, and a panel that says
 * the server can't be reached where a read fails, whose button reads again what failed
 * (STARTUP-001 to STARTUP-003). Draws `children` once both reads have succeeded, with the
 * capabilities and the session that they gave (STARTUP-004). From its first drawing, it takes
 * the frames of the stream and the shell's messages, each where and when its behavior says: the
 * shell's message that the session ended has it hold a session that ended (STARTUP-009), a frame
 * that says that the stream's replay was cut short has it read the session again (STARTUP-018), as
 * the shell's message that the account owes a step does (STARTUP-021), and the shell's message
 * that a feature is off has it read the capabilities again (STARTUP-022). Once its reads have ended,
 * and what shows then is drawn, it gives the log a line that says so (STARTUP-033).
 */
export function Start({ children }: { readonly children: ReactNode }) {
  const [read, show] = useState<Read>({ kind: 'reading' });
  const [reads] = useState(() => new Reads(show));
  const focus = useLostFocus();
  useSaysDrawn(read.kind !== 'reading');

  useEffect(() => {
    let gone = false;
    // The reads start once the window listens, so that no message of their time goes unheard.
    const startReads = () => {
      if (!gone) {
        reads.start();
      }
    };
    // A message that the window can't listen for is a line of the log, and the start goes on.
    const listeners = [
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
    ];
    Promise.all(listeners.map(({ settled }) => settled)).then(startReads, startReads);
    return () => {
      gone = true;
      for (const { stop } of listeners) {
        stop();
      }
    };
  }, [reads]);

  switch (read.kind) {
    case 'reading':
      return <Starting />;
    case 'failed':
      return <Unreachable tryAgain={() => reads.tryAgain()} focus={focus} />;
    case 'read':
      return (
        <HeldCapabilities value={read.capabilities}>
          <Held value={read.session}>
            <Holder value={reads.holdGiven}>
              <Ends value={reads.untilSessionEnds}>
                <Reader value={reads.readAgain}>
                  <CapabilitiesReader value={reads.askedForCapabilities}>
                    <Frames value={reads.askForFrames}>
                      <PanelsFocus value={focus}>{children}</PanelsFocus>
                    </Frames>
                  </CapabilitiesReader>
                </Reader>
              </Ends>
            </Holder>
          </Held>
        </HeldCapabilities>
      );
  }
}

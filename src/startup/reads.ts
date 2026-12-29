// What the window reads of the API at its start and after it: the deployment's capabilities and
// the session, which the start reads (STARTUP-001 to STARTUP-004), the session again, which a
// frame that says that the stream's replay was cut short, a step that the account owes, a session
// given that owes neither the proof of its address nor the setup of a second factor where the one
// held owed one of them, and an area ask for (STARTUP-018, STARTUP-019, STARTUP-021, STARTUP-026,
// STARTUP-027), and the capabilities
// again, which a feature that is off, a session that owes the proof of an address that no email
// goes to, and an area ask for (STARTUP-022, STARTUP-028, STARTUP-029). It holds the session, or
// none, that an area's answer gave (STARTUP-024), tells each area that asks of the session's end
// (STARTUP-035), and gives each that asks for the frames of a name each such frame that the window
// takes (STARTUP-030).

import type { Capabilities, Frame, Session } from '../contract';
import { type SessionRead, send, session } from '../shell';

/** Where the reads of the start are, and what the window holds once they have succeeded. */
export type Read =
  | { readonly kind: 'reading' }
  | { readonly kind: 'failed'; readonly capabilities: Capabilities | null }
  | { readonly kind: 'read'; readonly capabilities: Capabilities; readonly session: SessionRead };

/** A session that ended (STARTUP-009). */
const ended: SessionRead = { kind: 'ended' };

/** No session, as after a sign-out (STARTUP-024). */
const none: SessionRead = { kind: 'none' };

/**
 * How the read of the session again that an area asked for ended: `unread` where it failed
 * (STARTUP-008), and `read` where it ended otherwise (STARTUP-027).
 */
export type ReadAgainEnd = 'read' | 'unread';

/** The ID of `session`, in small letters, where it is one that the API answered, and `null` where it is none or ended. */
export function idOf(session: SessionRead): string | null {
  return session.kind === 'signed_in' ? session.session.id.toLowerCase() : null;
}

/** Whether `session`'s account owes a step that the API refuses its other requests for (STARTUP-016). */
const owesStep = (session: Session): boolean =>
  session.email_verification_required || session.second_factor_setup_required;

/**
 * The window's reads of the capabilities and of the session, and what they gave, of which it
 * tells `show` at each change. One read of the session is under way at a time, the start's or
 * one again, and one read of the capabilities again, so that the answer of an older read never
 * takes the place of a newer one's.
 */
export class Reads {
  private read: Read = { kind: 'reading' };
  /** Whether a read of the session is under way. */
  private reading = false;
  /** Whether the shell said that the session ended while the read of the session under way was. */
  private endedWhileRead = false;
  /**
   * Whether a read of the session again was asked for while a read of it was under way
   * (STARTUP-018, STARTUP-021, STARTUP-026, STARTUP-027).
   */
  private again = false;
  /** Whether a read of the capabilities again is under way. */
  private readingCapabilities = false;
  /**
   * Whether the shell said that a feature is off while a read of the capabilities again was under
   * way, or before the window held what the start read.
   */
  private capabilitiesAgain = false;
  /**
   * What the areas that asked for a read of the capabilities again wait with for its end, which the
   * next such read that begins takes (STARTUP-029).
   */
  private capabilitiesAsks: (() => void)[] = [];
  /**
   * How many sessions, or none, the areas have given the window (STARTUP-024): a read of the
   * session again that began before the last of them holds nothing once it ends.
   */
  private given = 0;
  /**
   * What the areas that asked for a read of the session again wait with for its end, which the
   * next read of the session that begins takes (STARTUP-027).
   */
  private asks: ((end: ReadAgainEnd) => void)[] = [];
  /** What the areas have called as the session that the window holds ends (STARTUP-035). */
  private ends: (() => void)[] = [];

  constructor(private readonly show: (read: Read) => void) {}

  /** Reads the capabilities, then the session (STARTUP-001). */
  start(): void {
    this.readCapabilities();
  }

  /**
   * Reads again what failed: the session alone where its read failed, and otherwise the
   * capabilities, and then the session (STARTUP-003).
   */
  tryAgain(): void {
    if (this.read.kind === 'failed' && this.read.capabilities !== null) {
      this.readSession(this.read.capabilities);
    } else {
      this.readCapabilities();
    }
  }

  /**
   * Holds a session that ended, as the shell says, in place of the session that the API answered,
   * where the window holds one, and as the answer of the read of the session that is under way
   * (STARTUP-009).
   */
  sessionEnded(): void {
    if (this.reading) {
      this.endedWhileRead = true;
    }
    if (this.read.kind === 'read' && this.read.session.kind === 'signed_in') {
      this.hold({ ...this.read, session: ended });
    }
  }

  /**
   * Holds `session`, which an answer of the API gave, as the session that the API answered, or no
   * session where `session` is `null`, in place of the session held, once the window holds what the
   * start read (STARTUP-024). `of` is the ID of the session that the answer is of, as `idOf` gives it, or
   * `null` where it is of none, as a sign-in's: where the window doesn't hold that one any more, the
   * answer comes too late, and changes nothing, but that no session takes the place of one that ended
   * (STARTUP-036).
   * Reads the session again where the session held owed the proof of its email address or the setup of a
   * second factor and `session` owes neither (STARTUP-026), and the capabilities again where `session`
   * owes the proof of an address while they say that no email is sent (STARTUP-028).
   */
  readonly holdGiven = (of: string | null, session: Session | null): void => {
    if (this.read.kind !== 'read') {
      return;
    }
    const held = this.read.session;
    const id = idOf(held);
    if (of !== null && id !== of && (session !== null || id !== null)) {
      return;
    }
    this.given += 1;
    if (session === null) {
      this.hold({ ...this.read, session: none });
      return;
    }
    this.hold({ ...this.read, session: { kind: 'signed_in', session } });
    if (held.kind === 'signed_in' && owesStep(held.session) && !owesStep(session)) {
      this.readSessionAgain();
    }
    this.checkProofOfAddress();
  };

  /**
   * Reads the session again, as a frame that says that the replay was cut short does, where an
   * area asks for it, and calls `ended`, where it is given, once the first read of the session that
   * begins after the ask has ended (STARTUP-027).
   */
  readonly readAgain = (ended?: (end: ReadAgainEnd) => void): void => {
    if (ended !== undefined) {
      this.asks.push(ended);
    }
    this.readSessionAgain();
  };

  /**
   * Has `end` be called, once, as the session whose ID is `of`, as `idOf` gives it, has ended, or is given up,
   * and at once where the window doesn't hold it any more, or where `of` is `null` (STARTUP-035).
   */
  readonly untilSessionEnds = (of: string | null, end: () => void): void => {
    if (of !== null && this.read.kind === 'read' && idOf(this.read.session) === of) {
      this.ends.push(end);
    } else {
      end();
    }
  };

  /** The handlers of the areas that asked for frames, by the name of the frames (STARTUP-030). */
  private readonly asked = new Map<Frame['event'], Set<(frame: Frame) => void>>();

  /**
   * Takes a frame of the stream: one `stream.opened` that says that the stream's replay was cut
   * short has the window read the session again (STARTUP-018), and each handler that asked for
   * frames of its name gets it (STARTUP-030).
   */
  frame(frame: Frame): void {
    if (frame.event === 'stream.opened' && frame.data.truncated) {
      this.readSessionAgain();
    }
    for (const handler of [...(this.asked.get(frame.event) ?? [])]) {
      handler(frame);
    }
  }

  /**
   * Gives `handler` each frame named `event` that the window takes from now on, until the function
   * that this returns is called (STARTUP-030).
   */
  readonly askForFrames = (event: Frame['event'], handler: (frame: Frame) => void): (() => void) => {
    const handlers = this.asked.get(event) ?? new Set();
    handlers.add(handler);
    this.asked.set(event, handlers);
    return () => {
      handlers.delete(handler);
    };
  };

  /**
   * Reads the session again, as a frame that says that the replay was cut short does, where the
   * shell says that the account owes a step (STARTUP-021).
   */
  stepOwed(): void {
    this.readSessionAgain();
  }

  /**
   * Reads the capabilities again where the window holds the session that the API answered, whose
   * account owes the proof of its email address, while the capabilities that it holds have the
   * feature `email` off, which no session of a deployment that sends no email owes (STARTUP-028).
   */
  private checkProofOfAddress(): void {
    if (
      this.read.kind === 'read' &&
      this.read.session.kind === 'signed_in' &&
      this.read.session.session.email_verification_required &&
      !this.read.capabilities.features.email
    ) {
      this.readCapabilitiesAgain();
    }
  }

  /**
   * Reads the capabilities again, where the shell says that a feature is off: at once where the
   * window holds what the start read and reads no capabilities again, once the read again under
   * way has ended, and otherwise once the window holds what the start read (STARTUP-022).
   */
  featureDisabled(): void {
    this.readCapabilitiesAgain();
  }

  /**
   * Reads the capabilities again where an area asks for it, as {@link Reads.featureDisabled} does, and
   * calls `ended`, where it is given, once the first such read that begins after the ask has ended,
   * whether or not it gave the capabilities (STARTUP-029).
   */
  readonly askedForCapabilities = (ended?: () => void): void => {
    if (ended !== undefined) {
      this.capabilitiesAsks.push(ended);
    }
    this.readCapabilitiesAgain();
  };

  private hold(read: Read): void {
    this.read = read;
    this.show(read);
    if (read.kind === 'read' && read.session.kind !== 'signed_in') {
      const { ends } = this;
      this.ends = [];
      for (const end of ends) {
        end();
      }
    }
  }

  private readCapabilities(): void {
    this.hold({ kind: 'reading' });
    send({ operation: 'GET /v1/capabilities' }).then(
      (answer) => this.readSession(answer.body),
      () => this.hold({ kind: 'failed', capabilities: null }),
    );
  }

  /** The start's read of the session, after its read of `capabilities`. */
  private readSession(capabilities: Capabilities): void {
    this.hold({ kind: 'reading' });
    this.askForSession(
      (answer) => {
        this.hold({ kind: 'read', capabilities, session: answer });
        if (this.capabilitiesAgain) {
          this.readCapabilitiesAgain();
        } else {
          this.checkProofOfAddress();
        }
      },
      () => this.hold({ kind: 'failed', capabilities }),
    );
  }

  /**
   * Reads the capabilities again where the window holds what the start read and no read of them
   * again is under way, and otherwise has them read again once it does. The capabilities that the
   * window holds stay where the read fails (STARTUP-022).
   */
  private readCapabilitiesAgain(): void {
    if (this.read.kind !== 'read' || this.readingCapabilities) {
      this.capabilitiesAgain = true;
      return;
    }
    this.readingCapabilities = true;
    this.capabilitiesAgain = false;
    const asks = this.capabilitiesAsks;
    this.capabilitiesAsks = [];
    const ended = (capabilities: Capabilities | null) => {
      if (capabilities !== null && this.read.kind === 'read') {
        this.hold({ ...this.read, capabilities });
      }
      this.readingCapabilities = false;
      for (const ask of asks) {
        ask();
      }
      if (this.capabilitiesAgain) {
        this.readCapabilitiesAgain();
      }
    };
    send({ operation: 'GET /v1/capabilities' }).then(
      (answer) => ended(answer.body),
      () => ended(null),
    );
  }

  /**
   * Reads the session again, where the window holds a session that the API answered: at once
   * where no read of the session is under way, and otherwise once that read has ended. The
   * session that the window holds stays where the read fails (STARTUP-018, STARTUP-019), and where
   * an area gave the window a session, or none, while the read was under way (STARTUP-024). The
   * read takes the asks of the areas that wait for it, which it tells of its end, and where the
   * window holds no session that the API answered, it reads nothing, and tells them so at once
   * (STARTUP-027).
   */
  private readSessionAgain(): void {
    if (this.reading) {
      this.again = true;
      return;
    }
    const asks = this.asks;
    this.asks = [];
    const tell = (end: ReadAgainEnd) => {
      for (const ask of asks) {
        ask(end);
      }
    };
    if (this.read.kind !== 'read' || this.read.session.kind !== 'signed_in') {
      tell('read');
      return;
    }
    const given = this.given;
    this.askForSession(
      (answer) => {
        if (this.read.kind === 'read' && this.given === given) {
          this.hold({ ...this.read, session: answer });
          this.checkProofOfAddress();
        }
        tell('read');
      },
      () => tell('unread'),
    );
  }

  /**
   * Asks the shell for the session, and gives `answered` its answer, or a session that ended
   * where the shell said so while it was read, or calls `failed` where the read failed. Then reads
   * the session again where a read again was asked for while it was read.
   */
  private askForSession(answered: (answer: SessionRead) => void, failed: () => void): void {
    this.reading = true;
    this.endedWhileRead = false;
    this.again = false;
    session().then(
      (answer) => this.readEnded(() => answered(this.endedWhileRead ? ended : answer)),
      () => this.readEnded(failed),
    );
  }

  /**
   * Ends the read of the session under way with `end`, and reads the session again where a read
   * again was asked for while it was under way.
   */
  private readEnded(end: () => void): void {
    end();
    const again = this.again;
    this.reading = false;
    this.endedWhileRead = false;
    this.again = false;
    if (again) {
      this.readSessionAgain();
    }
  }
}

// What the window reads of the API at its start and after it: the deployment's capabilities and
// the session, which the start reads (STARTUP-001 to STARTUP-004), and the session again, which a
// frame of the stream asks for (STARTUP-018, STARTUP-019).

import type { Capabilities, Frame } from '../contract';
import { type SessionRead, send, session } from '../shell';

/**
 * The session that the window holds (ARCH-13): none, one that ended, or the session that the API
 * answered, with its user's ID and the steps that its account owes.
 */
export type HeldSession = SessionRead;

/** Where the reads of the start are, and what the window holds once they have succeeded. */
export type Read =
  | { readonly kind: 'reading' }
  | { readonly kind: 'failed'; readonly capabilities: Capabilities | null }
  | { readonly kind: 'read'; readonly capabilities: Capabilities; readonly session: HeldSession };

/** A session that ended (STARTUP-009). */
const ended: HeldSession = { kind: 'ended' };

/**
 * The window's reads of the capabilities and of the session, and what they gave, of which it
 * tells `show` at each change. One read of the session is under way at a time, the start's or
 * one again, so that the answer of an older read never takes the place of a newer one's.
 */
export class Reads {
  private read: Read = { kind: 'reading' };
  /** Whether a read of the session is under way. */
  private reading = false;
  /** Whether the shell said that the session ended while the read of the session under way was. */
  private endedWhileRead = false;
  /** Whether a frame asked for the session to be read again while a read of it was under way. */
  private again = false;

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
   * Holds a session that ended, as the shell says, in place of the one held, and as the answer
   * of the read of the session that is under way (STARTUP-009).
   */
  sessionEnded(): void {
    if (this.reading) {
      this.endedWhileRead = true;
    }
    if (this.read.kind === 'read') {
      this.hold({ ...this.read, session: ended });
    }
  }

  /**
   * Takes a frame of the stream: one `stream.opened` that says that the stream's replay was cut
   * short has the window read the session again (STARTUP-018).
   */
  frame(frame: Frame): void {
    if (frame.event === 'stream.opened' && frame.data.truncated) {
      this.readSessionAgain();
    }
  }

  private hold(read: Read): void {
    this.read = read;
    this.show(read);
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
      (answer) => this.hold({ kind: 'read', capabilities, session: answer }),
      () => this.hold({ kind: 'failed', capabilities }),
    );
  }

  /**
   * Reads the session again, where the window holds a session that the API answered: at once
   * where no read of the session is under way, and otherwise once that read has ended. The
   * session that the window holds stays where the read fails (STARTUP-018, STARTUP-019).
   */
  private readSessionAgain(): void {
    if (this.reading) {
      this.again = true;
      return;
    }
    if (this.read.kind !== 'read' || this.read.session.kind !== 'signed_in') {
      return;
    }
    this.askForSession(
      (answer) => {
        if (this.read.kind === 'read') {
          this.hold({ ...this.read, session: answer });
        }
      },
      () => undefined,
    );
  }

  /**
   * Asks the shell for the session, and gives `answered` its answer, or a session that ended
   * where the shell said so while it was read, or calls `failed` where the read failed. Then reads
   * the session again where a frame asked for that while it was read.
   */
  private askForSession(answered: (answer: HeldSession) => void, failed: () => void): void {
    this.reading = true;
    this.endedWhileRead = false;
    this.again = false;
    session().then(
      (answer) => this.readEnded(() => answered(this.endedWhileRead ? ended : answer)),
      () => this.readEnded(failed),
    );
  }

  /** Ends the read of the session under way with `end`, and reads it again where a frame asked. */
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

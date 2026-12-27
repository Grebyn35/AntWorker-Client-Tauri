// The answers to the window's listening for the shell's messages that a test holds back, which the
// stand-in for the shell (`shell.ts`) gives the window once the test lets it.

import { deferred } from './page';

/** The message that `input`, of Tauri's command that listens for one or of the one that stops, names. */
export const messageOf = (input: unknown): string => String(Reflect.get(Object(input), 'event'));

/** What holds the answers of `plugin:event|listen`, while a test has it hold them. */
export class HeldListens {
  /**
   * The message of each answer that this holds, with what gives the window the answer, in the order in
   * which the window asked for them, and `null` while it holds none back.
   */
  private held: { readonly message: string; readonly gives: () => void }[] | null = null;

  /** Holds each answer that the window asks for from here on, until {@link release} or {@link releaseAll}. */
  hold(): void {
    this.held ??= [];
  }

  /** What the window gets for the `input` of a listen that `answer` answers: at once, or once a test lets it. */
  answered(input: unknown, answer: () => Promise<unknown>): Promise<unknown> {
    if (this.held === null) {
      return answer();
    }
    const answers = answer();
    const given = deferred<unknown>();
    this.held.push({ message: messageOf(input), gives: () => given.resolve(answers) });
    return given.promise;
  }

  /** Gives the window the answer that this holds for the message `message`, and holds the others. */
  release(message: string): void {
    const held = this.held?.find((listen) => listen.message === message);
    if (held === undefined) {
      throw new Error(`the stand-in for the shell holds no listen for ${message}`);
    }
    this.held = this.held?.filter((listen) => listen !== held) ?? null;
    held.gives();
  }

  /** Gives the window each answer that this holds, in their order, and holds none from here on. */
  releaseAll(): void {
    const held = this.held ?? [];
    this.held = null;
    for (const { gives } of held) {
      gives();
    }
  }
}

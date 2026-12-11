// The stand-in for the shell in a window test (TEST-03): it answers the bridge's commands with
// what a test gives it, records what the window sent, and sends the shell's messages.

import { emit } from '@tauri-apps/api/event';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { waitFor } from '@testing-library/dom';
import { testPage } from './page';

/** A command that the window sent. */
export interface Sent {
  /** The command's name, without the area's prefix. */
  readonly command: string;
  readonly input: unknown;
}

/** What answers a command: a function of the command's input that gives the answer, or a promise of it. */
type Answer = (input: unknown) => unknown;

/** The stand-in for the shell, which a test tells what to answer. */
export class StandInShell {
  /** Each command of the `shell` area that the window sent, in the order in which it sent them. */
  readonly sent: Sent[] = [];
  private readonly answers = new Map<string, Answer>();

  constructor() {
    mockIPC(
      (name, input) => {
        const command = name.replace('plugin:shell|', '');
        this.sent.push({ command, input });
        const answer = this.answers.get(command);
        if (answer === undefined) {
          throw new Error(`the stand-in for the shell has no answer for ${name}`);
        }
        return answer(input);
      },
      { shouldMockEvents: true },
    );
  }

  /** Answers `command` with what `answer` gives, from here on. */
  answer(command: string, answer: Answer): void {
    this.answers.set(command, answer);
  }

  /** Sends the window a message, as the shell does unasked. */
  async send(message: string, payload: unknown): Promise<void> {
    await emit(message, payload);
  }

  /** The inputs of each `command` that the window sent. */
  inputsOf(command: string): unknown[] {
    return this.sent.filter((sent) => sent.command === command).map((sent) => sent.input);
  }

  /** Waits until the window has sent `command` `times` times. */
  async sentTimes(command: string, times: number): Promise<void> {
    await waitFor(() => {
      if (this.inputsOf(command).length < times) {
        throw new Error(`the window sent ${command} fewer than ${times} times`);
      }
    });
  }
}

/** The window's code, started on a stand-in for the shell, in a page of the test's own. */
export interface Started {
  readonly shell: StandInShell;
  /** The page whose uncaught errors are the test's own. */
  readonly page: Window;
  /** The element that the window's code draws in. */
  readonly root: HTMLElement;
}

/**
 * Starts the window's code, `start`, in a page of the test's own, on a stand-in for the shell
 * that answers the question for the ready update with `ready` and takes each line of the log.
 */
export function startOnStandIn(
  start: (page: Window, root: HTMLElement) => void,
  ready: { version: string } | null = null,
): Started {
  const shell = new StandInShell();
  shell.answer('update_status', () => ready);
  shell.answer('log', () => null);
  const { page, root } = testPage();
  start(page, root);
  return { shell, page, root };
}

/** Takes the stand-in away, after a test. */
export function removeStandInShell(): void {
  clearMocks();
}

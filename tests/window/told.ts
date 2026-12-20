// What the window tests of a part that listens for a message of the shell, and asks the shell once
// it listens, as `shell`'s `useToldOrAsked` does, share: how a test reads that the part stopped
// listening with no line of the log.

import { waitFor } from '@testing-library/dom';
import { expect } from 'vitest';
import type { StandInShell } from './shell';

/**
 * Waits until `shell` took the stop of the window's listener of the shell's message `message`, and
 * fails unless no input of the log that `shell` took then holds `message`, read as JSON.
 */
export async function expectStoppedWithNoLine(shell: StandInShell, message: string): Promise<void> {
  await waitFor(() => expect(shell.stopped).toContain(message));
  expect(shell.inputsOf('log').filter((input) => JSON.stringify(input).includes(message))).toEqual([]);
}

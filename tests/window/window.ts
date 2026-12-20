// The window's composition file, `src/main.ts`, started in a window test, as the app's page
// starts it, a stand-in for the shell for it to start on, and the window that it drew, taken away.

import { waitFor } from '@testing-library/dom';
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { expect, vi } from 'vitest';
import type { formatDate } from '../../src/components';
import { answerTheWindowFramesReads } from './frame_reads';
import { type Reply, type SessionReply, type StandInShell, shellTakingLines } from './shell';
import { giveSystemTheme } from './system';
import { answerTheWindowFrame } from './window_frame';

/** The roots that the window's composition file drew the window in, since `undrawTheWindow` last took it away. */
const roots: Root[] = [];

/**
 * The bound of a test that imports the window's composition file within the test, which so reads
 * the window's whole code, where a file's own imports are read before its tests start: such an
 * import took more than vitest's 5 seconds on CI's macOS on Intel's chips.
 */
export const IMPORT_BOUND = { timeout: 30_000 };

/** What the shell answers where the device keeps nothing that the person chose: the system's theme, and a sidebar that is not folded. */
export const NOTHING_CHOSEN = { theme: 'system', sidebar_folded: false } as const;

/**
 * A stand-in for the shell that the window's composition file starts on: it takes each line of the
 * log, answers no region and nothing chosen on the device, gives each read of the capabilities
 * `reads`, and each ask for the session the next of `sessions`, or no session, answers what the
 * window's frame asks the shell as `answerTheWindowFrame` does, with no update ready and a stream
 * that doesn't reconnect, and answers the reads of the window's frame's areas as
 * `answerTheWindowFramesReads` does, with the account of Olivia Owner and the workspace Acme.
 */
export function shellOfTheWindow(reads: Reply, ...sessions: SessionReply[]): StandInShell {
  const shell = shellTakingLines();
  shell.answer('region', () => null);
  shell.answer('chosen', () => NOTHING_CHOSEN);
  answerTheWindowFrame(shell);
  answerTheWindowFramesReads(shell);
  shell.replies('GET /v1/capabilities', reads);
  shell.sessions(...(sessions.length === 0 ? [{ kind: 'none' as const }] : sessions));
  return shell;
}

/**
 * Starts the window's composition file anew, in a page that holds the element that it draws the
 * app in, and whose root holds no theme, on the stand-in for the shell that the test made, and on
 * a system whose setting is dark where `systemDark` holds, and light otherwise (`system.ts`), and
 * gives the `formatDate` that it draws the window with. The composition file draws the window
 * outside `act`, so the effects of what it drew can run after a test's next step: a test waits for
 * what that step shows, with `findBy` or `waitFor`, rather than reading the page at once.
 */
export async function startTheWindow({ systemDark = false } = {}): Promise<typeof formatDate> {
  const app = document.createElement('div');
  app.id = 'app';
  document.body.replaceChildren(app);
  delete document.documentElement.dataset.theme;
  giveSystemTheme(window, systemDark);
  vi.resetModules();
  // The composition file keeps the root that it draws the window in to itself, so the test keeps
  // each root that the file makes, which `undrawTheWindow` unmounts.
  vi.doMock('react-dom/client', async (original) => {
    const client = await original<typeof import('react-dom/client')>();
    return {
      ...client,
      createRoot: (...made: Parameters<typeof client.createRoot>): Root => {
        const root = client.createRoot(...made);
        roots.push(root);
        return root;
      },
    };
  });
  try {
    await import('../../src/main');
  } finally {
    vi.doUnmock('react-dom/client');
  }
  const components = await import('../../src/components');
  return components.formatDate;
}

/**
 * Takes away, in `act`, each window that `startTheWindow` drew since this last ran, so that what
 * it ends as it goes, such as a listener of a message of the shell, or a timer of the code boxes,
 * which reads the page, ends while the test's page and its stand-in for the shell are there:
 * `removeStandInShell` calls this before it takes the stand-in away.
 */
export function undrawTheWindow(): void {
  if (roots.length > 0) {
    act(() => {
      for (const root of roots.splice(0)) {
        root.unmount();
      }
    });
  }
}

/**
 * Waits until the start that the window drew on `shell` listens for the shell's messages: it reads
 * the capabilities once it listens (STARTUP-023), and a test that ended before then would take the
 * stand-in away while a listen is under way.
 */
export async function startListens(shell: StandInShell): Promise<void> {
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(1));
}

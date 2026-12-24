// The window's composition file, `src/main.ts`, started in a window test, as the app's page
// starts it, and a stand-in for the shell for it to start on. `composition.ts` keeps the window that
// it drew, which the stand-in takes away as it goes.

import { screen, waitFor } from '@testing-library/dom';
import type { Root } from 'react-dom/client';
import { expect, vi } from 'vitest';
import type { formatDate } from '../../src/components';
import { keepTheWindowsRoot } from './composition';
import { settled } from './draw';
import { type Reply, type SessionReply, type StandInShell, shellTakingLines } from './shell';
import { answerTheStart } from './start';
import { giveSystemTheme } from './system';
import { answerTheWindowFrame } from './window_frame';
import { answerTheWindowFramesReads } from './window_frame_reads';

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
  answerTheStart(shell, [reads], sessions);
  return shell;
}

/**
 * Calls `read` once, as React has put the first node of a first drawing into `app`, which it does by
 * `appendChild`, before any effect of that drawing runs.
 */
function readAtTheFirstNode(app: HTMLElement, read: () => void): void {
  const append = app.appendChild.bind(app);
  app.appendChild = <T extends Node>(node: T): T => {
    app.appendChild = append;
    append(node);
    read();
    return node;
  };
}

/**
 * Starts the window's composition file anew, in a page that holds the element that it draws the
 * app in, and whose root holds no theme, on the stand-in for the shell that the test made, and on
 * a system whose setting is dark where `systemDark` holds, and light otherwise (`system.ts`), with
 * `shows`, where it is given, in that element, as the page holds its own spinner, and gives the
 * `formatDate` that it draws the window with. It calls `atFirstDrawing`, where it is given, with
 * that `formatDate`, as the first element that the window draws comes into the page, before any
 * effect of that drawing runs. The composition file draws the window outside `act`, so the effects
 * of what it drew can run after a test's next step: a test waits for what that step shows, with
 * `findBy` or `waitFor`, rather than reading the page at once.
 */
export async function startTheWindow({
  systemDark = false,
  shows,
  atFirstDrawing,
}: {
  readonly systemDark?: boolean;
  readonly shows?: Element;
  readonly atFirstDrawing?: (format: typeof formatDate) => void;
} = {}): Promise<typeof formatDate> {
  const app = document.createElement('div');
  app.id = 'app';
  app.replaceChildren(...(shows === undefined ? [] : [shows]));
  document.body.replaceChildren(app);
  delete document.documentElement.dataset.theme;
  giveSystemTheme(window, systemDark);
  vi.resetModules();
  // The composition file keeps the root that it draws the window in to itself, so the test keeps
  // each root that the file makes, which `undrawTheWindow` of `composition.ts` unmounts.
  vi.doMock('react-dom/client', async (original) => {
    const client = await original<typeof import('react-dom/client')>();
    return {
      ...client,
      createRoot: (...made: Parameters<typeof client.createRoot>): Root => {
        const root = client.createRoot(...made);
        keepTheWindowsRoot(root);
        return root;
      },
    };
  });
  try {
    // The window may be drawn before the import of its composition file ends, so what it is drawn
    // with is imported first.
    const { formatDate: format } = await import('../../src/components');
    if (atFirstDrawing !== undefined) {
      readAtTheFirstNode(app, () => atFirstDrawing(format));
    }
    await import('../../src/main');
    return format;
  } finally {
    vi.doUnmock('react-dom/client');
  }
}

/**
 * Waits until the start that the window drew on `shell` listens for the shell's messages: it reads
 * the capabilities once it listens (STARTUP-023), and a test that ended before then would take the
 * stand-in away while a listen is under way.
 */
export async function startListens(shell: StandInShell): Promise<void> {
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).not.toEqual([]));
}

/**
 * Starts the window's composition file on `shell`, as {@link startTheWindow} does, and waits until
 * its start has sent the first read of the capabilities ({@link startListens}), so that the start-up
 * screen shows, then until its spinner shows no more, and until a turn of the event loop has passed.
 */
export async function startedPastTheSpinner(shell: StandInShell): Promise<void> {
  await startTheWindow();
  await startListens(shell);
  await waitFor(() => expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull());
  await settled();
}

/**
 * Waits until the window that the test started on `shell`, whose read of the capabilities waits,
 * shows the start-up screen's spinner, and its start listens for the shell's messages
 * ({@link startListens}), and gives the spinner.
 */
export async function startUpScreen(shell: StandInShell): Promise<HTMLElement> {
  const spinner = await screen.findByRole('status', { name: 'Starting' });
  await startListens(shell);
  return spinner;
}

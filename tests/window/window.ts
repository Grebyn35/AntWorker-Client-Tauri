// The window's composition file, `src/main.ts`, started in a window test, as the app's page
// starts it.

import { waitFor } from '@testing-library/dom';
import { expect, vi } from 'vitest';
import type { formatDate } from '../../src/components';
import type { StandInShell } from './shell';

/**
 * The bound of a test that imports the window's composition file within the test, which so reads
 * the window's whole code, where a file's own imports are read before its tests start: such an
 * import took more than vitest's 5 seconds on CI's macOS on Intel's chips.
 */
export const IMPORT_BOUND = { timeout: 30_000 };

/**
 * Starts the window's composition file anew, in a page that holds the element that it draws the
 * app in, on the stand-in for the shell that the test made, and gives the `formatDate` that it
 * draws the window with. The composition file draws the window outside `act`, so the effects of
 * what it drew can run after a test's next step: a test waits for what that step shows, with
 * `findBy` or `waitFor`, rather than reading the page at once.
 */
export async function startTheWindow(): Promise<typeof formatDate> {
  const app = document.createElement('div');
  app.id = 'app';
  document.body.replaceChildren(app);
  vi.resetModules();
  await import('../../src/main');
  const components = await import('../../src/components');
  return components.formatDate;
}

/**
 * Waits until the start that the window drew on `shell` listens for the shell's messages: it reads
 * the capabilities once it listens (STARTUP-023), and a test that ended before then would take the
 * stand-in away while a listen is under way.
 */
export async function startListens(shell: StandInShell): Promise<void> {
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(1));
}

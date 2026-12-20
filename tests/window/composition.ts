// What a window test that starts the window's composition file shares with the stand-in for the
// shell: the bound of such a test, and the roots that the composition file drew the window in, as
// `startTheWindow` of `window.ts` keeps them, with their taking away, which the stand-in does before
// it goes. This file imports no area's code, so that the stand-in, which `draw.ts` imports, reaches
// none through it.

import { act } from 'react';
import type { Root } from 'react-dom/client';

/**
 * The bound of a test that imports the window's composition file within the test, which so reads
 * the window's whole code, where a file's own imports are read before its tests start: such an
 * import took more than vitest's 5 seconds on CI's macOS on Intel's chips.
 */
export const IMPORT_BOUND = { timeout: 30_000 };

/** The roots that the window's composition file drew the window in, since `undrawTheWindow` last took it away. */
const roots: Root[] = [];

/** Keeps `root`, a root that the window's composition file made, for `undrawTheWindow` to unmount. */
export function keepTheWindowsRoot(root: Root): void {
  roots.push(root);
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

// The `shell` area's part of the window: the bridge, the window's logger, and the plain line
// that says an update is ready.
//
// This is the area's index file (ARCH-10).

import { recordUncaughtErrors } from './logger';
import { showUpdateLine } from './update_line';

/**
 * Starts the area in `page`: from here on, an error that nothing caught is a line of the log,
 * and `root` shows the line that says an update is ready, once one is.
 */
export function start(page: Window, root: HTMLElement): void {
  recordUncaughtErrors(page);
  showUpdateLine(root);
}

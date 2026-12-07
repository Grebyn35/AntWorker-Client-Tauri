// The `shell` area's part of the window: the bridge, the window's logger, and the plain line
// that says an update is ready.
//
// This is the area's index file (ARCH-10).

import { recordUncaughtErrors, write } from './logger';
import { showUpdateLine } from './update_line';

/**
 * Starts the area in `page`: the log gets the line that says that the window started, an error
 * that nothing caught is a line of the log from here on, and `root` shows the line that says an
 * update is ready, once one is.
 */
export function start(page: Window, root: HTMLElement): void {
  recordUncaughtErrors(page);
  write('info', 'window.started', {});
  showUpdateLine(root);
}

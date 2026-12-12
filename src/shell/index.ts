// The `shell` area's part of the window: the bridge, through which the other areas send the
// operations of the contract, the window's logger, and the plain line that says an update is
// ready.
//
// This is the area's index file (ARCH-10).

import { recordUncaughtErrors, write } from './logger';

export type { FieldError, SendFailure } from './bridge';
export { send } from './bridge';
export { showUpdateLine } from './update_line';

/**
 * Starts the area in `page`: an error that nothing caught is a line of the log from here on, and
 * the log gets the line that says that the window started.
 */
export function start(page: Window): void {
  recordUncaughtErrors(page);
  write('info', 'window.started', {});
}

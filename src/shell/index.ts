// The `shell` area's part of the window: the bridge, through which the other areas send the
// operations of the contract, ask for the session and take the shell's messages, and through
// which the window's composition file asks for the device's region; the window's logger, through
// which they write the log; the toasts, through which they show a failure, and an action that is
// done, that UI-05 gives a toast; the plain line that says an update is ready; and where a right-click shows a menu.
//
// This is the area's index file (ARCH-10).

import { keepMenusToText } from './context_menu';
import { recordUncaughtErrors, write } from './logger';

export type { SendFailure, SessionRead } from './bridge';
export { onFeatureDisabled, onFrame, onSessionEnded, onStepOwed, region, send, session } from './bridge';
export { write } from './logger';
export { Toasts, toastDone, toastFailure } from './toasts';
export { showUpdateLine } from './update_line';

/**
 * Starts the area in `page`: an error that nothing caught is a line of the log from here on, a
 * right-click shows the webview's menu on a field that takes text and on selected text alone
 * (SHELL-063), and the log gets the line that says that the window started.
 */
export function start(page: Window): void {
  recordUncaughtErrors(page);
  keepMenusToText(page);
  write('info', 'window.started', {});
}

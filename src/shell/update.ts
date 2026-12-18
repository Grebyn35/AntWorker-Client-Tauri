// The update that is ready, as the window's code reads it, and the restart that installs it, with
// the toast where that fails (`Desk-04-Update.dc.html`).

import { onUpdateReady, type ReadyUpdate, restartToUpdate, runningVersion, updateStatus } from './bridge';
import { write } from './logger';
import { toastFailed } from './toasts';
import { type Told, useToldOrAsked } from './told';
import { say } from './words';

/** The shell's message that an update is ready, and its question for the update that is ready. */
const READY: Told<ReadyUpdate | null> = {
  message: 'update_ready',
  listen: onUpdateReady,
  ask: updateStatus,
  unanswered: 'update_status.unanswered',
};

/**
 * The update that is ready to install, or `null` while the shell has said of none (SHELL-012). The
 * hook listens for the shell's message that one is ready, and asks the shell which one is once it
 * listens, or once it can't, as `useToldOrAsked` says, with the lines `message.unheard`,
 * `update_status.unanswered` and `message.unstopped`.
 */
export function useReadyUpdate(): ReadyUpdate | null {
  return useToldOrAsked(null, READY);
}

/**
 * Asks the shell to install the update that is ready, and to open the app again (SHELL-014). The
 * promise settles only where that fails, once it has given the toast that says so, of the version
 * that runs (SHELL-076).
 */
export async function installUpdate(): Promise<void> {
  try {
    await restartToUpdate();
  } catch {
    const running = await runningVersion().catch(() => {
      write('error', 'version.unanswered', {});
      return null;
    });
    toastFailed(say.couldntInstall, running === null ? say.tryAgain : say.stillOnVersion(running));
  }
}

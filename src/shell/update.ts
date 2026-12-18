// The update that is ready, as the window's code reads it, and the restart that installs it, with
// the toast where that fails (`Desk-04-Update.dc.html`).

import { useEffect, useState } from 'react';
import { onUpdateReady, type ReadyUpdate, restartToUpdate, runningVersion, updateStatus } from './bridge';
import { write } from './logger';
import { toastFailed } from './toasts';
import { say } from './words';

/**
 * The update that is ready to install, or `null` while the shell has said of none (SHELL-012). The
 * hook listens for the shell's message that one is ready, and asks the shell which one is once it
 * listens, or once it can't, so that no message of the ask's time goes unheard. An answer to the
 * ask takes the place of no update that a message gave. Where the window can't
 * listen, the log gets the line `message.unheard`, and where the ask fails, `update_status.unanswered`.
 * Once its drawing ends, it stops listening, and where the stop fails, the log gets the line
 * `message.unstopped`.
 */
export function useReadyUpdate(): ReadyUpdate | null {
  const [ready, setReady] = useState<ReadyUpdate | null>(null);
  useEffect(() => {
    let gone = false;
    let stop: (() => void) | null = null;
    const ask = (): void => {
      updateStatus().then(
        (status) => {
          if (!gone && status !== null) {
            setReady((held) => held ?? status);
          }
        },
        () => write('error', 'update_status.unanswered', {}),
      );
    };
    onUpdateReady((update) => {
      if (!gone) {
        setReady(update);
      }
    }).then(
      (stopListening) => {
        const stopped = (): void => {
          stopListening().catch(() => write('error', 'message.unstopped', { message: 'update_ready' }));
        };
        if (gone) {
          stopped();
        } else {
          stop = stopped;
          ask();
        }
      },
      () => {
        write('error', 'message.unheard', { message: 'update_ready' });
        if (!gone) {
          ask();
        }
      },
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  return ready;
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

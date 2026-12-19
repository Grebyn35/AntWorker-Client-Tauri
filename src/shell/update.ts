// The update that is ready, as the window holds it for every screen, and the restart that installs
// it, with the toast where that fails (`Desk-04-Update.dc.html`, ADR-0052).

import {
  createContext,
  createElement,
  type ReactNode,
  use,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onUpdateReady, type ReadyUpdate, restartToUpdate, updateStatus, version } from './bridge';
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
 * Asks the shell to install the update that is ready, and to open the app again (SHELL-014). The
 * promise settles only where that fails, once it has given the toast that says so, of the version
 * that runs (SHELL-076).
 */
export async function installUpdate(): Promise<void> {
  try {
    await restartToUpdate();
  } catch {
    const running = await version().catch(() => {
      write('error', 'version.unanswered', {});
      return null;
    });
    toastFailed(say.couldntInstall, running === null ? say.tryAgain : say.stillOnVersion(running));
  }
}

/** The update that the window holds, and its restart (SHELL-080, SHELL-081). */
export interface Update {
  /** The update that is ready to install, or `null` while the shell has said of none (SHELL-012). */
  readonly ready: ReadyUpdate | null;
  /** Whether a restart that a line asked for is under way. */
  readonly restarting: boolean;
  /** Asks for the restart that installs the update, where no restart is under way. */
  readonly restart: () => void;
}

const Held = createContext<Update | null>(null);

/**
 * Holds, for what it draws, the update that is ready and the restart that installs it (SHELL-080,
 * SHELL-081). It listens for the shell's message that an update is ready, and asks the shell which
 * one is once it listens, or once it can't, as `useToldOrAsked` says, with the lines
 * `message.unheard`, `update_status.unanswered` and `message.unstopped`. It asks for the restart by
 * `installUpdate`, and asks for no other while one is under way, whatever asked for it.
 */
export function HeldUpdate({ children }: { readonly children: ReactNode }) {
  const ready = useToldOrAsked(null, READY);
  const [restarting, setRestarting] = useState(false);
  // Whether a restart is under way, which a second ask in the same turn reads before the state
  // that it set is drawn.
  const underWay = useRef(false);
  const restart = useCallback((): void => {
    if (underWay.current) {
      return;
    }
    underWay.current = true;
    setRestarting(true);
    // `installUpdate` settles only where the restart failed, since the app closes where it doesn't.
    const ended = (): void => {
      underWay.current = false;
      setRestarting(false);
    };
    installUpdate().then(ended, ended);
  }, []);
  const held = useMemo(() => ({ ready, restarting, restart }), [ready, restarting, restart]);
  return createElement(Held, { value: held }, children);
}

/**
 * The update that the window holds, with its restart, or `null` where what reads it is drawn
 * outside `HeldUpdate`, as a window test draws a screen alone, where no line of the update shows.
 */
export function useUpdate(): Update | null {
  return use(Held);
}

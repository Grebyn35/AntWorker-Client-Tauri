// The column and the panel in which the screens before the app stand, with the line under them
// that says an update is ready (`Desk-04-Update.dc.html`, Before the app, ADR-0052).

import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { Link } from '../components';
import { useUpdate } from './update';
import { say } from './words';

/**
 * The line that says an update is ready, under a screen before the app (SHELL-015, SHELL-016): the
 * status that a screen reader hears, from its drawing on, and, while the window holds an update
 * that is ready, `A new version is ready.` with the link `Restart to update`, which takes no press
 * while a restart is under way. Where the restart fails, the link takes focus where the page's body
 * holds it. It draws nothing outside `HeldUpdate`.
 */
function UpdateLine() {
  const update = useUpdate();
  const restarting = update?.restarting ?? false;
  const line = useRef<HTMLParagraphElement>(null);
  // Whether a restart was under way at the drawing before, so that its end shows as a failure: the
  // app closes where the restart doesn't fail.
  const wasRestarting = useRef(restarting);
  useLayoutEffect(() => {
    if (wasRestarting.current && !restarting) {
      const focused = document.activeElement;
      if (focused === null || focused === document.body) {
        line.current?.querySelector<HTMLElement>('[role="link"]')?.focus();
      }
    }
    wasRestarting.current = restarting;
  }, [restarting]);
  if (update === null) {
    return null;
  }
  const { ready } = update;
  return (
    <>
      <p role="status" className="sr-only">
        {ready === null ? '' : say.versionReady(ready.version)}
      </p>
      {ready === null ? null : (
        <p ref={line} className="type-table m-0 text-center text-ink-2">
          <span aria-hidden={true}>{say.newVersionReady}</span>{' '}
          <Link isDisabled={restarting} onPress={update.restart}>
            {say.restartToUpdate}
          </Link>
        </p>
      )}
    </>
  );
}

/**
 * A column in the middle of the window, on `canvas`, which holds `children`, such as the start-up
 * screen's spinner, with the line that says an update is ready 16 pixels under it.
 */
export function BeforeTheApp({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-canvas px-4 py-8">
      {children}
      <UpdateLine />
    </div>
  );
}

/** The panel of a screen before the app, 400 wide, which holds `children`, in the column of {@link BeforeTheApp}. */
export function Panel({ children }: { readonly children: ReactNode }) {
  return (
    <BeforeTheApp>
      <div className="flex w-[400px] flex-col gap-5 rounded-window bg-surface p-8 shadow-card">
        {children}
      </div>
    </BeforeTheApp>
  );
}

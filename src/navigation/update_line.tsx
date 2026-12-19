// The line at the sidebar's foot that says an update is ready, with the button that restarts the
// app to install it (`Desk-04-Update.dc.html`).

import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { Button, Icons, Sidebar, Tooltip } from '../components';
import { useUpdate } from '../shell';
import { say } from './words';

/**
 * The line of the update that the window holds, on the rail where `folded` (NAVIGATION-010 to
 * NAVIGATION-013): none while no update is ready, and otherwise `Update ready` with `Restart`, or
 * on the rail the button of its icon, and the spinner with `Restarting to update` while a restart
 * is under way, or on the rail the spinner alone. The status that a screen reader hears stands in the line from its drawing on.
 * Where a restart fails, the line shows its button again, which takes focus where the page's body
 * holds it. It draws nothing outside `HeldUpdate`.
 */
export function UpdateLine({ folded }: { readonly folded: boolean }) {
  const update = useUpdate();
  const ready = update?.ready ?? null;
  const restarting = update?.restarting ?? false;
  const line = useRef<HTMLDivElement>(null);
  // Whether a restart was under way at the drawing before, so that its end shows as a failure: the
  // app closes where the restart doesn't fail.
  const wasRestarting = useRef(restarting);
  useLayoutEffect(() => {
    if (wasRestarting.current && !restarting) {
      const focused = document.activeElement;
      if (focused === null || focused === document.body) {
        line.current?.querySelector<HTMLElement>('button')?.focus();
      }
    }
    wasRestarting.current = restarting;
  }, [restarting]);
  if (update === null) {
    return null;
  }
  const { restart } = update;
  let heard = '';
  let shown: ReactNode = null;
  if (ready !== null && restarting) {
    heard = say.restartingToUpdate;
    shown = <Sidebar.Line words={<span aria-hidden={true}>{say.restartingToUpdate}</span>} />;
  } else if (ready !== null) {
    heard = say.versionReady(ready.version);
    shown = folded ? (
      <div className="mx-2 flex h-9 items-center">
        <Tooltip>
          <Button
            variant="quiet"
            aria-label={say.restartToUpdateTo(ready.version)}
            className="h-8 w-9 rounded-control p-0 text-ink-2"
            onPress={restart}
          >
            <Icons.ArrowUpCircle />
          </Button>
          <Tooltip.Content placement="right">{say.restartToUpdate}</Tooltip.Content>
        </Tooltip>
      </div>
    ) : (
      <Sidebar.Line
        icon="ArrowUpCircle"
        words={<span aria-hidden={true}>{say.updateReady}</span>}
        control={
          <Button variant="secondary" size="sm" onPress={restart}>
            {say.restart}
          </Button>
        }
      />
    );
  }
  return (
    <div ref={line} className="flex shrink-0 flex-col">
      <p role="status" className="sr-only">
        {heard}
      </p>
      {/* The line fades in as an update first shows, and its parts change in it at once. */}
      {shown === null ? null : <div className="motion-fade-in">{shown}</div>}
    </div>
  );
}

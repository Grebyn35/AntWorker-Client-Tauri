// The bell beside the account's control, which the window's composition file gives the window's frame
// (ARCH-12), with how many invitations wait for the person, and the popover Notifications that it opens, in
// which they answer them (`Nav-03-Sidebar.dc.html`, `Nav-04-Menus.dc.html`, `Dlg-09-Notifications.dc.html`).

import { useCallback, useState } from 'react';
import { Popover, Sidebar, Tooltip } from '../components';
import type { Frame } from '../contract';
import { type Changes, send, useChanges } from '../shell';
import { useFrames } from '../startup';
import { PAGE, useCount } from './count';
import { RECEIVED, useReceived } from './received';
import { ReceivedList } from './received_rows';
import { say } from './words';

/** Reads the first page of the person's invitations, which the bell counts. */
const readFirst = async () => (await send({ operation: RECEIVED, query: { limit: PAGE } })).body;

/** What the popover holds, which is read anew each time that it opens. */
function Notifications({
  changes,
  countAgain,
  close,
}: {
  readonly changes: Changes;
  readonly countAgain: () => void;
  readonly close: () => void;
}) {
  const received = useReceived({ changes, onAnswered: countAgain, onOpened: close });
  return (
    <>
      <h2 className="type-label-strong m-0 px-2 pt-2 pb-1 text-ink">{say.notifications}</h2>
      <ReceivedList
        received={received}
        place="popover"
        // Where none waits any more, the popover itself takes the focus, so that Esc closes it.
        giveFocus={(holder) => holder?.closest<HTMLElement>('[role="dialog"]')?.focus()}
      />
    </>
  );
}

/**
 * The bell, named by how many invitations wait, which counts them as it is drawn, as the popover opens, and
 * again where a frame or an answer may have changed that. Its press opens the popover, which closes once the
 * workspace of an invitation that the person accepted in it is open. An answer that is under way goes on where
 * they close it before, and shows where they open it again.
 */
export function Bell() {
  const [isOpen, setOpen] = useState(false);
  const [waiting, countAgain] = useCount(readFirst, true);
  const changes = useChanges();
  const frame = useCallback(
    (frame: Frame): void => {
      if (frame.event !== 'stream.opened' || frame.data.truncated) {
        countAgain();
      }
    },
    [countAgain],
  );
  useFrames('invitation.received', frame);
  useFrames('invitation.withdrawn', frame);
  useFrames('invitation.turned_down', frame);
  // Who accepts an invitation joins its workspace, which no frame of the invitation says.
  useFrames('membership.created', frame);
  useFrames('stream.opened', frame);
  const close = useCallback(() => setOpen(false), []);
  const name = waiting === null ? say.notifications : say.waiting(waiting);
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={(opens) => {
        setOpen(opens);
        if (opens) {
          countAgain();
        }
      }}
    >
      <Tooltip>
        <Popover.Trigger className="sidebar__action" aria-label={name} aria-haspopup="dialog">
          <Sidebar.ActionLabel icon="Bell" count={waiting} />
        </Popover.Trigger>
        <Tooltip.Content placement="right">{name}</Tooltip.Content>
      </Tooltip>
      <Popover.Content placement="top start" className="w-[336px]">
        <Popover.Dialog aria-label={say.notifications} className="flex flex-col p-1.5">
          <Notifications changes={changes} countAgain={countAgain} close={close} />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

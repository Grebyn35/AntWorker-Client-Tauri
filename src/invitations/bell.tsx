// The bell beside the account's control, which the window's composition file gives the window's frame
// (ARCH-12), with how many invitations wait for the person, and the popover Notifications that it opens, in
// which they answer them (`Nav-03-Sidebar.dc.html`, `Nav-04-Menus.dc.html`, `Dlg-09-Notifications.dc.html`).

import { useCallback, useState } from 'react';
import { Popover, Sidebar, Tooltip } from '../components';
import { useOpening } from '../shell';
import { useHeldInvitations } from './held';
import { useReceived } from './received';
import { ReceivedList } from './received_rows';
import { say } from './words';

/** What the popover holds, which is read anew each time that it opens, and which still shows while it fades out. */
function Notifications({ isOpen, close }: { readonly isOpen: boolean; readonly close: () => void }) {
  return (
    <>
      <h2 className="type-label-strong m-0 px-2 pt-2 pb-1 text-ink">{say.notifications}</h2>
      <ReceivedList received={useReceived(close, isOpen)} place="popover" />
    </>
  );
}

/**
 * The bell, named by how many invitations wait, as `HeldInvitations` counts them, and again as the popover
 * opens. Its press opens the popover, which closes once the workspace of an invitation that the person accepted
 * is open. An answer that is under way goes on where they close it before, and shows where they open it again.
 */
export function Bell() {
  const [isOpen, setOpen] = useState(false);
  const opening = useOpening(isOpen);
  const { waiting, countAgain } = useHeldInvitations();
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
        <Popover.Dialog key={opening} aria-label={say.notifications} className="flex flex-col p-1.5">
          <Notifications isOpen={isOpen} close={close} />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

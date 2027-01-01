// The workspace's control at the top of the window's frame's sidebar, which the window's
// composition file gives the window's frame (NAVIGATION-003, WORKSPACES-002), and which opens the
// switcher (WORKSPACES-004), from whose foot a person creates a workspace (WORKSPACES-046).

import { useState } from 'react';
import { Popover, Sidebar, Tooltip } from '../components';
import { useOpened, useOpening, usePicture } from '../shell';
import { useCapabilities } from '../startup';
import { CreateWorkspace } from './create';
import type { OpenWorkspace } from './held';
import { Switcher } from './switcher';
import { say } from './words';

/** What the workspace's control takes. */
interface WorkspaceControlProps {
  /** The open workspace, or `null` where the person is in none. */
  readonly open: OpenWorkspace | null;
  /** Whether the sidebar is folded to its rail, where the control carries a tooltip of the name. */
  readonly folded: boolean;
  /** Opens `workspace` in the open one's place, as a press of its row in the switcher asks (`SwitcherProps`). */
  readonly onOpen: (workspace: OpenWorkspace, changed: boolean) => void;
}

/**
 * Gives focus to the workspace's control, by the class that the component gives it, where the sidebar shows
 * it, as once a page has gone with the workspace that the person left (UI-10).
 */
export function focusControl(): void {
  document.querySelector<HTMLElement>('.sidebar__workspace')?.focus();
}

/**
 * The control of `open`, which shows the tile of the workspace's picture once the window holds it
 * (SHELL-088), and of the name's first letter until then and where it has none, and the name, and
 * is named `<name>, switch workspace`, or, where `open` is `null`, the placeholder `No workspace`,
 * named so.
 * Its press opens the switcher, a popover (WORKSPACES-002, WORKSPACES-004), and while the deployment lets
 * its users create workspaces, the switcher's button closes it and opens the dialog that creates one, which
 * goes where the deployment lets them no more (WORKSPACES-046).
 */
export function WorkspaceControl({ open, folded, onOpen }: WorkspaceControlProps) {
  const [opened, setOpened] = useState(false);
  const opening = useOpening(opened);
  const { features } = useCapabilities();
  const creation = useOpened(focusControl);
  if (creation.isOpen && !features.workspace_creation) {
    creation.close();
  }
  const shows = open?.name ?? say.noWorkspace;
  const picture = usePicture(open?.picture_url);
  const switcher = (
    <Popover isOpen={opened} onOpenChange={setOpened}>
      <Tooltip isDisabled={!folded}>
        <Popover.Trigger
          className="sidebar__workspace"
          aria-label={open === null ? say.noWorkspace : say.switchWorkspace(open.name)}
          aria-haspopup="dialog"
          data-placeholder={open === null ? 'true' : undefined}
        >
          <Sidebar.WorkspaceLabel
            name={shows}
            placeholder={open === null}
            {...(picture === undefined ? {} : { src: picture })}
          />
        </Popover.Trigger>
        <Tooltip.Content placement="right">{shows}</Tooltip.Content>
      </Tooltip>
      <Popover.Content placement="bottom start" className="w-[256px]">
        <Popover.Dialog key={opening} aria-label={say.switcher} className="flex flex-col gap-px p-1.5">
          <Switcher
            open={open}
            onOpen={onOpen}
            close={() => setOpened(false)}
            onCreate={
              features.workspace_creation
                ? () => {
                    setOpened(false);
                    creation.open(null);
                  }
                : null
            }
          />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
  return (
    <>
      {switcher}
      <CreateWorkspace
        isOpen={creation.isOpen}
        onClose={creation.close}
        onCreated={(workspace) => onOpen(workspace, false)}
      />
    </>
  );
}

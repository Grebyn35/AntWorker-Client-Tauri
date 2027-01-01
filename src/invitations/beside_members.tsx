// What the page Members shows of a workspace's invitations beside the list of its members, which the window's
// composition file gives it (ARCH-12): the tab Invitations, with how many wait, and the page's main button,
// `Invite people` (`App-01-Members.dc.html`, `App-03-Invitations.dc.html`).

import { type ReactNode, useCallback, useRef, useState } from 'react';
import { Button } from '../components';
import type { Frame } from '../contract';
import { type LostFocus, send, useLosesFocus, useLostFocus, useOpened } from '../shell';
import { useCapabilities, useFrames } from '../startup';
import { useMaySend, useRolesBelow } from '../workspaces';
import { PAGE, useCount } from './count';
import { INVITE, InviteSomeone } from './invite';
import { INVITATIONS, isOf, named } from './live';
import { InvitationsTab, type ShownList } from './tab';
import { say } from './words';

/** The tab, as the page Members draws it. */
interface Tab {
  readonly words: string;
  /** How many wait, or `null` where none does, or while that isn't known. */
  readonly count: string | null;
  readonly panel: ReactNode;
}

/** What the page Members takes of the invitations. */
interface Beside {
  /** The tab, or `null` where the person may read no invitations, or the deployment has none. */
  readonly tab: Tab | null;
  /** The button that invites someone, or `null` where the person may invite nobody. */
  readonly action: ReactNode;
}

/** What this takes. */
interface BesideMembersProps {
  readonly workspace: { readonly id: string; readonly name: string };
  /** Gives focus to the first control of the page's list, where the tab's own doesn't show. */
  readonly giveFocus: () => void;
  /** Draws the page with what it is given. */
  readonly children: (beside: Beside) => ReactNode;
}

/** How many invitations of the workspace `workspace` wait, counted while `isOn`, and again where a frame may have changed that, with what counts them again. */
function useWaiting(workspace: string, isOn: boolean) {
  const [waiting, countAgain] = useCount(
    async () =>
      (
        await send({
          operation: INVITATIONS,
          path: { workspace_id: workspace },
          query: { limit: PAGE },
        })
      ).body,
    isOn,
  );
  const frame = useCallback(
    (frame: Frame): void => {
      if (frame.event === 'stream.opened' ? frame.data.truncated : isOf(frame, workspace)) {
        countAgain();
      }
    },
    [workspace, countAgain],
  );
  useFrames('invitation.created', frame);
  useFrames('invitation.cancelled', frame);
  useFrames('invitation.declined', frame);
  // Someone joins by accepting an invitation, which no frame names.
  useFrames('member.joined', frame);
  useFrames('stream.opened', frame);
  return [waiting, countAgain] as const;
}

/** The button that invites someone, which goes as the person may invite nobody any more. */
function InvitePeople({
  onPress,
  focus,
}: {
  readonly onPress: (button: Element) => void;
  readonly focus: LostFocus;
}) {
  return (
    <Button ref={useLosesFocus(focus)} variant="primary" onPress={({ target }) => onPress(target)}>
      {say.invitePeople}
    </Button>
  );
}

/**
 * Draws the page Members of `workspace`, `children`, with the tab Invitations, where the deployment has
 * invitations and the person may read the workspace's, and with `Invite people`, where they may invite
 * someone, at a role below their own, which opens the dialog that does, on either tab. The dialog goes with the
 * permission.
 */
export function BesideMembers({ workspace, giveFocus, children }: BesideMembersProps) {
  const { features } = useCapabilities();
  const maySend = useMaySend();
  const below = useRolesBelow();
  const offered = features.invitations === true;
  const reads = offered && maySend(INVITATIONS);
  const invites = offered && maySend(INVITE) && below.length > 0;
  const [waiting, countAgain] = useWaiting(workspace.id, reads);
  const list = useRef<ShownList>(null);
  // The tab's search field, held so that this is drawn as it comes, and gives it the focus that waits for it.
  const [field, setField] = useState<HTMLInputElement | null>(null);
  const toList = (): void => (field === null ? giveFocus() : field.focus());
  const focus = useLostFocus(toList);
  /** Gives focus to the search field of the tab that shows, now, or once it shows it. */
  const givesOn = (): void => {
    toList();
    focus.lose(null);
  };
  const { isOpen, open, close } = useOpened(givesOn);
  if (isOpen && !invites) {
    close();
  }
  const onSend = () => {
    // The list that shows as the request goes, by whose numbers its answer counts.
    const shown = list.current;
    const at = shown?.sends() ?? 0;
    return (invitation: Parameters<ShownList['answered']>[0]): void => {
      shown?.answered(named(invitation), at);
      countAgain();
    };
  };
  return (
    <>
      {children({
        tab: reads
          ? {
              words: say.invitations,
              count: waiting,
              panel: (
                <InvitationsTab
                  ref={list}
                  workspace={workspace.id}
                  onInvite={invites ? open : null}
                  countAgain={countAgain}
                  takesField={setField}
                  giveFocus={givesOn}
                />
              ),
            }
          : null,
        action: invites ? <InvitePeople onPress={open} focus={focus} /> : null,
      })}
      <InviteSomeone workspace={workspace} isOpen={isOpen} onClose={close} onSend={onSend} />
    </>
  );
}

// What the person does with an invitation of the workspace from its row: gives it another role, sends it again,
// and cancels it, after a confirmation (`App-03-Invitations.dc.html`, `App-04-Invitations-states.dc.html`,
// `Dlg-06-Confirmations.dc.html`).

import { type ReactNode, useRef, useState } from 'react';
import type { Invitation, Role } from '../contract';
import {
  Confirmation,
  changeRow,
  type LiveList,
  type RowAction,
  refusedAs,
  type SendFailure,
  send,
  toastDone,
  toastFailure,
  useAskedOf,
  useGivesFocusOn,
} from '../shell';
import { useMaySend, useRolesBelow } from '../workspaces';
import { useHeldInvitations } from './held';
import { type Asks, INVITATION } from './live';
import { say } from './words';

const CHANGE = 'PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
const SEND_AGAIN = 'POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend';
const CANCEL = 'DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}';

/** What the person may do with one invitation now, and what of it is under way. */
export interface Actions {
  /** The roles that they may have it offer, where there is another than the one that it offers, or none. */
  readonly roles: readonly Role[];
  readonly giveRole: (role: Role) => void;
  /** What else they may do with it, in the order of its menu: send it again, and cancel it, which asks first. */
  readonly others: readonly RowAction[];
  /** What was asked of it and is under way: a change of its role, or what its other menu asked. */
  readonly underWay: 'role' | 'other' | null;
}

/** An invitation that the person was asked whether to cancel, and whether they still are. */
interface Asked {
  readonly invitation: Invitation;
  readonly open: boolean;
}

/** What the tab gives for what the person does. */
interface Does {
  readonly workspace: string;
  readonly live: LiveList<Invitation, Asks>['live'];
  /** Counts the invitations again. */
  readonly countAgain: () => void;
  /** Gives focus to the list's first control, as the confirmation closes of an invitation whose menu has gone. */
  readonly giveFocus: () => void;
}

/** The path of an operation of `invitation`, of the workspace `workspace`. */
const pathOf = (workspace: string, { id }: Invitation) => ({ workspace_id: workspace, invitation_id: id });

/** The names under which what was asked of the invitation `id` is under way. */
const role = (id: string): string => `role ${id}`;
const sent = (id: string): string => `sent ${id}`;
const cancellation = (id: string): string => `cancellation ${id}`;

/** What gives an invitation another role, and what sends it again, with what is under way of an invitation, also since before the tab showed. */
function useChangesOfRows({ workspace, live, countAgain }: Does) {
  const { changing, change } = useHeldInvitations().changes;
  /** Says that what the person asked of an invitation failed, as `title` names it, and counts again where the invitation has gone (UI-06). */
  const failed = (title: string, failure: SendFailure): void => {
    if (refusedAs(failure, 'invitations.not_found')) {
      countAgain();
    }
    toastFailure(title, failure);
  };
  const giveRole = (invitation: Invitation, next: Role): void => {
    const path = pathOf(workspace, invitation);
    change(role(invitation.id), () =>
      changeRow(live, invitation.id, {
        read: () => send({ operation: INVITATION, path }),
        isAsShown: (now) => now.role === invitation.role,
        change: (version) => send({ operation: CHANGE, path, body: { role: next }, ...version }),
      }).catch((failure: SendFailure) => failed(say.couldntChangeRole, failure)),
    );
  };
  const sendAgain = (invitation: Invitation): void =>
    change(sent(invitation.id), async () => {
      const at = live.sends();
      try {
        const { body } = await send({ operation: SEND_AGAIN, path: pathOf(workspace, invitation) });
        live.answered(body, at);
        toastDone(say.sentAgain);
      } catch (failure) {
        live.failed(invitation.id, failure as SendFailure, at);
        failed(say.couldntSendAgain, failure as SendFailure);
      }
    });
  const underWayOf = ({ id }: Invitation): Actions['underWay'] =>
    changing.has(role(id))
      ? 'role'
      : changing.has(sent(id)) || changing.has(cancellation(id))
        ? 'other'
        : null;
  return { giveRole, sendAgain, underWayOf };
}

/** What asks whether to cancel an invitation of which `mayCancel` says that the person may, whether they did, and the confirmation. */
function useCancelling(
  { workspace, live, countAgain, giveFocus }: Does,
  mayCancel: (invitation: Invitation) => boolean,
) {
  const { during } = useHeldInvitations().changes;
  const [asked, setAsked] = useState<Asked | null>(null);
  useAskedOf(live, asked?.open === true ? asked.invitation.id : null);
  /** `invitation` as the list knows it now, also where no row shows it, or as the person was asked about it, where it doesn't. */
  const nowOf = (invitation: Invitation): Invitation => live.known(invitation.id) ?? invitation;
  // The invitations, by their ID, that the person cancelled, whose rows go: none comes back.
  const [cancelled, setCancelled] = useState<ReadonlySet<string>>(new Set());
  const opener = useRef<Element>(null);
  useGivesFocusOn(asked?.open === true, opener, giveFocus);
  const close = (): void => setAsked((asked) => asked && { ...asked, open: false });
  if (asked?.open === true && !mayCancel(nowOf(asked.invitation))) {
    // The confirmation goes with the permission, or as the invitation comes to offer a role that isn't below theirs, and doesn't come back with either.
    close();
  }
  const cancels = async (invitation: Invitation): Promise<() => void> => {
    try {
      await send({ operation: CANCEL, path: pathOf(workspace, invitation) });
    } catch (failure) {
      // Where it was cancelled or answered meanwhile, what the person asked for holds (UI-06).
      if (!refusedAs(failure as SendFailure, 'invitations.not_found')) {
        throw failure;
      }
    }
    return () => {
      setCancelled((before) => new Set(before).add(invitation.id));
      live.gone(invitation.id);
      countAgain();
      toastDone(say.cancelled);
    };
  };
  const dialog =
    asked === null ? null : (
      <Confirmation
        isOpen={asked.open}
        // The button of the menu goes in the turn in which an invitation is cancelled, so it takes no focus back.
        onClose={close}
        icon="WarningTriangle"
        losesForGood
        title={say.cancelThis(asked.invitation.email)}
        line={say.stopsWorking}
        confirm={say.cancelInvitation}
        keep={say.keepInvitation}
        // Under way until it has ended, also once the confirmation has gone.
        act={() => during(cancellation(asked.invitation.id), () => cancels(asked.invitation))}
        failedTitle={say.couldntCancel}
      />
    );
  const ask = (invitation: Invitation, button: Element | null): void => {
    opener.current = button;
    setAsked({ invitation, open: true });
  };
  return { ask, isCancelled: ({ id }: Invitation) => cancelled.has(id), dialog };
}

/**
 * What the person may do with each invitation of the workspace, which offers a role below their own there, as
 * the contract asks, and the confirmation that cancels one, open or not, which the tab draws.
 */
export function useActions(does: Does): {
  readonly actionsOf: (invitation: Invitation) => Actions;
  readonly dialog: ReactNode;
} {
  const maySend = useMaySend();
  const below = useRolesBelow();
  const { giveRole, sendAgain, underWayOf } = useChangesOfRows(does);
  const mayCancel = ({ role }: Invitation): boolean => maySend(CANCEL) && below.includes(role);
  const { ask, isCancelled, dialog } = useCancelling(does, mayCancel);
  const actionsOf = (invitation: Invitation): Actions => {
    const mayAct = below.includes(invitation.role) && !isCancelled(invitation);
    const others: RowAction[] = [];
    if (mayAct && maySend(SEND_AGAIN)) {
      others.push({
        icon: 'Mail',
        words: say.sendAgain,
        takesAway: false,
        act: () => sendAgain(invitation),
      });
    }
    if (mayAct && mayCancel(invitation)) {
      others.push({
        icon: 'Xmark',
        words: say.cancelInvitation,
        takesAway: true,
        act: (button) => ask(invitation, button),
      });
    }
    return {
      // Shown only where there is another role to switch to (`Flow-04-Members.dc.html`).
      roles: mayAct && below.length > 1 && maySend(CHANGE) ? below : [],
      giveRole: (role) => giveRole(invitation, role),
      others,
      underWay: underWayOf(invitation),
    };
  };
  return { actionsOf, dialog };
}

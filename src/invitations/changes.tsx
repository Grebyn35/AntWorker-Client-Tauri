// What the person does with an invitation of the workspace from its row: gives it another role, sends it again,
// and cancels it, after a confirmation (`App-03-Invitations.dc.html`, `App-04-Invitations-states.dc.html`,
// `Dlg-06-Confirmations.dc.html`).

import { type ReactNode, useRef, useState } from 'react';
import type { Invitation, Role } from '../contract';
import {
  Confirmation,
  ifMatch,
  type LiveList,
  refusedAs,
  type SendFailure,
  send,
  toastDone,
  toastFailure,
  useChanges,
  useGivesFocusOn,
} from '../shell';
import { useMaySend, useRolesBelow } from '../workspaces';
import { type Asks, INVITATION, idOf } from './live';
import { say } from './words';

const CHANGE = 'PATCH /v1/workspaces/{workspace_id}/invitations/{invitation_id}';
const SEND_AGAIN = 'POST /v1/workspaces/{workspace_id}/invitations/{invitation_id}/resend';
const CANCEL = 'DELETE /v1/workspaces/{workspace_id}/invitations/{invitation_id}';

/** What the person may do with one invitation now, and what of it is under way. */
export interface Actions {
  /** The roles that they may have it offer, where there is another than the one that it offers, or none. */
  readonly roles: readonly Role[];
  readonly giveRole: (role: Role) => void;
  /** What sends it again, or `null` where they may not. */
  readonly sendAgain: (() => void) | null;
  /** What asks whether to cancel it, by the menu that a button opened, or `null` where they may not. */
  readonly cancel: ((button: Element | null) => void) | null;
  /** What was asked of it and is under way: a change of its role, or that it is sent again. */
  readonly underWay: 'role' | 'sent' | null;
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
const role = (id: string): string => `role ${idOf(id)}`;
const sent = (id: string): string => `sent ${idOf(id)}`;

/** What gives an invitation another role, and what sends it again, with what of them is under way. */
function useChangesOfRows({ workspace, live, countAgain }: Does) {
  const { changing, change } = useChanges();
  /** Says that what the person asked of `invitation` failed, as `title` names it, whose row goes where it has gone (UI-06). */
  const failed = (invitation: Invitation, title: string, failure: SendFailure): void => {
    if (refusedAs(failure, 'invitations.not_found')) {
      live.gone(idOf(invitation.id));
      countAgain();
    }
    toastFailure(title, failure);
  };
  /** Has `invitation` offer `next` where it still offers the role that its row shows, and otherwise shows what it offers now (UI-06). */
  const changeRole = async (invitation: Invitation, next: Role): Promise<void> => {
    const path = pathOf(workspace, invitation);
    const readAt = live.sends();
    const { body: now, etag } = await send({ operation: INVITATION, path });
    live.answered(now, readAt);
    if (now.role !== invitation.role) {
      return;
    }
    const changedAt = live.sends();
    const { body } = await send({ operation: CHANGE, path, body: { role: next }, ...ifMatch(etag) });
    live.answered(body, changedAt);
  };
  const giveRole = (invitation: Invitation, next: Role): void =>
    change(role(invitation.id), () =>
      changeRole(invitation, next).catch((failure: SendFailure) => {
        if (refusedAs(failure, 'request.precondition_failed')) {
          live.changed(idOf(invitation.id), false);
        } else {
          failed(invitation, say.couldntChangeRole, failure);
        }
      }),
    );
  const sendAgain = (invitation: Invitation): void =>
    change(sent(invitation.id), async () => {
      const at = live.sends();
      try {
        const { body } = await send({ operation: SEND_AGAIN, path: pathOf(workspace, invitation) });
        live.answered(body, at);
        toastDone(say.sentAgain);
      } catch (failure) {
        failed(invitation, say.couldntSendAgain, failure as SendFailure);
      }
    });
  const underWayOf = ({ id }: Invitation): Actions['underWay'] =>
    changing.has(role(id)) ? 'role' : changing.has(sent(id)) ? 'sent' : null;
  return { giveRole, sendAgain, underWayOf };
}

/** What asks whether to cancel an invitation of which `mayCancel` says that the person may, whether they did, and the confirmation. */
function useCancelling(
  { workspace, live, countAgain, giveFocus }: Does,
  mayCancel: (invitation: Invitation) => boolean,
) {
  const [asked, setAsked] = useState<Asked | null>(null);
  // The invitations, by their ID, that the person cancelled, whose rows go: none comes back.
  const [cancelled, setCancelled] = useState<ReadonlySet<string>>(new Set());
  const opener = useRef<Element>(null);
  useGivesFocusOn(asked?.open === true, opener, giveFocus);
  const close = (): void => setAsked((asked) => asked && { ...asked, open: false });
  if (asked?.open === true && !mayCancel(asked.invitation)) {
    // The confirmation goes with the permission, and doesn't come back with it.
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
      setCancelled((before) => new Set(before).add(idOf(invitation.id)));
      live.gone(idOf(invitation.id));
      countAgain();
      toastDone(say.cancelled);
    };
  };
  const dialog =
    asked === null ? null : (
      <Confirmation
        isOpen={asked.open}
        onClose={(done) => {
          if (done) {
            // The button of the row's menu goes with the invitation, so it takes no focus back.
            opener.current = null;
          }
          close();
        }}
        icon="WarningTriangle"
        losesForGood
        title={say.cancelThis(asked.invitation.email)}
        line={say.stopsWorking}
        confirm={say.cancelInvitation}
        keep={say.keepInvitation}
        act={() => cancels(asked.invitation)}
        failedTitle={say.couldntCancel}
      />
    );
  const ask = (invitation: Invitation, button: Element | null): void => {
    opener.current = button;
    setAsked({ invitation, open: true });
  };
  return { ask, isCancelled: ({ id }: Invitation) => cancelled.has(idOf(id)), dialog };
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
    return {
      // Shown only where there is another role to switch to (`Flow-04-Members.dc.html`).
      roles: mayAct && below.length > 1 && maySend(CHANGE) ? below : [],
      giveRole: (role) => giveRole(invitation, role),
      sendAgain: mayAct && maySend(SEND_AGAIN) ? () => sendAgain(invitation) : null,
      cancel: mayAct && mayCancel(invitation) ? (button) => ask(invitation, button) : null,
      underWay: underWayOf(invitation),
    };
  };
  return { actionsOf, dialog };
}

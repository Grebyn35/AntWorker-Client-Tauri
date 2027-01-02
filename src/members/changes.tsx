// What the person does with a member of the workspace from their row: gives them another role, hands the
// workspace over to them, and removes them, the last two after a confirmation (`App-02-Members-states.dc.html`,
// `App-15-Transfer-ownership.dc.html`, `Dlg-06-Confirmations.dc.html`, MEMBERS-020 to MEMBERS-025).

import { type ComponentProps, type ReactNode, useState } from 'react';
import type { Member, Role } from '../contract';
import {
  type Changes,
  Confirmation,
  changeRow,
  type LiveList,
  type Moving,
  type RowAction,
  refusedAs,
  type SendFailure,
  send,
  toastDone,
  toastFailure,
  useOpened,
} from '../shell';
import { useUntilSessionEnds } from '../startup';
import { useMaySend, useRolesBelow, useTransfer } from '../workspaces';
import { type Asks, idOf, MEMBER, NO_MEMBER } from './live';
import { say } from './words';

const CHANGE = 'PATCH /v1/workspaces/{workspace_id}/members/{user_id}';
const TRANSFER = 'POST /v1/workspaces/{workspace_id}/transfer';
const REMOVE = 'DELETE /v1/workspaces/{workspace_id}/members/{user_id}';

/** What the person may do with one member now, and whether a change of the member's role is under way. */
export interface Actions {
  /** The roles that they may give the member, where there is another than the one that the member has, or none. */
  readonly roles: readonly Role[];
  readonly giveRole: (role: Role) => void;
  /** What else they may do with the member, in the order of the row's menu: each asks first. */
  readonly others: readonly RowAction[];
  readonly isChanging: boolean;
}

/** What the page gives for what the person does. */
interface Does {
  readonly workspace: { readonly id: string; readonly name: string };
  /** The ID of the person. */
  readonly you: string;
  readonly live: LiveList<Member, Asks>['live'];
  readonly moving: Moving;
  /** What is under way, which outlives the page. */
  readonly changes: Changes;
  /** Gives focus to the list's first control, as a question closes whose menu has gone. */
  readonly giveFocus: () => void;
}

/** What gives a member another role, and whether that is under way of one, also since before the page showed. */
function useRoleChanges({ workspace, live, changes: { changing, change } }: Does) {
  /** The name of the change of the role of `member`, who may be a member of another workspace of the person's too. */
  const nameOf = ({ user_id }: Member): string => `role ${idOf(workspace.id)} ${idOf(user_id)}`;
  const giveRole = (member: Member, role: Role): void => {
    const path = { workspace_id: workspace.id, user_id: member.user_id };
    change(nameOf(member), () =>
      changeRow(live, idOf(member.user_id), {
        read: () => send({ operation: MEMBER, path }),
        isAsShown: (now) => now.role === member.role,
        change: (version) => send({ operation: CHANGE, path, body: { role }, ...version }),
      }).catch((failure: SendFailure) => {
        toastFailure(say.couldntChangeRole, failure);
      }),
    );
  };
  return { giveRole, isChanging: (member: Member): boolean => changing.has(nameOf(member)) };
}

/** What the person is asked about a member. */
type What = 'transfer' | 'removal';

/** What a question says, and what its button does. */
type Question = Omit<ComponentProps<typeof Confirmation>, 'isOpen' | 'onClose'>;

/** The two questions, each of a member. */
function useQuestions({ workspace, you, live }: Does): Readonly<Record<What, (member: Member) => Question>> {
  const transfer = useTransfer(workspace);
  const untilSessionEnds = useUntilSessionEnds();
  const transfers = async (member: Member): Promise<() => void> => {
    const at = live.sends();
    try {
      return await transfer(member, () => {
        for (const id of [member.user_id, you]) {
          live.changed(idOf(id), false);
        }
      });
    } catch (failure) {
      live.failed(idOf(member.user_id), failure as SendFailure, at);
      throw failure;
    }
  };
  const removes = async ({ user_id, name }: Member): Promise<() => void> => {
    const at = live.sends();
    try {
      await send({ operation: REMOVE, path: { workspace_id: workspace.id, user_id } });
    } catch (failure) {
      // Where they left or were removed meanwhile, what the person asked for holds (UI-06).
      if (!refusedAs(failure as SendFailure, NO_MEMBER)) {
        throw failure;
      }
    }
    return () => {
      live.gone(idOf(user_id), at);
      // The toast names a member and the workspace, so it goes with the session (ARCH-13).
      untilSessionEnds(toastDone(say.removed(name), say.noLongerHave(workspace.name)));
    };
  };
  return {
    transfer: (member) => ({
      icon: 'UserBadgeCheck',
      losesForGood: false,
      title: say.makeThemOwner(member.name, workspace.name),
      line: say.ownerCan(member.name),
      confirm: say.transferOwnership,
      act: () => transfers(member),
      failedTitle: say.couldntTransfer,
    }),
    removal: (member) => ({
      icon: 'WarningTriangle',
      losesForGood: true,
      title: say.removeThem(member.name, workspace.name),
      line: say.losesAccess(member.name),
      confirm: say.remove,
      act: () => removes(member),
      failedTitle: say.couldntRemove(member.name),
      // A toast stays past the session, so it names no member (ARCH-13).
      goneTitle: say.couldntRemoveThem,
    }),
  };
}

/**
 * What the person may do with each member of the workspace, who ranks below them there, as the contract asks,
 * and the confirmation that asks before they hand the workspace over or remove someone, open or not, which the
 * page draws.
 */
export function useActions(does: Does): {
  readonly actionsOf: (member: Member) => Actions;
  readonly dialog: ReactNode;
} {
  const { you, live, moving, giveFocus } = does;
  const maySend = useMaySend();
  const below = useRolesBelow();
  const { giveRole, isChanging } = useRoleChanges(does);
  const questions = useQuestions(does);
  const [asked, setAsked] = useState<{ readonly what: What; readonly member: Member } | null>(null);
  const { isOpen, open, close } = useOpened(giveFocus);
  // The person's own row can show a role from before theirs changed, which then ranks below the one that they have.
  const mayActOn = ({ user_id, role }: Member): boolean =>
    idOf(user_id) !== idOf(you) && below.includes(role);
  const may: Readonly<Record<What, boolean>> = { transfer: maySend(TRANSFER), removal: maySend(REMOVE) };
  /** The member that the question is about, as their row shows them now, or as the person was asked, where it has gone. */
  const member = asked === null ? null : (live.rowOf(idOf(asked.member.user_id)) ?? asked.member);
  if (isOpen && asked !== null && member !== null && !(may[asked.what] && mayActOn(member))) {
    // The question goes with the permission, or as the member ranks below the person no more, and doesn't come back with either.
    close();
  }
  const asks = (what: What, member: Member) => (button: Element | null) => {
    setAsked({ what, member });
    open(button);
  };
  const actionsOf = (member: Member): Actions => {
    const offered = mayActOn(member) && moving.get(idOf(member.user_id)) !== 'out';
    const others: RowAction[] = [];
    if (offered && may.transfer) {
      others.push({
        id: 'owner',
        icon: 'UserBadgeCheck',
        words: say.makeOwner,
        takesAway: false,
        act: asks('transfer', member),
      });
    }
    if (offered && may.removal) {
      others.push({
        id: 'remove',
        icon: 'UserXmark',
        words: say.removeFromWorkspace,
        takesAway: true,
        act: asks('removal', member),
      });
    }
    return {
      // Shown only where there is another role to switch to (`Flow-04-Members.dc.html`).
      roles: offered && below.length > 1 && maySend(CHANGE) ? below : [],
      giveRole: (role) => giveRole(member, role),
      others,
      isChanging: isChanging(member),
    };
  };
  const dialog =
    asked === null || member === null ? null : (
      <Confirmation isOpen={isOpen} onClose={close} {...questions[asked.what](member)} />
    );
  return { actionsOf, dialog };
}

// What the area says of each action that a workspace's audit log holds, by the name that the contract gives it:
// the words of the filter, the sentence of an entry, and what the action means, in the contract's own words
// (UI-03), which `words.ts` holds. The words are those of `App-07-Audit-log.dc.html`, `App-08-Audit-log-states.dc.html` and
// `Dlg-10-Filters.dc.html`, and those of the actions that the boards don't name, as the spec's Design says.

import type { AuditEntry, LoggedEntry } from '../contract';
import type { LoggedActions } from '../entry_list';
import { sayOfLog as say } from './words';

/** An action that the contract lists of an audit log. */
type Action = AuditEntry['action'];

/** The words of the fields of a change of a role, in their order. */
const CHANGED = { from: say.from, to: say.to };

/** The words of the field of a role that an invitation offers. */
const OFFERED = { role: say.role };

/** The words of the field that says that a superadmin acted. */
const ACCESS = { access: say.access };

/** The actions of a workspace's log, in the order in which the filter offers them. */
export const ACTIONS = {
  'member.role_changed': { filter: say.roleChanged, means: say.meansRoleChanged, details: CHANGED },
  'member.removed': { filter: say.removed, means: say.meansRemoved, details: {} },
  'member.left': { filter: say.left, means: say.meansLeft, details: {} },
  'invitation.created': { filter: say.invited, means: say.meansInvited, details: OFFERED },
  'invitation.updated': { filter: say.renewed, means: say.meansRenewed, details: OFFERED },
  'invitation.role_changed': {
    filter: say.invitationChanged,
    means: say.meansInvitationChanged,
    details: CHANGED,
  },
  'invitation.resent': { filter: say.resent, means: say.meansResent, details: {} },
  'invitation.cancelled': { filter: say.cancelled, means: say.meansCancelled, details: {} },
  'invitation.accepted': { filter: say.accepted, means: say.meansAccepted, details: {} },
  'invitation.declined': { filter: say.declined, means: say.meansDeclined, details: {} },
  'file.uploaded': { filter: say.uploaded, means: say.meansUploaded, details: {} },
  'file.deleted': { filter: say.deleted, means: say.meansDeleted, details: {} },
  'workspace.created': { filter: say.created, means: say.meansCreated, details: ACCESS },
  'workspace.renamed': { filter: say.renamed, means: say.meansRenamed, details: {} },
  'picture.uploaded': { filter: say.pictureSet, means: say.meansPictureSet, details: {} },
  'picture.deleted': { filter: say.pictureRemoved, means: say.meansPictureRemoved, details: {} },
  'workspace.transferred': { filter: say.transferred, means: say.meansTransferred, details: ACCESS },
  'access.denied': {
    filter: say.denied,
    means: say.meansDenied,
    details: { permission: say.permission, access: say.access },
  },
} as const satisfies LoggedActions & Partial<Record<Action, unknown>>;

/** The words of each role, and those with their article. */
const ROLES = { owner: say.owner, admin: say.admin, member: say.member };
const AS_ROLES = { owner: say.anOwner, admin: say.anAdmin, member: say.aMember };

/** The words among `words` of `role`, a role that an entry's details hold, or the text as the API gave it where it is no role that the contract lists. */
function roleOf(role: unknown, words = ROLES): string {
  return role === 'owner' || role === 'admin' || role === 'member' ? words[role] : String(role);
}

/**
 * What `entry` says that happened, in a sentence, or `null` while the member whom it names is read. `target` is
 * the name of who it was done to, `null` where they can't be named, and `undefined` while they are read.
 */
export function sentenceOf(
  { action, details }: LoggedEntry,
  target: string | null | undefined,
): string | null {
  switch (action as Action) {
    case 'member.role_changed': {
      const [from, to] = [roleOf(details.from), roleOf(details.to)];
      if (target === undefined) {
        return null;
      }
      return target === null ? say.someRoleChanged(from, to) : say.roleChangedOf(target, from, to);
    }
    case 'workspace.transferred':
      if (target === undefined) {
        return null;
      }
      return target === null ? say.transferred : say.transferredTo(target);
    case 'invitation.created':
      return say.invitedAs(roleOf(details.role, AS_ROLES));
    case 'invitation.updated':
      return say.renewedAs(roleOf(details.role, AS_ROLES));
    case 'invitation.role_changed':
      return say.invitationChangedTo(roleOf(details.from), roleOf(details.to));
    case 'member.left':
      return say.leftIt;
    default:
      return ACTIONS[action as keyof typeof ACTIONS].filter;
  }
}

// What the area says of each action that a workspace's audit log holds, by the name that the contract gives it:
// the words of the filter, the sentence of an entry, and what the action means, in the contract's own words
// (UI-03). The words are those of `App-07-Audit-log.dc.html`, `App-08-Audit-log-states.dc.html` and
// `Dlg-10-Filters.dc.html`, and those of the actions that the boards don't name, as the spec's Design says.

import { words } from '../components';
import type { AuditEntry, LoggedEntry } from '../contract';
import type { LoggedActions } from '../entry_list';

/** An action that the contract lists of an audit log. */
type Action = AuditEntry['action'];

/** The words of the fields of an entry's details. */
const FIELDS = words({
  en: { from: 'from', to: 'to', role: 'role', permission: 'permission', access: 'access' },
});

/** The words of the fields of a change of a role, in their order. */
const CHANGED = { from: FIELDS.from, to: FIELDS.to };

/** The words of the field of a role that an invitation offers. */
const OFFERED = { role: FIELDS.role };

/** The words of the field that says that a superadmin acted. */
const ACCESS = { access: FIELDS.access };

/** What the filter calls each action, and what the action means. */
const say = words({
  en: {
    roleChanged: "Changed a member's role",
    meansRoleChanged: 'A member changed the role of another.',
    removed: 'Removed a member',
    meansRemoved: 'A member removed another from the workspace.',
    left: 'A member left',
    meansLeft: 'A member left the workspace, themselves or as their account was deleted.',
    invited: 'Invited someone',
    meansInvited: 'A member invited an address to join the workspace.',
    renewed: 'Renewed an invitation',
    meansRenewed:
      'A member invited again an address that an invitation of the workspace awaited, which renewed that invitation.',
    invitationChanged: "Changed an invitation's role",
    meansInvitationChanged: 'A member changed the role that an invitation offers.',
    resent: 'Sent an invitation again',
    meansResent: "A member sent an invitation's email again.",
    cancelled: 'Cancelled an invitation',
    meansCancelled: 'A member cancelled an invitation.',
    accepted: 'Accepted an invitation',
    meansAccepted: 'The invitee accepted an invitation, and joined the workspace.',
    declined: 'Declined an invitation',
    meansDeclined: 'The invitee declined an invitation.',
    uploaded: 'Uploaded a file',
    meansUploaded: 'A member uploaded a file to the workspace.',
    deleted: 'Deleted a file',
    meansDeleted: 'A member deleted a file of the workspace.',
    created: 'Created the workspace',
    meansCreated: 'A workspace was created.',
    renamed: 'Renamed the workspace',
    meansRenamed: 'A member renamed the workspace.',
    pictureSet: 'Changed the picture',
    meansPictureSet: "A member set the workspace's picture.",
    pictureRemoved: 'Removed the picture',
    meansPictureRemoved: "A member removed the workspace's picture.",
    transferred: 'Transferred ownership',
    meansTransferred: 'Another member of the workspace became its owner, and the owner before an admin.',
    denied: 'Asked for something they may not do',
    meansDenied: 'A request was refused, since the caller may not do what it asks.',
    leftIt: 'Left the workspace',
    roleChangedOf: (member: string, from: string, to: string) =>
      `Changed ${member}'s role from ${from} to ${to}`,
    someRoleChanged: (from: string, to: string) => `Changed a member's role from ${from} to ${to}`,
    invitedAs: (role: string) => `Invited someone, as ${role}`,
    renewedAs: (role: string) => `Renewed an invitation, as ${role}`,
    invitationChangedTo: (from: string, to: string) => `Changed an invitation's role from ${from} to ${to}`,
    transferredTo: (member: string) => `Transferred ownership to ${member}`,
    owner: 'owner',
    admin: 'admin',
    member: 'member',
    anOwner: 'an owner',
    anAdmin: 'an admin',
    aMember: 'a member',
  },
});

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
    details: { permission: FIELDS.permission, access: FIELDS.access },
  },
} as const satisfies LoggedActions & Partial<Record<Action, unknown>>;

/** The words of `role`, a role that an entry's details hold, or the text as the API gave it where it is no role that the contract lists. */
function roleOf(role: unknown): string {
  return role === 'owner' || role === 'admin' || role === 'member' ? say[role] : String(role);
}

/** The words of `role` with their article, as {@link roleOf} gives them without. */
function asRole(role: unknown): string {
  const words = { owner: say.anOwner, admin: say.anAdmin, member: say.aMember };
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
      return say.invitedAs(asRole(details.role));
    case 'invitation.updated':
      return say.renewedAs(asRole(details.role));
    case 'invitation.role_changed':
      return say.invitationChangedTo(roleOf(details.from), roleOf(details.to));
    case 'member.left':
      return say.leftIt;
    default:
      return ACTIONS[action as keyof typeof ACTIONS].filter;
  }
}

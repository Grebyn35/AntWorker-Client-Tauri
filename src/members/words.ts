// The `members` area's words (UI-03): those of the boards that the spec names, as its Boards say, the name
// that a screen reader hears of the role filter, which is the column's, the owner's words of a role that
// nobody has (MEMBERS-008), and those of what the boards draw with no words, as the spec's Design says.

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    members: 'Members',
    membersLoading: 'Members, loading',
    loading: 'Loading',
    searchMembers: 'Search members',
    name: 'Name',
    email: 'Email',
    role: 'Role',
    joined: 'Joined',
    you: 'You',
    all: 'All',
    owner: 'Owner',
    admin: 'Admin',
    member: 'Member',
    couldntLoad: "Couldn't load the members",
    noneMatch: (words: string) => `No members match “${words}”`,
    nothingOfRole: 'Nothing matches this filter',
    chooseAnother: 'Choose another role, or clear the filter.',
    clearFilter: 'Clear filter',
    actions: 'Actions',
    roleOf: (role: string, member: string) => `${role}, role of ${member}`,
    actionsFor: (member: string) => `Actions for ${member}`,
    couldntChangeRole: "Couldn't change the role",
    makeOwner: 'Make owner',
    makeThemOwner: (member: string, workspace: string) => `Make ${member} the owner of ${workspace}?`,
    ownerCan: (member: string) =>
      `${member} will be able to do everything here, including deleting the workspace. You become an admin, and only ${member} can hand it back.`,
    transferOwnership: 'Transfer ownership',
    couldntTransfer: "Couldn't transfer ownership",
    removeFromWorkspace: 'Remove from workspace',
    removeThem: (member: string, workspace: string) => `Remove ${member} from ${workspace}?`,
    losesAccess: (member: string) =>
      `${member} loses access at once. Someone would have to invite them again.`,
    remove: 'Remove',
    removed: (member: string) => `${member} removed`,
    noLongerHave: (workspace: string) => `They no longer have access to ${workspace}.`,
    couldntRemove: (member: string) => `Couldn't remove ${member}`,
    couldntRemoveThem: "Couldn't remove the member",
  },
});

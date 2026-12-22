// The `members` area's words (UI-03): those of `App-01-Members.dc.html` and
// `App-02-Members-states.dc.html`, as the spec's Boards say, the name that a screen reader hears of
// the role filter, which is the column's, and the owner's words of a role that nobody has
// (MEMBERS-008).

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
  },
});

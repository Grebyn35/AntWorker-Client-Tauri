// The `workspaces` area's words (UI-03): those of `Nav-03-Sidebar.dc.html`, `Nav-04-Menus.dc.html`,
// `Motion-03-Workspace-live.dc.html`, `App-02-Members-states.dc.html` and
// `App-12-No-workspace-states.dc.html`, as the spec's Boards say.

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    noWorkspace: 'No workspace',
    switchWorkspace: (name: string) => `${name}, switch workspace`,
    switcher: 'Switch workspace',
    searchWorkspaces: 'Search workspaces',
    workspaces: 'Workspaces',
    searching: 'Searching',
    loadMore: 'Load more',
    loading: 'Loading',
    couldntLoadMore: "Couldn't load more.",
    tryAgain: 'Try again',
    tooManyTries: (until: string) => `Too many tries. You can try again ${until}.`,
    couldntLoad: "Couldn't load your workspaces",
    noneMatch: (words: string) => `No workspaces match “${words}”`,
    checkSpelling: 'Check the spelling, or clear the search.',
    clearSearch: 'Clear search',
    notInWorkspace: "You're not in a workspace",
    askToBeAdded: 'Ask the person who runs this to add you to a workspace.',
  },
});

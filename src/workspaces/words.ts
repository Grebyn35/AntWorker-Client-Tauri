// The `workspaces` area's words (UI-03): those of `Nav-03-Sidebar.dc.html`, `Nav-04-Menus.dc.html`,
// `Motion-03-Workspace-live.dc.html`, `App-02-Members-states.dc.html`,
// `App-12-No-workspace-states.dc.html` and `Dlg-12-Failures-and-answers.dc.html`, as the spec's
// Boards say, with the owner's one message for a workspace that went, the line of a wait in the
// words of SHELL-064's toast (WORKSPACES-008), and the title of SHELL-069's note (WORKSPACES-006).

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
    noAccess: (name: string) => `You no longer have access to ${name}`,
    noAccessLine: (name: string) => `You no longer have access to ${name}.`,
    nowIn: (name: string) => `You're now in ${name}.`,
  },
});

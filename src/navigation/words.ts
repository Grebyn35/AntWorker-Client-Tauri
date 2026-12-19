// The `navigation` area's words (UI-03): those of `Nav-03-Sidebar.dc.html`, `Nav-04-Menus.dc.html`
// and `Desk-04-Update.dc.html`, as the spec's Boards say, and `Back`, which the spec's Design says
// is the owner's.

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    ownPages: "The fork's own pages",
    workspace: 'Workspace',
    thisWorkspace: 'This workspace',
    superadmin: 'Superadmin',
    everyWorkspace: 'Every workspace',
    accountMenu: (name: string) => `${name}, account menu`,
    account: 'Account',
    accountSidebar: 'Account sidebar',
    backTo: (workspace: string) => `Back to ${workspace}`,
    back: 'Back',
    theme: 'Theme',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    signOut: 'Sign out',
    tooManyTries: (until: string) => `Too many tries. You can try again ${until}.`,
    version: (version: string) => `Version ${version}`,
    updateReady: 'Update ready',
    restart: 'Restart',
    restartingToUpdate: 'Restarting to update',
    restartToUpdate: 'Restart to update',
    restartToUpdateTo: (version: string) => `Restart to update to version ${version}`,
    versionReady: (version: string) => `Version ${version} is ready`,
    reconnecting: 'Reconnecting',
  },
});

// The `workspace_files` area's words (UI-03): those of the boards that the spec names, and those of what
// the boards draw with no words, as its Design says. What each list of files shows alike has
// `file_list`'s.

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    files: 'Files',
    filesLoading: 'Files, loading',
    searchFiles: 'Search files',
    couldntLoad: "Couldn't load the files",
    showUpHere: 'Files that members upload show up here.',
    uploadTo: (workspace: string) => `Upload a file to ${workspace}`,
    onlyMembers: (workspace: string) => `Only members of ${workspace} can download it.`,
    deletedForEveryone: (workspace: string) =>
      `It is deleted for everyone in ${workspace}. This can't be undone.`,
    addedBy: 'Added by',
    someoneWhoLeft: 'Someone who left',
  },
});

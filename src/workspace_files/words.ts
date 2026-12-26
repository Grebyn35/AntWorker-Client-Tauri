// The `workspace_files` area's words (UI-03): those of `App-05-Files.dc.html`,
// `App-06-Files-states.dc.html`, `Dlg-06-Confirmations.dc.html` and `Dlg-08-Upload.dc.html`, those of what
// these draw with no words, as the spec's Design says, and the line of too many tries (WORKSPACE_FILES-017).

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    files: 'Files',
    filesLoading: 'Files, loading',
    loading: 'Loading',
    searchFiles: 'Search files',
    name: 'Name',
    size: 'Size',
    addedBy: 'Added by',
    added: 'Added',
    visibility: 'Visibility',
    actions: 'Actions',
    uploadFile: 'Upload file',
    uploadTo: (workspace: string) => `Upload a file to ${workspace}`,
    onlyMembers: (workspace: string) => `Only members of ${workspace} can download it.`,
    private: 'Private',
    public: 'Public',
    someoneWhoLeft: 'Someone who left',
    couldntLoad: "Couldn't load the files",
    noFilesYet: 'No files yet',
    showUpHere: 'Files that members upload show up here.',
    noneMatch: (words: string) => `No files match “${words}”`,
    actionsFor: (name: string) => `Actions for ${name}`,
    copyPublicLink: 'Copy public link',
    delete: 'Delete',
    deleteIt: (name: string) => `Delete ${name}?`,
    deletedForEveryone: (workspace: string) =>
      `It is deleted for everyone in ${workspace}. This can't be undone.`,
    linkStopsWorking: "Its public link stops working. This can't be undone.",
    cancel: 'Cancel',
    deleteFile: 'Delete file',
    fileDeleted: 'File deleted',
    couldntDelete: (name: string) => `Couldn't delete ${name}`,
    tooManyTriesYouCan: (until: string) => `Too many tries. You can try again ${until}.`,
  },
});

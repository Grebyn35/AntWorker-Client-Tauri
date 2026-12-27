// The `file_list` area's words (UI-03), which each list of files shows alike: those of the boards that
// the spec names, those of what the boards draw with no words, as its Design says, and the line of too
// many tries (FILE_LIST-022).

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    loading: 'Loading',
    name: 'Name',
    size: 'Size',
    added: 'Added',
    visibility: 'Visibility',
    actions: 'Actions',
    uploadFile: 'Upload file',
    private: 'Private',
    public: 'Public',
    noFilesYet: 'No files yet',
    noneMatch: (words: string) => `No files match “${words}”`,
    actionsFor: (name: string) => `Actions for ${name}`,
    copyPublicLink: 'Copy public link',
    delete: 'Delete',
    deleteIt: (name: string) => `Delete ${name}?`,
    linkStopsWorking: "Its public link stops working. This can't be undone.",
    cancel: 'Cancel',
    deleteFile: 'Delete file',
    fileDeleted: 'File deleted',
    couldntDelete: (name: string) => `Couldn't delete ${name}`,
    couldntDeleteTheFile: "Couldn't delete the file",
    tooManyTriesYouCan: (until: string) => `Too many tries. You can try again ${until}.`,
  },
});

// The `your_files` area's words (UI-03): those of the boards that the spec names, and those of what the
// boards draw with no words, as its Design says. What each list of files shows alike has `file_list`'s.

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    yourFiles: 'Your files',
    yourFilesLoading: 'Your files, loading',
    searchYourFiles: 'Search your files',
    couldntLoad: "Couldn't load your files",
    belongToYou: 'Files you upload here belong to you, not to a workspace.',
    uploadToYourFiles: 'Upload to your files',
    onlyYou: 'Only you can download it.',
    deletedFromYourFiles: "It is deleted from your files. This can't be undone.",
  },
});

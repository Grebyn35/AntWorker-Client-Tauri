// The `shell` area's words (UI-03): those of the toasts that the shell shows for every area, of
// the line of a failure in a dialog, of a confirmation and of the buttons that copy, which are those of
// `Dlg-12-Failures-and-answers.dc.html` and UI-05's, of the note of what a screen couldn't read,
// which are those of `Dlg-11-Pages-that-load.dc.html`, `App-02-Members-states.dc.html` and
// `Screen-02-Start-up.dc.html`, of the parts that every list draws alike, which are those of
// `App-02-Members-states.dc.html`, the owner's line of a control under which no line can stand and that
// has to wait (UI-06), which a button of a list that waits says too, of the line before the app that says an
// update is ready and of the toast of an update that couldn't be installed, which are those of
// `Desk-04-Update.dc.html`, of the dialog that uploads a file, of the uploads and of the downloads, which are those of
// `Dlg-08-Upload.dc.html`, `App-06-Files-states.dc.html` and `Acct-08-Your-files-states.dc.html`,
// with those that the spec's Design says the boards leave out, and of the panel that shows once a
// screen threw, which are the owner's (ADR-0007, ADR-0064), and of the wait for a provider's page, which are
// those of `Screen-12-Provider.dc.html` and `Dlg-02-Confirm-its-you.dc.html`, with the owner's of the page
// that the browser shows after it, and of the sections that change a name and a picture, which are those of
// `Acct-01-Profile.dc.html`, `Acct-02-Profile-states.dc.html` and `App-09-Settings.dc.html`.

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    quoteReference: (reference: string) => `Nothing was changed. Try again, or quote reference ${reference}.`,
    tryAgain: 'Nothing was changed. Try again.',
    noLongerAvailable: 'Nothing was changed. This is no longer available.',
    tooManyTries: (until: string) => `Too many tries. You can try again ${until}.`,
    tooManyTriesOf: (until: string) => `Too many tries. Try again ${until}.`,
    copyReference: 'Copy reference',
    copied: 'Copied',
    couldntCopyReference: "Couldn't copy the reference",
    noConnection: 'No connection',
    checkConnection: 'Nothing was changed. Check your connection, then try again.',
    quoteReferenceIn: (title: string, reference: string) =>
      `${title}. Try again, or quote reference ${reference}.`,
    tryAgainIn: (title: string) => `${title}. Try again.`,
    noLongerAvailableIn: (title: string) => `${title}. This is no longer available.`,
    keepsFailing: (reference: string) => `Try again. If it keeps failing, quote reference ${reference}.`,
    checkConnectionToLoad: 'Check your connection, then try again.',
    tryAgainAlone: 'Try again.',
    tryAgainButton: 'Try again',
    loadMore: 'Load more',
    loading: 'Loading',
    couldntLoadMore: "Couldn't load more.",
    searching: 'Searching',
    checkSpelling: 'Check the spelling, or clear the search.',
    clearSearch: 'Clear search',
    newVersionReady: 'A new version is ready.',
    restartToUpdate: 'Restart to update',
    versionReady: (version: string) => `Version ${version} is ready`,
    couldntInstall: "Couldn't install the update",
    stillOnVersion: (version: string) => `The app is still on version ${version}. Try the update again.`,
    wentWrong: 'Something went wrong',
    restartTheApp: 'Restart the app. If it keeps happening, install the latest version.',
    files: 'Files',
    private: 'Private',
    public: 'Public',
    whoCanDownload: 'Who can download it',
    anyoneWithTheLink: 'Anyone with the link can download it, without signing in.',
    cantBeChanged: "This can't be changed after the upload.",
    chooseFile: 'Choose a file',
    chooseAnother: 'Choose another',
    thatCantBeRead: "That file can't be read. Choose another.",
    cancel: 'Cancel',
    upload: 'Upload',
    checking: 'Checking',
    wasNotAdded: (name: string) => `${name} was not added`,
    typeNotAllowed: 'This type of file is not allowed here.',
    tooLarge: 'It is larger than this deployment allows.',
    isEmpty: 'It is empty.',
    holdsMalware: 'It was found to hold malware.',
    nameNotAllowed: 'Its name is not allowed here.',
    cantBeRead: "It can't be read.",
    dismiss: 'Dismiss',
    couldntUpload: (name: string) => `Couldn't upload ${name}`,
    download: 'Download',
    downloadIt: (name: string) => `Download ${name}`,
    stop: 'Stop',
    stopIt: (name: string) => `Stop downloading ${name}`,
    resume: 'Resume',
    resumeIt: (name: string) => `Resume downloading ${name}`,
    stoppedAt: (percent: string) => `Stopped at ${percent}`,
    saved: (name: string) => `${name} saved`,
    inFolder: (folder: string) => `In ${folder}.`,
    showInFolder: 'Show in folder',
    linkCopied: 'Link copied',
    couldntCopyLink: "Couldn't copy the public link",
    couldntDownload: (name: string) => `Couldn't download ${name}`,
    couldntSave: (name: string) => `Couldn't save ${name}`,
    couldntShow: (name: string) => `Couldn't show ${name} in its folder`,
    restart: 'Restart',
    goBackToTheApp: 'Go back to the app',
    youCanCloseThis: 'You can close this page.',
    waitingInBrowser: (provider: string) => `Waiting for ${provider} in your browser.`,
    openAgain: 'Open the browser again',
    couldntRestart: "Couldn't restart the app",
    save: 'Save',
    remove: 'Remove',
    oneImage: 'One image, up to 1 MiB.',
    images: 'Images',
    imageTooLarge: 'That image is larger than 1 MiB. Choose a smaller one.',
    notAnImage: 'That file is not an image. Choose a PNG, JPEG, GIF or WebP image.',
    imageHoldsMalware: 'That image was found to hold malware. Choose another.',
  },
});

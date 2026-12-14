// The `shell` area's words (UI-03): those of the toasts that the shell shows for every area, which
// are those of `Dlg-12-Failures-and-answers.dc.html` and UI-05's. The plain line that says an update
// is ready has its words in its own code (UI-02).

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    quoteReference: (reference: string) => `Nothing was changed. Try again, or quote reference ${reference}.`,
    tryAgain: 'Nothing was changed. Try again.',
    noLongerAvailable: 'Nothing was changed. This is no longer available.',
    copyReference: 'Copy reference',
    copied: 'Copied',
    couldntCopyReference: "Couldn't copy the reference",
    noConnection: 'No connection',
    checkConnection: 'Nothing was changed. Check your connection, then try again.',
  },
});

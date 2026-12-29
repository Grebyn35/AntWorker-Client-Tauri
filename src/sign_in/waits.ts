// The wait of a button of a screen before the app, which the sign-in holds while the person goes from
// one of its screens to another.

import type { useWait } from '../shell';

/** What `shell`'s `useWait` gives: until when the button waits, or `null`, and what takes a failure that says so. */
export type Wait = ReturnType<typeof useWait>;

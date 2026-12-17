// The panel in which the area's screens before the app stand (UI-02), as Confirm it's you, a
// dialog, stands in the components' `Modal` instead; what a button of the area's screens does with
// a refusal of `request.rate_limited` that the shell gives back (UI-06); and the request that a
// screen sends as it shows.

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { formatDate } from '../components';
import type { SendFailure } from '../shell';
import { say } from './words';

/** A column in the middle of the window, and the panel in it, which holds `children`. */
export function Panel({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-canvas px-4 py-8">
      <div className="flex w-[400px] flex-col gap-5 rounded-window bg-surface p-8 shadow-card">
        {children}
      </div>
    </div>
  );
}

/**
 * The time until which the button that sent a request waits, after a refusal of
 * `request.rate_limited` that gave a `Retry-After`, or `null` while it waits for none, and what
 * takes such a refusal: it answers whether `failure` is one. The screen draws itself again each
 * second while the button waits, so that the line of the wait, `WaitLine`, says how far off the
 * time is where the screen draws it, and once the time has come, the button waits no more
 * (SIGN_IN-006, SIGN_IN-028).
 */
export function useWait(): readonly [Date | null, (failure: SendFailure) => boolean] {
  const [until, setUntil] = useState<Date | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    if (until === null) {
      return;
    }
    const left = until.getTime() - Date.now();
    if (left <= 0) {
      setUntil(null);
      return;
    }
    const next = setTimeout(() => tick((ticks) => ticks + 1), Math.min(left, 1_000));
    return () => clearTimeout(next);
  });
  const waitOn = (failure: SendFailure): boolean => {
    if (
      failure.kind !== 'refusal' ||
      failure.code !== 'request.rate_limited' ||
      failure.retry_after === undefined
    ) {
      return false;
    }
    setUntil(new Date(Date.now() + failure.retry_after * 1_000));
    return true;
  };
  return [until, waitOn];
}

/**
 * The line of a button that waits until `until`, which says when the person can try again
 * (UI-06), in `words`, which take how far off the time is: Sign in's, where none are given. The
 * screen draws it where it says the wait, such as under the button, or above the buttons of
 * Confirm it's you (SIGN_IN-028).
 */
export function WaitLine({
  until,
  words = say.tooManyTries,
}: {
  readonly until: Date;
  readonly words?: (until: string) => string;
}) {
  return (
    <p role="status" className="type-meta text-ink-2">
      {words(formatDate(until, 'until'))}
    </p>
  );
}

/**
 * Calls `send` once, as the screen shows, as Set up authenticator sends its start (SIGN_IN-033)
 * and Accept terms its read of the terms (SIGN_IN-047).
 */
export function useOnceShown(send: () => void): void {
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current) {
      sent.current = true;
      send();
    }
  });
}

// What a button does with a refusal of `request.rate_limited` that the shell gives back with a
// `Retry-After` (UI-06): it waits until then, with a line that says when the person can try again.

import { useEffect, useState } from 'react';
import { formatDate } from '../components';
import type { SendFailure } from './bridge';

/**
 * Whether `failure` is a refusal of `request.rate_limited` that holds a `Retry-After`, after which
 * the button that sent the request waits (UI-06).
 */
export function asksToWait(
  failure: SendFailure,
): failure is Extract<SendFailure, { kind: 'refusal' }> & { readonly retry_after: number } {
  return (
    failure.kind === 'refusal' && failure.code === 'request.rate_limited' && failure.retry_after !== undefined
  );
}

/**
 * The time until which the button that sent a request waits, after a refusal of
 * `request.rate_limited` that gave a `Retry-After`, or `null` while it waits for none, and what
 * takes such a refusal: it answers whether `failure` is one. The screen gives the button
 * `isWaiting` until then (COMPONENTS-040), and draws itself again each second meanwhile, so that
 * the line of the wait, `WaitLine`, says how far off the time is where the screen draws it, and
 * once the time has come, the button waits no more (UI-06).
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
    if (!asksToWait(failure)) {
      return false;
    }
    setUntil(new Date(Date.now() + failure.retry_after * 1_000));
    return true;
  };
  return [until, waitOn];
}

/**
 * The line of a button that waits until `until`, which says when the person can try again
 * (UI-06), in the area's `words`, which take how far off the time is. The screen draws it where it
 * says the wait, such as under the button, or above the buttons of a dialog.
 */
export function WaitLine({
  until,
  words,
}: {
  readonly until: Date;
  readonly words: (until: string) => string;
}) {
  return (
    <p role="status" className="type-meta text-ink-2">
      {words(formatDate(until, 'until'))}
    </p>
  );
}

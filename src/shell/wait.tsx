// What a button does with a refusal of `request.rate_limited` that the shell gives back with a
// `Retry-After` (UI-06): it waits until then, with a line that says when the person can try again.

import { useEffect, useState } from 'react';
import { formatDate } from '../components';
import type { SendFailure } from './bridge';

/** The last time that a `Date` holds, in milliseconds. */
const LAST_TIME = 8.64e15;

/**
 * The time until which the person waits after `failure`, where it is a refusal of
 * `request.rate_limited` that holds a `Retry-After` (UI-06), or `null` where it is none. One whose
 * seconds lead past the last time that a `Date` holds, which the contract doesn't rule out, gives
 * that time.
 */
export function waitAfter(failure: SendFailure): Date | null {
  if (
    failure.kind !== 'refusal' ||
    failure.code !== 'request.rate_limited' ||
    failure.retry_after === undefined
  ) {
    return null;
  }
  return new Date(Math.min(Date.now() + failure.retry_after * 1_000, LAST_TIME));
}

/**
 * The time until which the button that sent a request waits, after a refusal of
 * `request.rate_limited` that gave a `Retry-After`, or `null` while it waits for none, and what
 * takes such a refusal: it answers whether `failure` is one. Where the API counts by a thing that the
 * person gives, such as an address, `of` names the one that they give now, and each has a wait of its
 * own. The screen gives the button
 * `isWaiting` until then (COMPONENTS-040), and draws itself again each second meanwhile, so that
 * the line of the wait, `WaitLine`, says how far off the time is where the screen draws it, and
 * once the time has come, the button waits no more (UI-06).
 */
export function useWait(of = ''): readonly [Date | null, (failure: SendFailure) => boolean] {
  const [waits, setWaits] = useState<ReadonlyMap<string, Date>>(new Map());
  const until = waits.get(of) ?? null;
  const [, tick] = useState(0);
  useEffect(() => {
    if (until === null) {
      return;
    }
    const left = until.getTime() - Date.now();
    if (left <= 0) {
      setWaits((before) => new Map([...before].filter(([each]) => each !== of)));
      return;
    }
    const next = setTimeout(() => tick((ticks) => ticks + 1), Math.min(left, 1_000));
    return () => clearTimeout(next);
  });
  const waitOn = (failure: SendFailure): boolean => {
    const until = waitAfter(failure);
    if (until === null) {
      return false;
    }
    setWaits((before) => new Map(before).set(of, until));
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

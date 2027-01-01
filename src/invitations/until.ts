// How far off the end of an invitation is, as the rows say it, which changes as time passes.

import { useEffect, useState } from 'react';
import { formatDate } from '../components';

/** How many milliseconds pass at most before a time that is written so is written anew: how far off it is reads in minutes at the finest. */
const MINUTE = 60_000;

/**
 * How far off `at` is, a time as the API gives one, as `in 6 days`, or `null` once it has passed by the
 * device's clock. What calls this is drawn again as that changes.
 */
export function useUntil(at: string): string | null {
  const [, tick] = useState(0);
  const time = new Date(at);
  const left = time.getTime() - Date.now();
  useEffect(() => {
    if (left <= 0) {
      return undefined;
    }
    const next = setTimeout(() => tick((ticks) => ticks + 1), Math.min(left, MINUTE));
    return () => clearTimeout(next);
  });
  return left > 0 ? formatDate(time, 'until') : null;
}

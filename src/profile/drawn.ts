// Whether a part of the area still shows as the API answers a request that it sent.

import { type RefObject, useLayoutEffect, useRef } from 'react';

/**
 * Whether what calls this is drawn, and shows, as `shows` says of a dialog, which it reads as an answer
 * comes: where it has gone, a toast says what it would say itself (UI-05).
 */
export function useDrawn(shows = true): RefObject<boolean> {
  const drawn = useRef(false);
  useLayoutEffect(() => {
    drawn.current = shows;
    return () => {
      drawn.current = false;
    };
  }, [shows]);
  return drawn;
}

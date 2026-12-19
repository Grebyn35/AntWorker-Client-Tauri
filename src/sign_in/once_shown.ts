// The request that a screen of the area sends as it shows.

import { useEffect, useRef } from 'react';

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

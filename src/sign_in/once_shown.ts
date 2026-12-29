// What a screen of the area does once, as it shows.

import { useEffect, useRef } from 'react';

/**
 * Calls `act` once, as the screen shows, as Set up authenticator sends its start (SIGN_IN-033), Accept
 * terms its read of the terms (SIGN_IN-047), and the password's proof gives its field focus (SIGN_IN-087).
 */
export function useOnceShown(act: () => void): void {
  const acted = useRef(false);
  useEffect(() => {
    if (!acted.current) {
      acted.current = true;
      act();
    }
  });
}

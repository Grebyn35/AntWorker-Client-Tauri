// The panel in which the area's screens before the app stand (UI-02), as Confirm it's you, a
// dialog, stands in the components' `Modal` instead, and the request that a screen sends as it
// shows.

import { type ReactNode, useEffect, useRef } from 'react';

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

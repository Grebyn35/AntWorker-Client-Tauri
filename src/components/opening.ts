// The openings of a dialog, of a menu and of a popover, of which each draws what it holds anew.

import { useState } from 'react';

/**
 * The number of the last opening of the dialog, of the menu or of the popover that is open while `isOpen`, which
 * what it holds takes as React's `key`: each opening then starts with nothing of the one before, and its focus where it
 * starts, also while that still fades out.
 */
export function useOpening(isOpen: boolean): number {
  const [opening, setOpening] = useState({ isOpen, count: 0 });
  if (opening.isOpen !== isOpen) {
    setOpening({ isOpen, count: opening.count + (isOpen ? 1 : 0) });
  }
  return opening.count;
}

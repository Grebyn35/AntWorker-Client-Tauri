// The openings of a dialog, of which each draws a dialog of its own.

import { useState } from 'react';

/**
 * The number of the last opening of the dialog that is open while `isOpen`, which the dialog takes as
 * React's `key`: each opening then starts with nothing of the one before, also while that still fades out.
 */
export function useOpening(isOpen: boolean): number {
  const [opening, setOpening] = useState({ isOpen, count: 0 });
  if (opening.isOpen !== isOpen) {
    setOpening({ isOpen, count: opening.count + (isOpen ? 1 : 0) });
  }
  return opening.count;
}

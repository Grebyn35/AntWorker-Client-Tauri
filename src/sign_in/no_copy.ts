// The guard of a secret that a screen shows, whose copy the screen gives by its button alone
// (SIGN_IN-046, ADR-0044).

import { type RefObject, useEffect } from 'react';

/**
 * Cancels each `copy` and each `cut` event of the document of the element of `guarded`, while the
 * element is drawn, where a range of the document's selection intersects the element. The listener
 * is the document's, in its capture, so it hears the event whatever element of the page it goes to.
 */
export function useNoCopy(guarded: RefObject<Element | null>): void {
  useEffect(() => {
    const page = guarded.current?.ownerDocument;
    if (page === undefined) {
      return undefined;
    }
    const cancel = (event: Event): void => {
      const element = guarded.current;
      if (element !== null && holds(page.getSelection(), element)) {
        event.preventDefault();
      }
    };
    page.addEventListener('copy', cancel, true);
    page.addEventListener('cut', cancel, true);
    return () => {
      page.removeEventListener('copy', cancel, true);
      page.removeEventListener('cut', cancel, true);
    };
  }, [guarded]);
}

/** Whether a range of `selection` intersects `element`, as `Range.intersectsNode` reads it. */
function holds(selection: Selection | null, element: Element): boolean {
  if (selection === null) {
    return false;
  }
  for (let at = 0; at < selection.rangeCount; at += 1) {
    if (selection.getRangeAt(at).intersectsNode(element)) {
      return true;
    }
  }
  return false;
}

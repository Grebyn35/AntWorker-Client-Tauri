// What gives no copy of a secret: the handlers of a field that holds one that a person typed
// (SIGN_IN-002, SIGN_IN-009, SIGN_IN-026, ADR-0046), and the guard of a secret that a screen shows,
// which cancels the page's copy of it, so that the button that offers it copies it (SIGN_IN-046,
// ADR-0044).

import { type ClipboardEvent, type RefObject, useLayoutEffect } from 'react';

/**
 * The handlers of a field's input that cancel each `copy` and each `cut` event of the input, which
 * the field of the password (SIGN_IN-002) and the field `Recovery code` (SIGN_IN-009, SIGN_IN-026)
 * take.
 */
export const NO_COPY = {
  onCopy: (copied: ClipboardEvent<HTMLInputElement>) => copied.preventDefault(),
  onCut: (cut: ClipboardEvent<HTMLInputElement>) => cut.preventDefault(),
} as const;

/**
 * Cancels each `copy` and each `cut` event of the document of the element of `guarded`, whatever
 * element of the page the event goes to, where a range of the document's selection intersects the
 * element, while the element is drawn, from the commit that draws it: a copy that comes once the
 * element shows is canceled.
 */
export function useNoCopy(guarded: RefObject<Element | null>): void {
  // A layout effect runs in the commit that draws the element: React can run a passive effect in a
  // later turn of the event loop than that commit.
  useLayoutEffect(() => {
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
    // The listener is the document's, in its capture, so it hears the event whatever element of the
    // page it goes to.
    page.addEventListener('copy', cancel, true);
    page.addEventListener('cut', cancel, true);
    return () => {
      page.removeEventListener('copy', cancel, true);
      page.removeEventListener('cut', cancel, true);
    };
  }, [guarded]);
}

/**
 * Whether a range of `selection` intersects `element`, as `Range.intersectsNode` reads it. Not
 * `Selection.containsNode` with partial containment: jsdom 31, which the window tests run in, reads
 * by it a selection that starts before the element, or ends after it, as holding it, also one that
 * ends before it starts.
 */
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

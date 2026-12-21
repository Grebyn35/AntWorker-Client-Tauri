// What the window tests of a secret that gives no copy share: a copy and a cut of a field, and of
// a selection of the page, also in the turn in which the page draws what the selection holds
// (SIGN_IN-002, SIGN_IN-009, SIGN_IN-026, SIGN_IN-046).

import { createEvent, fireEvent, waitFor } from '@testing-library/dom';
import { expect } from 'vitest';

/**
 * Fires a copy and then a cut at `field`, and fails unless the page canceled each, where `state`
 * names the field's state in the failure's message.
 */
export function expectNoCopyAndNoCut(field: HTMLInputElement, state = ''): void {
  const { copy, cut } = copyAndCutAt(field);
  expect([copy, cut], state).toEqual([true, true]);
}

/** Whether the page canceled a copy and a cut of a selection, as {@link copyAndCut} gives them. */
export interface Canceled {
  readonly copy: boolean;
  readonly cut: boolean;
}

/**
 * Has the document's selection hold `selected` alone, fires a copy and then a cut at the element
 * where `selected` starts, and empties the selection. Gives whether each was canceled. Where
 * `stopped` holds, that element stops the propagation of each, as a handler of the page's may.
 */
export function copyAndCut(selected: Range, stopped = false): Canceled {
  const selection = document.getSelection();
  if (selection === null) {
    throw new Error('the document has a selection');
  }
  selection.removeAllRanges();
  selection.addRange(selected);
  const start = selected.startContainer;
  const at = start instanceof Element ? start : start.parentElement;
  if (at === null) {
    throw new Error('a selection of the page starts in an element');
  }
  const stop = (event: Event): void => event.stopPropagation();
  if (stopped) {
    at.addEventListener('copy', stop);
    at.addEventListener('cut', stop);
  }
  const canceled = copyAndCutAt(at);
  at.removeEventListener('copy', stop);
  at.removeEventListener('cut', stop);
  selection.removeAllRanges();
  return canceled;
}

/** Fires a copy and then a cut at `element`, and gives whether the page canceled each. */
function copyAndCutAt(element: Element): Canceled {
  const copy = createEvent.copy(element);
  fireEvent(element, copy);
  const cut = createEvent.cut(element);
  fireEvent(element, cut);
  return { copy: copy.defaultPrevented, cut: cut.defaultPrevented };
}

/**
 * Calls `show`, which has the page draw what `drawn` finds, and copies and cuts a selection of what
 * `drawn` finds, as {@link copyAndCut} does, at the first change of the page after which it finds
 * an element, in the turn of the event loop in which React drew it. Gives whether each was canceled.
 */
export async function copyAndCutAsDrawn(drawn: () => Element | null, show: () => void): Promise<Canceled> {
  let canceled: Canceled | null = null;
  // An observer of the page's changes hears a change in the turn of the event loop in which React
  // drew it: before a passive effect of that drawing that React runs in a later turn.
  const changes = new MutationObserver(() => {
    const element = drawn();
    if (canceled === null && element !== null) {
      canceled = copyAndCut(rangeOf(element));
    }
  });
  changes.observe(document.body, { childList: true, subtree: true });
  try {
    show();
    return await waitFor(() => {
      if (canceled === null) {
        throw new Error('the page drew nothing that the test finds');
      }
      return canceled;
    });
  } finally {
    changes.disconnect();
  }
}

/** A range of the page that holds what `node` holds, or `node` itself where `whole` is given. */
export function rangeOf(node: Node, whole?: 'whole'): Range {
  const range = document.createRange();
  if (whole === undefined) {
    range.selectNodeContents(node);
  } else {
    range.selectNode(node);
  }
  return range;
}

// What draws React's components in a window test.

import { configure } from '@testing-library/dom';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { testPage } from './page';

/** Whether React waits, in a test, for what `act` holds to end before it hands the page back. */
function actsInTests(acts: boolean): void {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', acts);
}

actsInTests(true);

// What a test does as a person, such as a click, draws what it changes before the test reads the
// page: each event that it sends is held in `act`, and React doesn't ask for `act` around the
// updates that come between the events of one action, or in the turn of the event loop after it.
configure({
  eventWrapper: (send) => {
    let sent: unknown;
    actsInTests(true);
    try {
      act(() => {
        sent = send();
      });
    } finally {
      actsInTests(false);
    }
    return sent;
  },
  asyncWrapper: async (action) => {
    actsInTests(false);
    try {
      const done = await action();
      // The work that the action left for the next turn of the event loop, such as React Aria's
      // end of a press, which a timer set for no time at all runs.
      await new Promise((turned) => setTimeout(turned));
      return done;
    } finally {
      actsInTests(true);
    }
  },
});

// The page of a window test lays nothing out, so no element stands at any point of it.
document.elementFromPoint ??= () => null;

let drawn: Root | null = null;

/** What a test drew: the element that holds it, and how it draws something else there. */
export interface Drawn {
  readonly root: HTMLElement;
  /** Draws `node` in the place of what is drawn, as a component's new properties do. */
  redraw(node: ReactNode): void;
}

/** Draws `node` in a page of the test's own, in place of what an earlier test drew. */
export function draw(node: ReactNode): Drawn {
  act(() => drawn?.unmount());
  const { root } = testPage();
  const created = createRoot(root);
  drawn = created;
  const redraw = (next: ReactNode): void => act(() => created.render(next));
  redraw(node);
  return { root, redraw };
}

// What draws React's components in a window test.

import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { testPage } from './page';

// React waits, in a test, for what `act` holds to end before it hands the page back.
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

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

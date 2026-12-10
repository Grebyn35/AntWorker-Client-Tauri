// The page that a window test draws the window's code in (TEST-02), and the automated
// accessibility check that each drawn state passes (UI-11).

import axe from 'axe-core';
import { expect } from 'vitest';

/** A page of a test's own: the element that the app is drawn in, and the page that holds it. */
export interface TestPage {
  /** A page whose uncaught errors are this test's alone. */
  readonly page: Window;
  /** The element that the app is drawn in. */
  readonly root: HTMLElement;
}

/** Makes a page for one test, in place of what an earlier test drew. */
export function testPage(): TestPage {
  const frame = document.createElement('iframe');
  const root = document.createElement('div');
  document.body.replaceChildren(frame, root);
  const page = frame.contentWindow;
  if (page === null) {
    throw new Error('a frame in the document has a page');
  }
  return { page, root };
}

/** Fails where what `element` holds breaks a rule of the automated accessibility check. */
export async function expectAccessible(element: Element): Promise<void> {
  // While the check reads the page, a component's own timer may change what it draws, as the code
  // boxes' do after they appear: React asks for no `act` around such a change then.
  const acts: unknown = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false);
  try {
    // The page of a window test draws no pixels, so the check of contrast has nothing to read.
    const results = await axe.run(element, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations).toEqual([]);
  } finally {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', acts);
  }
}

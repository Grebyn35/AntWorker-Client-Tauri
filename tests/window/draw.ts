// What draws React's components in a window test, and takes them away as it ends, and the wait of a
// turn of the event loop for what the window does by itself.

import { DEFAULT_EXIT_DURATION } from '@heroui/react';
import { configure } from '@testing-library/dom';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, vi } from 'vitest';
import { toast, WindowLocale } from '../../src/components';
import { testPage } from './page';
import { removeStandInShell } from './shell';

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
      // end of a press, which a timer set for no time at all runs. A test that moves the clock
      // itself runs that timer as it moves the clock.
      if (!vi.isFakeTimers()) {
        await new Promise((turned) => setTimeout(turned));
      }
      return done;
    } finally {
      actsInTests(true);
    }
  },
});

// The page of a window test lays nothing out, so no element stands at any point of it, and no
// element's size changes.
document.elementFromPoint ??= () => null;
globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

// The page of a window test runs no animation, so no element has one: the indicator of the chosen
// tab asks for its animations as it moves.
Element.prototype.getAnimations ??= () => [];

// The page of a window test draws no pixels, so a canvas gives nothing to draw on, as the
// accessibility check asks of one, where the page's own would print that it can't.
HTMLCanvasElement.prototype.getContext = () => null;

let drawn: Root | null = null;

afterEach(endTheTest);

/**
 * Takes away what a test leaves as it ends, as the `afterEach` of this file does by calling it:
 * what the test drew goes, in `act`, once the clock is the real one again where the test moved it
 * itself, and then the toasts that it showed, and a hold of their time. A commit that React made
 * outside `act`, as for an event that no action of the test sent, queues in React's own scheduler a
 * flush of its effects, which reads the page's `window` first: the turn of the event loop in which
 * that scheduler runs comes before the test ends, while the page is there.
 */
export async function endTheTest(): Promise<void> {
  vi.useRealTimers();
  undraw();
  // HeroUI's toasts wait in one queue of its module, which outlives a page: each test's leave it
  // with the test, so that no test meets another's (TEST-05). A toast that closes stays in the
  // queue while it leaves, for the queue's `DEFAULT_EXIT_DURATION`, which the clock moves past.
  // The region of the toasts calls the queue's `pauseAll` as the pointer or focus comes into it,
  // which holds the time of each toast, and `resumeAll` as it leaves: a test that ended with either
  // in the region took the region away above, and left the hold, which the queue's `resumeAll`
  // ends here.
  vi.useFakeTimers();
  act(() => {
    toast.clear();
    vi.advanceTimersByTime(DEFAULT_EXIT_DURATION);
    toast.resumeAll();
  });
  vi.useRealTimers();
  expect(toast.getQueue().visibleToasts).toEqual([]);
  await new Promise((turned) => setImmediate(turned));
}

/**
 * Lets what the window does by itself after a press or a message of the shell come about, such as
 * a read that it sends: a turn of the event loop, in `act`.
 */
export async function settled(): Promise<void> {
  await act(() => new Promise((done) => setTimeout(done, 0)));
}

/**
 * Takes away what the test drew, in `act`, so that what it ends as it goes, such as a listener of a
 * message of the shell, ends while the stand-in for the shell is there: a test's own `afterEach`
 * runs before the one of this file.
 */
export function undraw(): void {
  act(() => drawn?.unmount());
  drawn = null;
}

/**
 * Takes away what the test drew, as {@link undraw} does, and then the stand-in for the shell, so
 * that what the drawing ends as it goes, such as the start's listener of the shell's messages, ends
 * while the stand-in is there.
 */
export function undrawAndRemoveStandInShell(): void {
  undraw();
  removeStandInShell();
}

/** What a test drew: the element that holds it, and how it draws something else there. */
export interface Drawn {
  readonly root: HTMLElement;
  /** Draws `node` in the place of what is drawn, as a component's new properties do. */
  redraw(node: ReactNode): void;
}

/**
 * Draws `node` in a page of the test's own, in place of what an earlier test drew, inside
 * `WindowLocale`, as the window's composition file draws the window.
 */
export function draw(node: ReactNode): Drawn {
  act(() => drawn?.unmount());
  const { root } = testPage();
  const created = createRoot(root);
  drawn = created;
  const redraw = (next: ReactNode): void =>
    act(() => created.render(createElement(WindowLocale, null, next)));
  redraw(node);
  return { root, redraw };
}

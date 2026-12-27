// What draws React's components in a window test, and takes them away as it ends, and the wait of a
// turn of the event loop for what the window does by itself.

import { DEFAULT_EXIT_DURATION } from '@heroui/react';
import { configure } from '@testing-library/dom';
import { act, createElement, type ReactNode, use } from 'react';
import { TooltipTrigger, type TooltipTriggerState, TooltipTriggerStateContext } from 'react-aria-components';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, vi } from 'vitest';
import { followRegion, toast, WindowLocale } from '../../src/components';
import { deferred, expectPageAccessible, testPage } from './page';
import { PNG_START } from './pictures';
import { removeStandInShell } from './shell';

/** Whether React waits, in a test, for what `act` holds to end before it hands the page back. */
function actsInTests(acts: boolean): void {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', acts);
}

actsInTests(true);

// Whether a field is losing focus, from before user-event's own listener of that, on the document,
// hears of it until after: it then sends the field's event `change`, where the person typed in it.
let losesFocus = false;
window.addEventListener('blur', () => (losesFocus = true), { capture: true });
document.documentElement.addEventListener('blur', () => (losesFocus = false), { capture: true });

// What a test does as a person, such as a click, draws what it changes before the test reads the
// page: each event that it sends is held in `act`, and React doesn't ask for `act` around the
// updates that come between the events of one action, or in the turn of the event loop after it.
// The event `change` of a field that loses focus is sent as it is, since a screen moves focus while
// React works, when `act` can't draw.
//
// What a test waits for comes within 10 seconds, in the place of the library's 1 second, in which a
// slow machine doesn't always start the window (TEST-05).
configure({
  asyncUtilTimeout: 10_000,
  eventWrapper: (send) => {
    if (losesFocus) {
      return send();
    }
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

// The page of a window test draws its frames by a timer of jsdom's, which starts once a frame is
// asked for, or focus goes with an element that leaves the page, and ends once none is. On a clock
// that a test moves, or that the end of one moves (`endTheTest`), a timer that starts never ends,
// and the page draws no frame after it, in the tests that follow either. So a frame is always asked
// for, from before the first test on, and the timer stays the first, of the real clock.
const drawFrames = window.requestAnimationFrame.bind(window);
const keepDrawing = (): number => drawFrames(keepDrawing);
keepDrawing();

// The page of a window test runs no animation, so no element has one: the indicator of the chosen
// tab asks for its animations as it moves.
Element.prototype.getAnimations ??= () => [];

// The page of a window test draws no pixels, so a canvas gives nothing to draw on, as the
// accessibility check asks of one, where the page's own would print that it can't.
HTMLCanvasElement.prototype.getContext = () => null;

// The page of a window test makes no address of a `Blob` and draws no image. Its stand-in gives
// each `Blob` an address of its own, `blob:test/<n>`, until the address is revoked. The decode of an
// image at such an address draws it where the bytes of its `Blob` start as a picture of the
// Portable Network Graphics (PNG) does, with `PNG_START` of `tests/window/pictures.ts`, as the tests'
// pictures do, and fails otherwise, at once, but while a test holds the decodes (`holdDecodes`).
// Such an image is whole, with a width, whatever its `Blob` holds.
const blobs = new Map<string, Blob>();
let blobsMade = 0;
URL.createObjectURL = (blob: Blob): string => {
  blobsMade += 1;
  const address = `blob:test/${blobsMade}`;
  blobs.set(address, blob);
  return address;
};
URL.revokeObjectURL = (address: string): void => {
  blobs.delete(address);
};
/**
 * What lets each decode that waits go, in the order in which they started, while a test holds the
 * decodes, and `null` otherwise.
 */
let heldDecodes: (() => void)[] | null = null;
HTMLImageElement.prototype.decode = async function decode(this: HTMLImageElement): Promise<void> {
  const blob = blobs.get(this.src);
  const held = heldDecodes;
  if (held !== null) {
    const go = deferred<void>();
    held.push(() => go.resolve());
    await go.promise;
  }
  const bytes = new Uint8Array(blob === undefined ? new ArrayBuffer(0) : await blob.arrayBuffer());
  if (!PNG_START.every((byte, at) => bytes[at] === byte)) {
    throw new DOMException('the picture draws no image', 'EncodingError');
  }
};
Object.defineProperty(HTMLImageElement.prototype, 'complete', {
  get(this: HTMLImageElement): boolean {
    return blobs.has(this.src);
  },
});
Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
  get(this: HTMLImageElement): number {
    return blobs.has(this.src) ? 1 : 0;
  },
});

/** Whether the page holds the address `address` of a `Blob`, which wasn't revoked. */
export function isHeld(address: string): boolean {
  return blobs.has(address);
}

/** The address of each `Blob` that the page holds, which wasn't revoked. */
export function heldBlobs(): string[] {
  return [...blobs.keys()];
}

/** The `Blob` that the page holds at the address `address`, which wasn't revoked, or `undefined`. */
export function blobAt(address: string): Blob | undefined {
  return blobs.get(address);
}

/**
 * Holds each decode of an image that starts from now on until the test calls the function that
 * this gives, which lets each go, in the order in which they started, and holds none after it, as
 * the test's end does too.
 */
export function holdDecodes(): () => void {
  heldDecodes = [];
  return letDecodesGo;
}

/** Lets each decode that waits go, in the order in which they started, and holds none after it. */
function letDecodesGo(): void {
  const held = heldDecodes ?? [];
  heldDecodes = null;
  for (const go of held) {
    go();
  }
}

// The window's forms send nothing by their own submission, the default action of the event `submit`
// (`sign_in`'s spec, A form's sending): each event `submit` that reaches the page's window with that
// action not prevented is counted, and the test's end fails where one did.
let formsSubmitted = 0;
window.addEventListener('submit', (event) => {
  if (!event.defaultPrevented) {
    formsSubmitted += 1;
  }
});

let drawn: Root | null = null;

afterEach(endTheTest);

/**
 * HeroUI's queue of toasts as it runs, whose `destroy` ends the waits of the toasts that leave and
 * keeps the queue usable: the queue that `toast.getQueue` gives is typed as React Stately's, which
 * has no `destroy`.
 */
interface LeavingToasts {
  readonly destroy: () => void;
}

/** A part of a tooltip that shows nothing, and gives `hold` what opens and closes the tooltip. */
function HeldTooltip({ hold }: { readonly hold: (tooltip: TooltipTriggerState | null) => void }): null {
  hold(use(TooltipTriggerStateContext));
  return null;
}

/**
 * Opens a tooltip of its own, outside the page, which ends each wait of React Aria's to show a
 * tooltip or to forget one, and gives what closes it, runs the timers that wait on the clock that
 * the test's end moves, by which React Aria forgets it, and takes it away. React Aria's module holds
 * whether a tooltip showed lately, while the next shows at once (COMPONENTS-017), and so for good
 * where a tooltip went with its page, or where the clock that counted that time stopped.
 */
function openTooltip(): () => void {
  const root = createRoot(document.createElement('div'));
  const held: { tooltip: TooltipTriggerState | null } = { tooltip: null };
  const hold = (tooltip: TooltipTriggerState | null): void => {
    held.tooltip = tooltip;
  };
  act(() => root.render(createElement(TooltipTrigger, null, createElement(HeldTooltip, { hold }))));
  act(() => held.tooltip?.open(true));
  return () => {
    act(() => {
      held.tooltip?.close(true);
      vi.runOnlyPendingTimers();
    });
    act(() => root.unmount());
  };
}

/**
 * Takes away what a test leaves as it ends, as the `afterEach` of this file does by calling it. What
 * the page holds passes the accessibility check first ({@link expectPageAccessible}). Then, on a
 * clock of its own, which takes the place of the one that the test moved where it moved one, what
 * the test drew goes, in `act`, and then the region that the test gave the dates, a hold of the
 * decodes ({@link holdDecodes}), the toasts that it showed, a hold of their time, and what React
 * Aria holds of a tooltip that showed ({@link openTooltip}), and then the real clock is back. A commit that React made outside `act`,
 * as for an event that no action of the test sent, queues in React's own scheduler a flush of its
 * effects, which reads the page's `window` first: the turn of the event loop in which that
 * scheduler runs comes before the test ends, while the page is there. It fails where an event
 * `submit` of a form reached the page's window with its default action not prevented, since the
 * test before it ended.
 */
export async function endTheTest(): Promise<void> {
  vi.useRealTimers();
  await expectPageAccessible();
  // A wait of React Aria's tooltips that the test left on the real clock is ended on that clock.
  const closeTooltip = openTooltip();
  // HeroUI's toasts wait in one queue of its module, which outlives a page: each test's leave it
  // with the test, so that no test meets another's (TEST-05). A toast that closes stays in the
  // queue while it leaves, for the queue's `DEFAULT_EXIT_DURATION`, which the clock moves past, so
  // the page is taken away on that clock too, since an area that goes may close a toast that it
  // showed. A toast that such an area closed as a test's own end took the page away left on the
  // real clock, whose wait the queue's `destroy` ends, so that `clear` closes it again on this one.
  // The region of the toasts calls the queue's `pauseAll` as the pointer or focus comes into it,
  // which holds the time of each toast, and `resumeAll` as it leaves: a test that ended with either
  // in the region took the region away below, and left the hold, which the queue's `resumeAll` ends
  // here.
  vi.useFakeTimers();
  undraw();
  followRegion(null);
  letDecodesGo();
  act(() => {
    (toast.getQueue() as unknown as LeavingToasts).destroy();
    toast.clear();
    vi.advanceTimersByTime(DEFAULT_EXIT_DURATION);
    toast.resumeAll();
  });
  closeTooltip();
  vi.useRealTimers();
  expect(toast.getQueue().visibleToasts).toEqual([]);
  const submitted = formsSubmitted;
  formsSubmitted = 0;
  expect(submitted, 'forms submitted by their own default action').toBe(0);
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
 * Takes away what the test drew, in `act`.
 */
export function undraw(): void {
  act(() => drawn?.unmount());
  drawn = null;
}

/**
 * Takes away what the test drew, as {@link undraw} does, and then the stand-in for the shell, for a
 * test that draws several cases in turn: what the drawing ends as it goes, such as the start's
 * listener of the shell's messages, ends while the stand-in is there. As a test ends, the `afterEach`
 * of this file does the first, and the one of `tests/window/shell.ts` the second after it.
 */
export function undrawAndRemoveStandInShell(): void {
  undraw();
  removeStandInShell();
}

/** What `removeStandInShell` throws as it takes the stand-in for the shell away, or `null` where it throws nothing. */
export function thrownOnRemoval(): string | null {
  try {
    removeStandInShell();
    return null;
  } catch (why) {
    return why instanceof Error ? why.message : String(why);
  }
}

/** What a test drew: the element that holds it, and how it draws something else there. */
export interface Drawn {
  readonly root: HTMLElement;
  /** Draws `node` in the place of what is drawn, as a component's new properties do. */
  redraw(node: ReactNode): void;
  /**
   * Draws `node` in the place of what is drawn, as {@link redraw} does, at once, by React's
   * `flushSync`, and gives what `read` reads of the page as that drawing leaves it: with what an
   * update that a layout effect asked for drew, and before React draws what an update that an
   * effect of `useEffect` asked for, which it draws before this ends.
   */
  redrawAndRead<T>(node: ReactNode, read: () => T): T;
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
  const redrawAndRead = <T>(next: ReactNode, read: () => T): T => {
    let seen = (): T => {
      throw new Error('the drawing ended before the page was read');
    };
    act(() => {
      flushSync(() => created.render(createElement(WindowLocale, null, next)));
      const value = read();
      seen = () => value;
    });
    return seen();
  };
  redraw(node);
  return { root, redraw, redrawAndRead };
}

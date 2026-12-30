// The page that a window test draws the window's code in (TEST-02): the automated accessibility check,
// which the page passes as each test ends (UI-11), how a test reads still bars, that an element stands
// right under another or that elements come in an order, the theme, the tooltip and the toast that
// show, the six code boxes, and a promise that the test settles. How a test presses a control and reads
// what it says is in `controls.ts`, and the clock that a test moves in `clock.ts`.

import { screen, within } from '@testing-library/dom';
import type userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { expect, vi } from 'vitest';
import { moveClock } from './clock';

/** A page of a test's own: the element that the app is drawn in, and the page that holds it. */
interface TestPage {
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

/**
 * How many turns the accessibility check takes where the test moves the clock, before the test
 * fails: no timer runs between the turns, so the test runner's limit of a test's time ends none.
 */
const CHECK_TURNS = 1000;

/**
 * Fails where what `element` holds breaks a rule of the automated accessibility check, and where
 * `element`, or an element that holds it, has `aria-hidden="true"`. Confirm it's you is drawn in
 * the document's body, outside the element that the test draws in, which React Aria gives
 * `aria-hidden="true"` while the dialog is open: a test checks a state of the dialog by giving the
 * dialog, as `expectAccessible(dialog())` does. Where `behindDialog` is true, a dialog is open over
 * `element`, and the check passes over what can take focus in an element that `aria-hidden` hides:
 * React Aria hides so what the dialog stands over, where it keeps focus in the dialog.
 */
export async function expectAccessible(element: Element, behindDialog = false): Promise<void> {
  if (element.closest('[aria-hidden="true"]') !== null) {
    throw new Error(
      'the accessibility check reads no element that aria-hidden hides: give it the open dialog',
    );
  }
  // While the check reads the page, a component's own timer may change what it draws, as the code
  // boxes' do after they appear: React asks for no `act` around such a change then.
  const acts: unknown = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false);
  // The page of a window test lays nothing out, so each element's box is empty: the `overflow:
  // hidden` that React Aria gives the document's element while a dialog is open would have the
  // check read each element as off the screen, the labels among them.
  const root = element.ownerDocument.documentElement;
  const overflow = root.style.overflow;
  root.style.overflow = '';
  try {
    // The page of a window test draws no pixels, so the check of contrast has nothing to read.
    // Behind a dialog, what is hidden takes no focus, since the dialog keeps it.
    const check = axe.run(element, {
      rules: { 'color-contrast': { enabled: false }, 'aria-hidden-focus': { enabled: !behindDialog } },
    });
    // Where the test moves the clock (TEST-05), the check waits for timers that it sets for no
    // time at all: each turn runs the timers that are due, and moves the clock by nothing.
    let ended = false;
    check.then(
      () => {
        ended = true;
      },
      () => {
        ended = true;
      },
    );
    for (let turn = 0; vi.isFakeTimers() && !ended; turn += 1) {
      if (turn === CHECK_TURNS) {
        throw new Error(`the accessibility check didn't end in ${CHECK_TURNS} turns of the test's clock`);
      }
      vi.advanceTimersByTime(0);
      await Promise.resolve();
    }
    const results = await check;
    expect(results.violations).toEqual([]);
  } finally {
    root.style.overflow = overflow;
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', acts);
  }
}

/** What finds an open dialog, a confirmation or a popover, and no toast, which has the role of a confirmation in the toasts' region. */
const OPEN_DIALOG = '[role="dialog"], [role="alertdialog"]:not([role="region"] *)';

/**
 * Fails where what the page holds as a test ends breaks a rule of the automated accessibility check
 * ({@link expectAccessible}): each element directly in the document's body that holds another, such
 * as the one that the test drew in, an open dialog and the region of the toasts, but one that
 * `aria-hidden="true"` hides, as an open dialog hides what it stands over, and React Aria's own
 * announcer, which keeps the ID of a part that has gone. Of an element in which a part alone is
 * hidden so, as the page beside the status of the toasts, the check reads the rest.
 */
export async function expectPageAccessible(): Promise<void> {
  const dialog = document.querySelector(OPEN_DIALOG);
  for (const part of [...document.body.children]) {
    const hidden = part.getAttribute('aria-hidden') === 'true';
    if (part.childElementCount > 0 && !hidden && !part.hasAttribute('data-live-announcer')) {
      await expectAccessible(part, dialog !== null && !part.contains(dialog));
    }
  }
}

/** What finds a bar of the components' `Skeleton`, as {@link expectStillBars} says. */
const BAR = '.skeleton';

/**
 * Fails unless `root` shows still bars, which a test finds by the classes that the components'
 * `Skeleton` gives them (TEST-06): `skeleton` on each bar, and `skeleton--none` on one that stands
 * still.
 */
export function expectStillBars(root: Element): void {
  const bars = root.querySelectorAll(BAR);
  expect(bars.length).toBeGreaterThan(0);
  for (const bar of bars) {
    expect(bar.classList.contains('skeleton--none')).toBe(true);
  }
}

/** Fails where `root` shows a bar, which a test finds as {@link expectStillBars} does. */
export function expectNoBars(root: Element): void {
  expect(root.querySelectorAll(BAR)).toHaveLength(0);
}

/**
 * What holds the bars that `root` shows, each of which a test finds as {@link expectStillBars}
 * does: the nearest element that holds them all ({@link holderOf}). Throws where `root` shows none.
 */
export function barsOf(root: Element): Element {
  const [first, ...others] = root.querySelectorAll(BAR);
  if (first === undefined) {
    throw new Error('no bar shows');
  }
  return holderOf(first, ...others);
}

/**
 * Fails unless `lower` stands right under `upper`, by the order of the page's elements: `lower`
 * comes after `upper`, neither holds the other, each element that starts between the end of
 * `upper` and the start of `lower` holds `lower`, is a `noscript`, which a page that runs scripts
 * doesn't show, is a `template`, whose content no page shows, as the one in which React Aria builds
 * a list box's items, or has the attribute `hidden`, which no page shows, as the marks of the focus
 * scope that React Aria's list box stands in, and each text between them outside such elements is white space alone.
 * The page of a window test lays nothing out, so this reads no element's box: a test gives as
 * `upper` and `lower` the whole of what stands there, such as the row of a field that holds the
 * button beside its input ({@link holderOf}).
 */
export function expectRightUnder(lower: Element, upper: Element): void {
  const order = upper.compareDocumentPosition(lower);
  expect(order & Node.DOCUMENT_POSITION_FOLLOWING, 'the lower element comes after the upper one').not.toBe(0);
  expect(
    order & (Node.DOCUMENT_POSITION_CONTAINS | Node.DOCUMENT_POSITION_CONTAINED_BY),
    'neither element holds the other',
  ).toBe(0);
  const between: string[] = [];
  let at = nextOutside(upper);
  while (at !== null && at !== lower) {
    if (at instanceof Element && at.contains(lower)) {
      at = at.firstChild;
      continue;
    }
    if (at instanceof Element) {
      if (!['NOSCRIPT', 'TEMPLATE'].includes(at.tagName) && !at.hasAttribute('hidden')) {
        between.push(at.outerHTML.slice(0, 120));
      }
    } else if (at.nodeType === Node.TEXT_NODE && (at.textContent ?? '').trim() !== '') {
      between.push(at.textContent ?? '');
    }
    at = nextOutside(at);
  }
  expect(between, 'what stands between the two elements').toEqual([]);
}

/**
 * Fails unless `one` and `other` stand right beside each other: whichever of the two comes first in
 * the page's order, the other stands right under it, as {@link expectRightUnder} reads it, which a
 * page that lays nothing out can't tell from beside.
 */
export function expectRightBeside(one: Element, other: Element): void {
  if (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) {
    expectRightUnder(other, one);
  } else {
    expectRightUnder(one, other);
  }
}

/**
 * Fails unless each of `elements` comes after the one before it, by the order of the page's
 * elements, as an element that another holds comes after it. The page of a window test lays
 * nothing out, so this reads no element's box.
 */
export function expectInOrder(...elements: Element[]): void {
  for (const [index, element] of elements.slice(1).entries()) {
    const before = elements[index] as Element;
    expect(
      before.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
      `element ${index + 1} comes after element ${index}`,
    ).not.toBe(0);
  }
}

/** The node that comes after `node` and all that it holds, in the page's order, or `null` where none does. */
function nextOutside(node: Node): Node | null {
  for (let at: Node | null = node; at !== null; at = at.parentNode) {
    if (at.nextSibling !== null) {
      return at.nextSibling;
    }
  }
  return null;
}

/**
 * The nearest element that is `first` or holds it, and holds each of `others`, such as the row of a
 * field that holds its input and the button beside it. Throws where none does.
 */
export function holderOf(first: Element, ...others: Element[]): Element {
  for (let at: Element | null = first; at !== null; at = at.parentElement) {
    const holder = at;
    if (others.every((other) => holder.contains(other))) {
      return holder;
    }
  }
  throw new Error('no element holds each of the elements');
}

/**
 * The theme that the page shows on `element`, the page's root where none is given: the attribute
 * `data-theme` of the nearest element that is `element` or holds it and has that attribute, which
 * gives what it holds the tokens of the light or the dark theme, or `null` where none has it.
 */
export function shownTheme(element: Element = document.documentElement): string | null {
  return element.closest('[data-theme]')?.getAttribute('data-theme') ?? null;
}

/**
 * The toast whose title is `title`, as a screen reader names it: React Aria gives each toast of the
 * region the role `alertdialog`, which its title names. Throws where no such toast shows, or more
 * than one does. The toast of something that is done leaves by itself after 4 seconds (SHELL-065), and
 * `waitFor` waits longer: a test of what else takes it away has the system reduce motion, by which a
 * toast goes at once, and reads that it has gone without `waitFor`, under which it goes whatever the
 * code does.
 */
export function toastOf(title: string): HTMLElement {
  return screen.getByRole('alertdialog', { name: title });
}

/**
 * Presses `Close` in the toast whose title is `title` ({@link toastOf}), as `person`, whose clock
 * the test moves, and moves the clock by 1 second, longer than HeroUI's queue of the toasts keeps a
 * toast that was closed while it leaves. Fails where an element in the page's body, other than a
 * script or a style, then has `title` as its own text.
 */
export async function expectToastToGoOnceClosed(
  person: ReturnType<typeof userEvent.setup>,
  title: string,
): Promise<void> {
  await person.click(within(toastOf(title)).getByRole('button', { name: 'Close' }));
  moveClock(1_000);
  expect(screen.queryByText(title)).toBeNull();
}

/** The input of the six code boxes that `name` names, which take the code in one input. */
export function codeBoxesNamed(name: string): HTMLInputElement {
  const input = screen.getByRole('textbox', { name });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('the code boxes take their characters in an input');
  }
  return input;
}

/**
 * Fails unless `field`, a field of a code, holds `typed` and no mark of a code that the API refused,
 * and no alert, such as the line of such a code, shows in `root`.
 */
export function expectCodeKept(root: HTMLElement, field: HTMLInputElement, typed: string): void {
  expect(field.value).toBe(typed);
  expect(field.getAttribute('aria-invalid')).not.toBe('true');
  expect(within(root).queryByRole('alert')).toBeNull();
}

/**
 * The words of the tooltip that shows, or `null` where none does. A tooltip of a control in an open
 * dialog stands outside the dialog, where React Aria hides it from a screen reader, so the tooltip
 * is read whether or not it is hidden so.
 */
export function tooltip(): string | null {
  return screen.queryByRole('tooltip', { hidden: true })?.textContent ?? null;
}

/** A promise, with what resolves it and what rejects it. */
export function deferred<T>(): {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (why: unknown) => void;
} {
  let resolve: (value: T) => void = () => undefined;
  let reject: (why: unknown) => void = () => undefined;
  const promise = new Promise<T>((resolved, rejected) => {
    resolve = resolved;
    reject = rejected;
  });
  return { promise, resolve, reject };
}

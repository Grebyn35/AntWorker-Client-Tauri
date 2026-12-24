// The page that a window test draws the window's code in (TEST-02), the automated accessibility check
// that each drawn state passes (UI-11), how a test reads still bars, or that none shows, reads that an
// element stands right under another, or that elements come in an order, walks the page by its keys,
// presses a control that works or waits and reads that it took no press, reads that a button works,
// that a control is disabled, or that it waits, puts a dialog over the page, gives a control keyboard
// focus, waits until focus comes back to a control as the popover that it opened closes, waits until
// the page has drawn a frame, reads the theme that the page shows, finds the tooltip and the toast
// that show, closes a toast and reads it gone, finds the input of six code boxes, the person whose
// clock the test moves (TEST-05), and a promise that the test settles.

import { fireEvent, screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { act } from 'react';
import { expect, vi } from 'vitest';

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
 * dialog, as `expectAccessible(dialog())` does.
 */
export async function expectAccessible(element: Element): Promise<void> {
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
    const check = axe.run(element, { rules: { 'color-contrast': { enabled: false } } });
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

/** Presses Tab until `control` has focus, as a person walks the page, and fails where it hasn't after 10 presses. */
export async function tabTo(control: HTMLElement): Promise<void> {
  for (let stop = 0; stop < 10 && document.activeElement !== control; stop += 1) {
    await userEvent.tab();
  }
  expect(document.activeElement).toBe(control);
}

/** Walks the page to `control`, as {@link tabTo} does, and presses `key` on it, Enter where none is given. */
export async function pressByKey(control: HTMLElement, key = '{Enter}'): Promise<void> {
  await tabTo(control);
  await userEvent.keyboard(key);
}

/**
 * Has `person` press `button`, a button that works or waits or a link that waits, with the pointer,
 * and then with Enter, once it has given `button` focus, and fails unless `button` takes it, as a
 * disabled element doesn't (COMPONENTS-032, COMPONENTS-040, COMPONENTS-043). Where `button` is the
 * one that sends its form, the form's event `submit` comes last, which the screen's handler of the
 * form's sending takes whatever the button says. Fails unless what `sent` reads after each press, and
 * after that event, such as the requests that the stand-in for the shell took, equals `unchanged`.
 */
export async function expectNoPressTaken(
  person: ReturnType<typeof userEvent.setup>,
  button: HTMLElement,
  sent: () => unknown,
  unchanged: unknown,
): Promise<void> {
  await person.click(button);
  expect(sent()).toEqual(unchanged);
  // The page of a test leaves focus on an element that held it as it turned disabled, so the button
  // gives its own up first.
  act(() => {
    button.blur();
    button.focus();
  });
  expect(document.activeElement).toBe(button);
  await person.keyboard('{Enter}');
  expect(sent()).toEqual(unchanged);
  const form = button instanceof HTMLButtonElement ? button.form : null;
  // React Aria gives a button that sends a form the type `button` while it works or waits, so a form
  // that holds one of the type `submit` is sent by another button.
  if (form !== null && form.querySelector('[type="submit"]') === null) {
    fireEvent.submit(form);
    expect(sent()).toEqual(unchanged);
  }
}

/**
 * Fails unless `button`, such as the account menu's `Sign out`, works, where `working`, and works no
 * more otherwise: whether it shows the spinner and says that it takes no press, on an element that
 * isn't disabled (COMPONENTS-032). {@link expectNoPressTaken} tries the press.
 */
export function expectWorking(button: HTMLElement, working: boolean): void {
  expect(within(button).queryByRole('status', { hidden: true }) !== null).toBe(working);
  expect(button.getAttribute('aria-disabled')).toBe(working ? 'true' : null);
  expect(button.hasAttribute('disabled')).toBe(false);
}

/**
 * Fails unless `control`, a button or a link, is disabled, where `disabled`, and isn't otherwise, as
 * its element says it: a button by its attribute `disabled`, and a link, which has none, by saying
 * that it takes no press while Tab doesn't stop at it. Tab stops at a link that waits, which says
 * the same ({@link expectWaiting}).
 */
export function expectDisabled(control: HTMLElement, disabled: boolean): void {
  if (control instanceof HTMLButtonElement) {
    expect(control.hasAttribute('disabled')).toBe(disabled);
    return;
  }
  expect(control.getAttribute('aria-disabled')).toBe(disabled ? 'true' : null);
  expect(control.tabIndex).toBe(disabled ? -1 : 0);
}

/**
 * Fails unless `control`, a button, a field or a link, waits, where `waiting`, and waits no more
 * otherwise: whether it says that it takes no press or no letter, and a field that it is read-only
 * too, on an element that isn't disabled and that Tab gives focus, and with no spinner
 * (COMPONENTS-040, COMPONENTS-042, COMPONENTS-043).
 */
export function expectWaiting(control: HTMLElement, waiting: boolean): void {
  expect(control.getAttribute('aria-disabled')).toBe(waiting ? 'true' : null);
  if (control instanceof HTMLInputElement) {
    expect(control.readOnly).toBe(waiting);
  }
  expect(control.hasAttribute('disabled')).toBe(false);
  expect(control.tabIndex).toBe(0);
  expect(within(control).queryByRole('status', { hidden: true })).toBeNull();
}

/**
 * Puts a dialog over the page, as another part of the window opens one, whose going draws nothing of
 * what the test drew, gives it focus, and gives it, which the test takes away.
 */
export function dialogOver(): HTMLElement {
  const dialog = document.body.appendChild(document.createElement('div'));
  dialog.setAttribute('role', 'dialog');
  dialog.tabIndex = -1;
  act(() => dialog.focus());
  return dialog;
}

/**
 * Gives `control` keyboard focus, as a person who walks the page with Tab does: focuses it, presses
 * Tab and then Shift+Tab, and fails unless `control` then has focus. A popover that closed before
 * gives focus back to its control in a later animation frame ({@link focusComesBackTo}), which the
 * test waits for first: where that frame comes between the two presses, after a Tab that left focus
 * on the page's body, it gives focus to the popover's control, which Shift+Tab then leaves.
 */
export async function focusByKeyboard(control: HTMLElement): Promise<void> {
  control.focus();
  await userEvent.tab();
  await userEvent.tab({ shift: true });
  expect(document.activeElement).toBe(control);
}

/**
 * Waits until focus is on the control that `control` finds, as a popover that the control opened
 * closes, and fails unless no dialog shows then. React Aria's `FocusScope` gives focus back in the
 * next animation frame after the popover leaves the page, and the page's body holds focus until
 * then. `control` is called on each try of the wait, since a control that a role and a name find
 * may be hidden from a screen reader while the popover is open.
 */
export async function focusComesBackTo(control: () => HTMLElement): Promise<void> {
  await waitFor(() => expect(document.activeElement).toBe(control()));
  expect(screen.queryByRole('dialog')).toBeNull();
}

/** Waits until the page has drawn a frame, in which React Aria gives focus back as a dialog goes. */
export async function aFrameDrawn(): Promise<void> {
  await act(() => new Promise<void>((drawn) => requestAnimationFrame(() => drawn())));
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
 * than one does.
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

/**
 * A person at the page whose timers the test moves, as TEST-05 asks where the code counts time: the
 * page's `setTimeout`, `clearTimeout` and `Date` wait until `moveClock` moves them, while the frames
 * of animation come by themselves. React Aria gives focus back in such a frame as a popover, a menu
 * or a dialog closes, so a test waits for that focus, as {@link focusComesBackTo} does, before it
 * moves the clock on. One that moves the clock at once takes {@link personWithClock}'s person: with
 * this one, the timers would run before the frame, and a dialog that a popover closed in takes focus
 * by one of them, half a second after it opened, so that the popover's control gets none.
 * The test gives the real clock back, by `vi.useRealTimers()`, once it has moved the clock, or its
 * end does.
 */
export function personWithTimers(): ReturnType<typeof userEvent.setup> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

/**
 * A person at the page, whose clock the test moves, as TEST-05 asks where the code counts time:
 * the page's timers wait until `moveClock` moves them. A reply that a test gives the stand-in for
 * the shell before the request settles in a turn of the event loop that the person's actions don't
 * run while the clock is moved, so such a test gives the request `waits`, and answers it with
 * `answerWaiting` in an `act` that awaits it. The frames of animation wait for `moveClock` too, and
 * come in their order among the timers. React Aria gives focus back in such a frame as a popover, a
 * menu or a dialog closes: the test moves the clock past it before it reads where focus is, and
 * before it gives the real clock back, after which that focus doesn't come. A test that waits for it
 * while the clock stands still takes {@link personWithTimers}' person.
 */
export function personWithClock(): ReturnType<typeof userEvent.setup> {
  vi.useFakeTimers();
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

/**
 * A person as `personWithClock` gives one, whose pointer has pressed `root` before, as React Aria
 * reads how the person moves.
 */
export async function pointerWithClock(root: Element): Promise<ReturnType<typeof userEvent.setup>> {
  const person = personWithClock();
  await person.click(root);
  return person;
}

/** Moves the page's clock by `milliseconds`. */
export function moveClock(milliseconds: number): void {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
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

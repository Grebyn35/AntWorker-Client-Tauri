// The controls of a window test's page: how a test walks to one by the keyboard and presses it, reads
// that it works, waits or is disabled and that it then takes no press, waits for the focus that
// comes back to one, and holds the fade of the dialog that one closes.

import { fireEvent, screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, vi } from 'vitest';
import { deferred } from './page';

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
 * Has `close` close the dialog, whose fade the page of a window test, which runs no animation, then
 * holds as a webview does: gives what ends the fade, with which the dialog leaves the page. Of a dialog that
 * opens as `close` runs, React Aria asks whether each animation is a transition, by a class that the page lacks.
 */
export async function closedFading(close: () => Promise<unknown>): Promise<() => Promise<void>> {
  globalThis.CSSTransition ??= class {} as never;
  const fade = deferred<void>();
  const animations = vi
    .spyOn(Element.prototype, 'getAnimations')
    .mockReturnValue([{ playState: 'running', finished: fade.promise } as never]);
  await close();
  animations.mockRestore();
  return () => act(async () => fade.resolve());
}

/**
 * Does `does` with no frame drawn that is asked for meanwhile, as where answers come faster than the webview draws,
 * and then draws those. One that was asked for before is drawn when it is due, also during `does`: a test whose
 * arrangement asks for one, as React Aria does where the focus moves in a dialog, waits for it first ({@link aFrameDrawn}).
 */
export async function withNoFrameDrawn(does: () => Promise<unknown>): Promise<void> {
  const asked: FrameRequestCallback[] = [];
  const frames = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((frame) => asked.push(frame));
  await does();
  frames.mockRestore();
  await act(async () => {
    for (const frame of asked) {
      frame(performance.now());
    }
  });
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
 * Puts a dialog over the page, or a confirmation, by its `role`, as another part of the window opens
 * one, whose going draws nothing of what the test drew, gives it focus, and gives it, which the test
 * takes away.
 */
export function dialogOver(role: 'dialog' | 'alertdialog' = 'dialog'): HTMLElement {
  const dialog = document.body.appendChild(document.createElement('div'));
  dialog.setAttribute('role', role);
  dialog.tabIndex = -1;
  act(() => dialog.focus());
  return dialog;
}

/**
 * Presses by the keyboard the `Try again` that shows, waits until another shows in its place, once
 * what it asked for failed again, and fails unless that one has focus.
 */
export async function expectTheNextTryAgainToTakeFocus(): Promise<void> {
  const first = await screen.findByRole('button', { name: 'Try again' });
  await pressByKey(first);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).not.toBe(first));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' }));
}

/** What the line of a wait after a refusal of too many requests says, by which a test finds it among the statuses. */
const SAYS_WHEN = /[Tt]ry again in /;

/** The line that says when the person can try again, which a screen reader hears as a status. Throws where none shows. */
export function waitLine(): HTMLElement {
  return screen.getByText(SAYS_WHEN, { selector: '[role="status"]' });
}

/** Fails where a line says when the person can try again. */
export function expectNoWaitLine(): void {
  expect(screen.queryByText(SAYS_WHEN)).toBeNull();
}

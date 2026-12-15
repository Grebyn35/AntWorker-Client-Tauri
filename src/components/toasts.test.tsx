import { screen, within } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { moveClock, personWithClock } from '../../tests/window/page';
import { Toast, toast } from './index';

/** Whether the test made the page hidden, which `afterEach` undoes. */
let hid = false;

afterEach(() => {
  if (hid) {
    shown(true);
    hid = false;
  }
});

/** Makes the page shown or hidden, as `document.hidden` says, and tells it as the webview does. */
function shown(isShown: boolean): void {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => !isShown });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

/** The title of a toast that leaves by itself, after 4 seconds. */
const DONE = 'Workspace renamed';

/** Draws the region of the toasts, and shows a toast of {@link DONE} that leaves by itself after 4 seconds. */
function shownDone(): void {
  draw(<Toast.Provider />);
  showDone();
}

/** Shows a toast of {@link DONE} that leaves by itself after 4 seconds. */
function showDone(): void {
  act(() => {
    toast.success(DONE, { description: 'Everyone will see the new name.', timeout: 4_000 });
  });
}

/** The toast whose title is `title`. */
function toastOf(title: string): HTMLElement {
  const shownToast = within(screen.getByRole('region')).getByText(title).closest('[data-slot="toast"]');
  if (!(shownToast instanceof HTMLElement)) {
    throw new Error(`no toast holds ${title}`);
  }
  return shownToast;
}

test('components_033_a_toast_that_leaves_by_itself_stays_while_the_pointer_is_in_the_region', async () => {
  const person = personWithClock();
  shownDone();

  await person.hover(toastOf(DONE));
  moveClock(10_000);
  expect(screen.queryByText(DONE)).not.toBeNull();

  await person.unhover(toastOf(DONE));
  moveClock(5_000);
  expect(screen.queryByText(DONE)).toBeNull();
});

test('components_033_a_toast_that_leaves_by_itself_stays_while_focus_is_in_the_region', () => {
  personWithClock();
  shownDone();

  act(() => within(toastOf(DONE)).getByRole('button', { name: 'Close' }).focus());
  moveClock(10_000);
  expect(screen.queryByText(DONE)).not.toBeNull();

  act(() => within(toastOf(DONE)).getByRole('button', { name: 'Close' }).blur());
  moveClock(5_000);
  expect(screen.queryByText(DONE)).toBeNull();
});

test('components_033_a_toast_that_leaves_by_itself_stays_while_the_page_is_hidden', () => {
  personWithClock();
  shownDone();

  hid = true;
  shown(false);
  moveClock(10_000);
  expect(screen.queryByText(DONE)).not.toBeNull();

  shown(true);
  hid = false;
  moveClock(5_000);
  expect(screen.queryByText(DONE)).toBeNull();
});

test('components_033_once_a_press_took_the_last_toast_with_the_pointer_in_the_region_the_next_toast_leaves_by_itself', async () => {
  const person = personWithClock();
  draw(<Toast.Provider />);
  act(() => {
    toast.danger('Couldn’t rename the workspace', { timeout: 0 });
  });

  await person.click(within(screen.getByRole('region')).getByRole('button', { name: 'Close' }));
  moveClock(1_000);
  expect(screen.queryByRole('region')).toBeNull();
  showDone();
  moveClock(5_000);

  expect(screen.queryByText(DONE)).toBeNull();
});

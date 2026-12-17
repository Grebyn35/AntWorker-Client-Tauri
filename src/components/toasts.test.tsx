import { screen, within } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible, moveClock, personWithClock, toastOf } from '../../tests/window/page';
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

/** The titles of three toasts that leave by themselves, after 4 seconds. */
const DONE = 'Workspace renamed';
const ALSO_DONE = 'Member invited';
const LATER = 'File uploaded';

/**
 * Draws the region of the toasts, and shows two toasts that leave by themselves after 4 seconds,
 * of {@link DONE} and of {@link ALSO_DONE}.
 */
function shownDone(): void {
  draw(<Toast.Provider />);
  showDone(DONE);
  showDone(ALSO_DONE);
}

/** Shows a toast of `title` that leaves by itself after 4 seconds. */
function showDone(title = DONE): void {
  act(() => {
    toast.success(title, { description: 'Everyone will see the new name.', timeout: 4_000 });
  });
}

/** Fails unless each of the toasts of {@link DONE}, {@link ALSO_DONE} and {@link LATER} shows, where `shows`, or none does. */
function expectShown(shows: boolean): void {
  for (const title of [DONE, ALSO_DONE, LATER]) {
    expect(screen.queryByText(title) !== null, title).toBe(shows);
  }
}

test('components_033_each_toast_that_leaves_by_itself_stays_while_the_pointer_is_in_the_region_and_so_does_one_that_comes_meanwhile', async () => {
  const person = personWithClock();
  shownDone();

  await person.hover(toastOf(DONE));
  showDone(LATER);
  moveClock(10_000);
  expectShown(true);

  await person.unhover(toastOf(DONE));
  moveClock(5_000);
  expectShown(false);
});

test('components_033_each_toast_that_leaves_by_itself_stays_while_focus_is_in_the_region_and_so_does_one_that_comes_meanwhile', () => {
  personWithClock();
  shownDone();

  act(() => within(toastOf(DONE)).getByRole('button', { name: 'Close' }).focus());
  showDone(LATER);
  moveClock(10_000);
  expectShown(true);

  act(() => within(toastOf(DONE)).getByRole('button', { name: 'Close' }).blur());
  moveClock(5_000);
  expectShown(false);
});

test('components_033_each_toast_that_leaves_by_itself_stays_while_the_page_is_hidden_and_so_does_one_that_comes_meanwhile', () => {
  personWithClock();
  shownDone();

  hid = true;
  shown(false);
  showDone(LATER);
  moveClock(10_000);
  expectShown(true);

  shown(true);
  hid = false;
  moveClock(5_000);
  expectShown(false);
});

test('components_033_the_time_that_a_toast_counted_before_the_pointer_focus_or_the_hidden_page_held_it_is_kept_once_they_leave', async () => {
  const person = personWithClock();
  const close = () => within(toastOf(DONE)).getByRole('button', { name: 'Close' });
  for (const [comes, leaves] of [
    [() => person.hover(toastOf(DONE)), () => person.unhover(toastOf(DONE))],
    [() => act(() => close().focus()), () => act(() => close().blur())],
    [
      () => {
        hid = true;
        shown(false);
      },
      () => {
        shown(true);
        hid = false;
      },
    ],
  ] as const) {
    draw(<Toast.Provider />);
    showDone();
    moveClock(3_000);

    await comes();
    moveClock(10_000);
    await leaves();
    moveClock(999);
    expect(screen.queryByText(DONE)).not.toBeNull();
    moveClock(1);
    moveClock(1_000);

    expect(screen.queryByText(DONE)).toBeNull();
  }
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

/** The title and the line of a toast that stays until it is closed. */
const FAILED = 'Couldn’t rename the workspace';
const FAILED_LINE = 'Nothing was changed. Try again.';

/**
 * Fails unless the toast of `title` shows its words, `title` and `line`, where it is given, in an
 * element whose role is `status`, and holds nothing whose role is `alert`.
 */
function expectWordsAsStatus(title: string, line?: string): void {
  const words = within(toastOf(title)).getByRole('status');
  expect(words.textContent).toBe(`${title}${line ?? ''}`);
  expect(within(toastOf(title)).queryByRole('alert')).toBeNull();
}

test('components_018_a_toast_shows_its_title_and_its_line_where_it_has_one_as_a_status', async () => {
  draw(<Toast.Provider />);
  act(() => {
    toast.danger(FAILED, { description: FAILED_LINE, timeout: 0 });
    toast.success(DONE, { timeout: 0 });
  });

  expectWordsAsStatus(FAILED, FAILED_LINE);
  expectWordsAsStatus(DONE);
  await expectAccessible(screen.getByRole('region'));
});

test('components_018_a_toast_that_a_screen_draws_with_its_content_shows_its_words_as_a_status', async () => {
  draw(
    <Toast.Provider>
      {({ toast: queued }) => (
        <Toast toast={queued}>
          <Toast.Content>
            <Toast.Title>{queued.content.title}</Toast.Title>
            <Toast.Description>{queued.content.description}</Toast.Description>
          </Toast.Content>
        </Toast>
      )}
    </Toast.Provider>,
  );
  act(() => {
    toast.danger(FAILED, { description: FAILED_LINE, timeout: 0 });
  });

  expectWordsAsStatus(FAILED, FAILED_LINE);
  await expectAccessible(screen.getByRole('region'));
});

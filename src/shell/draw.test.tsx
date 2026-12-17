import { screen } from '@testing-library/dom';
import { act } from 'react';
import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { moveClock, personWithClock, toastOf } from '../../tests/window/page';
import { Toast, toast } from '../components';

// The two tests run in their order: the first ends with the pointer in the region of the toasts,
// where it holds the time of each toast, and the second reads that its own toast leaves by itself
// all the same, as what a test drew goes with it (TEST-05).

/** The title of a toast that leaves by itself after 4 seconds. */
const DONE = 'Workspace renamed';

/** Draws the region of the toasts, and shows a toast of {@link DONE}. */
function shownDone(): void {
  draw(<Toast.Provider />);
  act(() => {
    toast.success(DONE, { timeout: 4_000 });
  });
}

test('test_05_a_test_that_ends_with_the_pointer_in_the_region_of_the_toasts_ends_while_it_holds_their_time', async () => {
  const person = personWithClock();
  shownDone();

  await person.hover(toastOf(DONE));
  moveClock(4_000);
  moveClock(1_000);

  expect(toastOf(DONE)).toBeDefined();
});

test('test_05_the_toast_of_the_next_test_leaves_by_itself', () => {
  personWithClock();
  shownDone();

  moveClock(4_000);
  moveClock(1_000);

  expect(screen.queryByText(DONE)).toBeNull();
});

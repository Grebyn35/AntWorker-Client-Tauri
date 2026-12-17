import { screen } from '@testing-library/dom';
import { act } from 'react';
import { expect, test } from 'vitest';
import { draw, endTheTest } from '../../tests/window/draw';
import { moveClock, personWithClock, toastOf } from '../../tests/window/page';
import { Toast, toast } from '../components';

/** The title of a toast that leaves by itself after 4 seconds. */
const DONE = 'Workspace renamed';

/** Draws the region of the toasts, and shows a toast of {@link DONE}. */
function shownDone(): void {
  draw(<Toast.Provider />);
  act(() => {
    toast.success(DONE, { timeout: 4_000 });
  });
}

test('test_05_a_toast_leaves_by_itself_once_the_end_of_a_test_took_away_the_region_of_the_toasts_while_the_pointer_in_it_held_their_time', async () => {
  const person = personWithClock();
  shownDone();
  await person.hover(toastOf(DONE));

  await endTheTest();
  personWithClock();
  shownDone();
  moveClock(4_000);
  moveClock(1_000);

  expect(screen.queryByText(DONE)).toBeNull();
});

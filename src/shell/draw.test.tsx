import { screen } from '@testing-library/dom';
import { act } from 'react';
import { expect, test } from 'vitest';
import { moveClock, personWithClock, pointerWithClock } from '../../tests/window/clock';
import { tabTo } from '../../tests/window/controls';
import { draw, endTheTest } from '../../tests/window/draw';
import { toastOf, tooltip } from '../../tests/window/page';
import { workspaceSidebar } from '../../tests/window/sidebar';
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

test('test_05_a_tooltip_waits_to_show_once_the_end_of_a_test_took_away_the_page_of_one_that_showed', async () => {
  const collapse = () => screen.getByRole('button', { name: 'Collapse sidebar' });
  draw(workspaceSidebar());
  await tabTo(collapse());
  expect(tooltip()).toBe('Collapse sidebar');

  await endTheTest();
  const { root } = draw(workspaceSidebar());
  const person = await pointerWithClock(root);
  await person.hover(collapse());

  expect(tooltip()).toBeNull();
});

test('ui_11_a_test_whose_page_breaks_the_accessibility_check_as_it_ends_fails_also_by_what_stands_outside_what_it_drew', async () => {
  const beside = document.createElement('div');
  for (const outside of [false, true]) {
    draw(outside ? <p>Members</p> : <button type="button" />);
    if (outside) {
      beside.append(document.createElement('button'));
      document.body.append(beside);
    }
    await expect(endTheTest()).rejects.toThrow('button-name');
  }

  // What an open dialog hides is not read.
  beside.setAttribute('aria-hidden', 'true');
  await expect(endTheTest()).resolves.toBeUndefined();
});

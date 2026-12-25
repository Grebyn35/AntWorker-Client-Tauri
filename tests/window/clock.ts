// The clock of a window test's page, which a test moves where the code counts time (TEST-05).

import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { vi } from 'vitest';

/**
 * A person at the page, whose clock the test moves, as TEST-05 asks where the code counts time:
 * the page's timers wait until `moveClock` moves them. A reply that a test gives the stand-in for
 * the shell before the request settles in a turn of the event loop that the person's actions don't
 * run while the clock is moved, so such a test gives the request `waits`, and answers it with
 * `answerWaiting` in an `act` that awaits it. The frames of animation wait for `moveClock` too, and
 * come in their order among the timers. React Aria gives focus back in such a frame as a popover, a
 * menu or a dialog closes: the test moves the clock past it before it reads where focus is, and
 * before it gives the real clock back, after which that focus doesn't come.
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

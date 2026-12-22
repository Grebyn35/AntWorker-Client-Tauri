import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { draw, undraw } from '../../tests/window/draw';
import { pressByKey } from '../../tests/window/page';
import { type WaitedRead, Waits } from './waits';

afterEach(undraw);

/** A read that `Waits` waits for, in `state`, whose `again` is a mock. */
function aRead(state: WaitedRead['state']): WaitedRead {
  return { state, again: vi.fn() };
}

/** What `Waits` draws once each of its reads has ended with what the window's frame shows. */
const WINDOW_FRAME = <p>The window's frame</p>;

test('startup_032_the_spinner_shows_while_a_read_is_under_way_also_where_another_failed', () => {
  for (const reads of [
    [aRead('reading'), aRead('read')],
    [aRead('failed'), aRead('reading')],
  ]) {
    draw(<Waits reads={reads}>{WINDOW_FRAME}</Waits>);

    expect(screen.getByRole('status', { name: 'Starting' })).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText("The window's frame")).toBeNull();
  }
});

test('startup_032_the_panel_shows_once_no_read_is_under_way_and_one_failed', () => {
  draw(<Waits reads={[aRead('read'), aRead('failed')]}>{WINDOW_FRAME}</Waits>);

  expect(screen.getByRole('heading', { name: "Can't reach the server" })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  expect(screen.queryByText("The window's frame")).toBeNull();
});

test('startup_032_try_again_sends_again_each_read_that_failed_and_none_that_ended_with_what_the_window_s_frame_shows', async () => {
  const reads = [aRead('failed'), aRead('read'), aRead('failed')];
  draw(<Waits reads={reads}>{WINDOW_FRAME}</Waits>);

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(reads.map((read) => vi.mocked(read.again).mock.calls.length)).toEqual([1, 0, 1]);
});

test('startup_032_where_the_panel_shows_again_its_try_again_takes_focus', async () => {
  const waits = (...states: WaitedRead['state'][]) => <Waits reads={states.map(aRead)}>{WINDOW_FRAME}</Waits>;
  const { redraw } = draw(waits('read', 'failed'));
  await pressByKey(screen.getByRole('button', { name: 'Try again' }));

  redraw(waits('read', 'reading'));
  redraw(waits('read', 'failed'));

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' }));
});

test('startup_032_what_it_is_given_shows_once_each_read_ended_with_what_the_window_s_frame_shows', () => {
  draw(<Waits reads={[aRead('read'), aRead('read')]}>{WINDOW_FRAME}</Waits>);

  expect(screen.getByText("The window's frame")).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

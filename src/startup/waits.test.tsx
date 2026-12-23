import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { pressByKey } from '../../tests/window/page';
import { shellTakingLines } from '../../tests/window/shell';
import { read, signedIn, startedOn } from '../../tests/window/start';
import { drawInStart } from '../../tests/window/window_frame_reads';
import { type WaitedRead, Waits } from './waits';

afterEach(undrawAndRemoveStandInShell);

/** A read that `Waits` waits for, in `state`, whose `again` is a mock. */
function aRead(state: WaitedRead['state']): WaitedRead {
  return { state, again: vi.fn() };
}

/**
 * Draws `Waits` over `reads`, as the window's composition file draws it in the start, beside a line
 * that shows once the start has read, and waits for that line.
 */
async function waitsDrawn(reads: readonly WaitedRead[]): Promise<void> {
  drawInStart(
    shellTakingLines(),
    <>
      <p>The start has read</p>
      <Waits reads={reads}>{WINDOW_FRAME}</Waits>
    </>,
  );
  await screen.findByText('The start has read');
}

/** What `Waits` draws once each of its reads has ended with what the window's frame shows. */
const WINDOW_FRAME = <button type="button">The window's frame</button>;

test('startup_032_the_spinner_shows_while_a_read_is_under_way_also_where_another_failed', async () => {
  for (const reads of [
    [aRead('reading'), aRead('read')],
    [aRead('failed'), aRead('reading')],
  ]) {
    await waitsDrawn(reads);

    expect(screen.getByRole('status', { name: 'Starting' })).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText("The window's frame")).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('startup_032_the_panel_shows_once_no_read_is_under_way_and_one_failed', async () => {
  await waitsDrawn([aRead('read'), aRead('failed')]);

  expect(screen.getByRole('heading', { name: "Can't reach the server" })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  expect(screen.queryByText("The window's frame")).toBeNull();
});

test('startup_032_try_again_sends_again_each_read_that_failed_and_none_that_ended_with_what_the_window_s_frame_shows', async () => {
  const reads = [aRead('failed'), aRead('read'), aRead('failed')];
  await waitsDrawn(reads);

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(reads.map((read) => vi.mocked(read.again).mock.calls.length)).toEqual([1, 0, 1]);
});

/** Has the reads that {@link Waiting} waits for stand as `states` say, in place of how they stood. */
let stand: (...states: WaitedRead['state'][]) => void;

/**
 * `Waits`, as the window's composition file draws it in the start, over two reads, of which the
 * second stands at first as `second` says, as failed where it says nothing.
 */
function Waiting({ second = 'failed' }: { readonly second?: WaitedRead['state'] }) {
  const [states, setStates] = useState<readonly WaitedRead['state'][]>(['read', second]);
  stand = (...next) => act(() => setStates(next));
  return <Waits reads={states.map(aRead)}>{WINDOW_FRAME}</Waits>;
}

test('startup_032_where_the_panel_shows_again_its_try_again_takes_focus_once', async () => {
  drawInStart(shellTakingLines(), <Waiting />);
  await pressByKey(await screen.findByRole('button', { name: 'Try again' }));

  stand('read', 'reading');
  stand('read', 'failed');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' }));

  // Focus that the button has given up since doesn't come back to the panel after it.
  act(() => screen.getByRole('button', { name: 'Try again' }).blur());
  stand('read', 'reading');
  stand('read', 'failed');
  expect(document.activeElement).toBe(document.body);
});

test('startup_003_where_the_starts_own_panel_was_pressed_the_try_again_of_the_panel_of_a_read_that_failed_takes_focus', async () => {
  const shell = shellTakingLines();
  startedOn(shell, [{ kind: 'no_answer' }, read()], [signedIn], <Waiting />);
  const first = await screen.findByRole('button', { name: 'Try again' });

  await pressByKey(first);

  await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).not.toBe(first));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' }));
});

test('startup_003_where_a_dialog_holds_focus_as_the_panel_shows_again_its_try_again_takes_it_once_the_dialog_has_gone', async () => {
  drawInStart(shellTakingLines(), <Waiting />);
  await pressByKey(await screen.findByRole('button', { name: 'Try again' }));
  stand('read', 'reading');
  const dialog = document.body.appendChild(document.createElement('div'));
  dialog.setAttribute('role', 'dialog');
  dialog.tabIndex = -1;
  act(() => dialog.focus());
  stand('read', 'failed');
  expect(document.activeElement).toBe(dialog);

  dialog.remove();

  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' })));
});

test('startup_003_once_a_control_of_the_window_s_frame_held_focus_the_panel_of_a_later_failure_takes_none', async () => {
  const shell = shellTakingLines();
  startedOn(shell, [{ kind: 'no_answer' }, read()], [signedIn], <Waiting second="read" />);
  await pressByKey(await screen.findByRole('button', { name: 'Try again' }));
  const control = await screen.findByRole('button', { name: "The window's frame" });
  act(() => control.focus());
  act(() => control.blur());

  stand('read', 'failed');

  expect(screen.getByRole('button', { name: 'Try again' })).toBeDefined();
  expect(document.activeElement).toBe(document.body);
});

test('startup_032_what_it_is_given_shows_once_each_read_ended_with_what_the_window_s_frame_shows', async () => {
  await waitsDrawn([aRead('read'), aRead('read')]);

  expect(screen.getByText("The window's frame")).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

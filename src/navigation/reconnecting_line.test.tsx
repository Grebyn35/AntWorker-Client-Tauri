import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { draw, settled, undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import type { StandInShell } from '../../tests/window/shell';

import { startWindowFrameTest, windowFrameOf, windowFrameShell } from '../../tests/window/window_frame';
import { showChosen } from './chosen';

beforeEach(startWindowFrameTest);
afterEach(undrawAndRemoveStandInShell);

/** The window's frame of the workspace Acme and the account of Olivia Owner. */
function windowFrame() {
  return windowFrameOf();
}

/**
 * A stand-in for the shell whose answer to the window's frame's ask of whether the stream reconnects is
 * `reconnecting`, and to the ask for the ready update of the update that the window holds `ready`
 * (`windowFrameShell`).
 */
function shellOfTheWindowFrame(
  reconnecting: boolean,
  ready: { version: string } | null = null,
): StandInShell {
  return windowFrameShell({ reconnecting, ready });
}

/** The status that a screen reader hears of the stream, the sidebar's first, above that of the update. */
function heard(): HTMLElement {
  const [status] = within(screen.getByRole('complementary')).getAllByRole('status');
  if (status === undefined) {
    throw new Error('the sidebar holds no status');
  }
  return status;
}

/**
 * The first element of `selector` in the part of the window's frame whose status {@link heard} gives, which
 * holds the line, or `null` where it holds none.
 */
function ofTheLine(selector: string): Element | null {
  return heard().parentElement?.querySelector(selector) ?? null;
}

/** The words `Reconnecting` that the line shows, once they show. */
function shownWords(): Promise<HTMLElement> {
  return screen.findByText('Reconnecting', { selector: '[aria-hidden="true"]' });
}

test('navigation_015_while_the_stream_doesn_t_reconnect_the_sidebar_shows_no_line', async () => {
  const shell = shellOfTheWindowFrame(false);
  const { root } = draw(windowFrame());

  await shell.sentTimes('reconnecting', 1);
  await settled();

  expect(screen.queryByText('Reconnecting')).toBeNull();
  expect(ofTheLine('.sidebar__line')).toBeNull();
  expect(heard().textContent).toBe('');
  await expectAccessible(root);
});

test('navigation_015_while_the_stream_reconnects_the_line_shows_its_spinner_and_reconnecting_above_the_update_s_line', async () => {
  shellOfTheWindowFrame(true, { version: '1.5.0' });
  const { root } = draw(windowFrame());

  const words = await shownWords();

  const line = words.closest('.sidebar__line') as HTMLElement;
  expect(line.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  expect(within(line).getByRole('status', { hidden: true })).toBe(line.firstElementChild);
  const sidebar = screen.getByRole('complementary', { name: 'Sidebar' });
  const order = [
    within(sidebar).getByRole('navigation', { name: 'Every workspace' }),
    words,
    await screen.findByText('Update ready'),
    within(sidebar).getByRole('button', { name: 'Olivia Owner, account menu' }),
  ];
  for (const [index, element] of order.slice(1).entries()) {
    const before = order[index] as HTMLElement;
    expect(before.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  expect(words.closest('.motion-fade-in')).not.toBeNull();
  await expectAccessible(root);
});

test('navigation_015_a_screen_reader_hears_reconnecting_as_a_status_that_is_in_the_window_s_frame_from_its_drawing', async () => {
  const shell = shellOfTheWindowFrame(false);
  draw(windowFrame());
  await shell.sentTimes('reconnecting', 1);
  const status = heard();
  expect(status.textContent).toBe('');

  await shell.send('reconnecting', true);
  await shownWords();

  expect(heard()).toBe(status);
  expect(status.textContent).toBe('Reconnecting');
  expect(screen.getByText('Reconnecting', { selector: '[aria-hidden="true"]' })).toBeDefined();
});

test('navigation_015_the_line_goes_at_once_once_the_stream_no_longer_reconnects_and_fades_in_again_as_it_does_again', async () => {
  const shell = shellOfTheWindowFrame(true);
  draw(windowFrame());
  const first = (await shownWords()).closest('.motion-fade-in');
  expect(first).not.toBeNull();

  await shell.send('reconnecting', false);
  await settled();

  expect(screen.queryByText('Reconnecting')).toBeNull();
  expect(ofTheLine('.motion-fade-in')).toBeNull();
  expect(heard().textContent).toBe('');
  await shell.send('reconnecting', true);
  const again = (await shownWords()).closest('.motion-fade-in');
  expect(again).not.toBeNull();
  expect(again).not.toBe(first);
});

test('navigation_015_on_the_rail_the_line_is_the_spinner_alone', async () => {
  shellOfTheWindowFrame(true);
  showChosen(window, { theme: 'system', sidebar_folded: true });
  const { root } = draw(windowFrame());

  await waitFor(() => expect(heard().textContent).toBe('Reconnecting'));

  const line = ofTheLine('.sidebar__line') as HTMLElement;
  expect(line.children).toHaveLength(1);
  expect(within(line).getByRole('status', { hidden: true })).toBe(line.firstElementChild);
  expect(line.textContent).toBe('');
  await expectAccessible(root);
});

test('navigation_015_the_line_fades_in_once_and_not_again_as_the_sidebar_folds_or_shows_account', async () => {
  shellOfTheWindowFrame(true);
  draw(windowFrame());
  const fading = (await shownWords()).closest('.motion-fade-in');
  expect(fading).not.toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  await waitFor(() =>
    expect(screen.queryByText('Reconnecting', { selector: '[aria-hidden="true"]' })).toBeNull(),
  );
  expect(ofTheLine('.motion-fade-in')).toBe(fading);
  await userEvent.click(screen.getByRole('button', { name: 'Olivia Owner, account menu' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Account' }));
  await screen.findByRole('complementary', { name: 'Account sidebar' });

  expect((await shownWords()).closest('.motion-fade-in')).toBe(fading);
});

test('navigation_015_the_account_sidebar_shows_the_line_above_the_update_s_line', async () => {
  shellOfTheWindowFrame(true, { version: '1.5.0' });
  draw(windowFrame());
  await shownWords();

  await userEvent.click(screen.getByRole('button', { name: 'Olivia Owner, account menu' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Account' }));

  const sidebar = await screen.findByRole('complementary', { name: 'Account sidebar' });
  const account = within(sidebar).getByRole('navigation', { name: 'Account' });
  const words = within(sidebar).getByText('Reconnecting', { selector: '[aria-hidden="true"]' });
  const update = within(sidebar).getByText('Update ready');
  expect(account.compareDocumentPosition(words) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(words.compareDocumentPosition(update) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(heard().textContent).toBe('Reconnecting');
});

test('navigation_016_the_window_s_frame_asks_once_it_listens_for_the_message', async () => {
  const shell = shellOfTheWindowFrame(true);
  shell.holdListens();
  draw(windowFrame());
  await settled();

  expect(shell.inputsOf('reconnecting')).toHaveLength(0);
  shell.releaseListens();

  await shell.sentTimes('reconnecting', 1);
  expect(await shownWords()).toBeDefined();
});

test('navigation_016_what_the_last_message_says_while_the_ask_is_under_way_stays_whatever_the_ask_answers', async () => {
  for (const said of [true, false]) {
    const shell = shellOfTheWindowFrame(false);
    let answer = (_reconnecting: boolean): void => undefined;
    shell.answer('reconnecting', () => new Promise((given) => (answer = given)));
    draw(windowFrame());
    await shell.sentTimes('reconnecting', 1);

    await shell.send('reconnecting', !said);
    await settled();
    await shell.send('reconnecting', said);
    await settled();
    act(() => answer(!said));
    await settled();

    expect(heard().textContent).toBe(said ? 'Reconnecting' : '');
    undrawAndRemoveStandInShell();
  }
});

test('navigation_016_where_the_window_s_frame_can_t_listen_for_the_message_the_log_says_so_and_it_asks_all_the_same', async () => {
  const shell = shellOfTheWindowFrame(true);
  shell.refuse('plugin:event|listen');
  draw(windowFrame());

  expect(await shownWords()).toBeDefined();
  expect(shell.inputsOf('log')).toContainEqual({
    line: { level: 'error', event: 'message.unheard', values: { message: 'reconnecting' } },
  });
});

test('navigation_016_where_the_ask_fails_the_log_says_so', async () => {
  const shell = shellOfTheWindowFrame(true);
  shell.refuse('plugin:startup|reconnecting');
  draw(windowFrame());

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'reconnecting.unanswered', values: {} },
    }),
  );
  expect(screen.queryByText('Reconnecting')).toBeNull();
});

test('navigation_016_once_the_window_s_frame_is_undrawn_it_stops_listening_for_the_message', async () => {
  const shell = shellOfTheWindowFrame(false);
  draw(windowFrame());
  await shell.sentTimes('reconnecting', 1);

  undraw();

  await waitFor(() => expect(shell.stopped).toContain('reconnecting'));
  expect(shell.inputsOf('log').filter((input) => JSON.stringify(input).includes('reconnecting'))).toEqual([]);
});

test('navigation_016_a_window_s_frame_undrawn_before_it_listens_stops_listening_once_it_does', async () => {
  const shell = shellOfTheWindowFrame(false);
  shell.holdListens();
  draw(windowFrame());
  undraw();

  shell.releaseListens();

  await waitFor(() => expect(shell.stopped).toContain('reconnecting'));
  expect(shell.inputsOf('log').filter((input) => JSON.stringify(input).includes('reconnecting'))).toEqual([]);
});

test('navigation_016_where_the_stop_fails_the_log_says_so', async () => {
  const shell = shellOfTheWindowFrame(false);
  draw(windowFrame());
  await shell.sentTimes('reconnecting', 1);
  shell.refuse('plugin:event|unlisten');

  undraw();

  await waitFor(() =>
    expect(shell.inputsOf('log')).toContainEqual({
      line: { level: 'error', event: 'message.unstopped', values: { message: 'reconnecting' } },
    }),
  );
});

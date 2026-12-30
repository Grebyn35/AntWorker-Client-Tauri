import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { moveClock } from '../../tests/window/clock';
import {
  button,
  devicesNow,
  devicesShown,
  field,
  IMAC,
  offersOthers,
  PHONE,
  rowOf,
  SESSIONS,
  searchFor,
  sessionFrame,
  sessionsAsked,
  sessionsPage,
  sessionsRead,
  THIS,
  UNNAMED,
} from '../../tests/window/devices';
import { settled } from '../../tests/window/draw';
import { SECOND } from '../../tests/window/list';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { rowsIn, sends } from '../../tests/window/table';

/** The name of the row of {@link THIS}, with what stands beside it. */
const THIS_ONE = "Olivia's MacBook ProThis device";

/** `session` with the letters of its ID in capitals. */
const inCapitals = (session: typeof IMAC) => ({ ...session, id: session.id.toUpperCase() });

test('security_039_a_session_that_began_has_the_first_page_read_again_and_its_row_comes', async () => {
  const shell = await devicesShown(sessionsRead(THIS), sessionsRead(PHONE, THIS));
  vi.useFakeTimers();

  await sends(shell, sessionFrame('session.created', inCapitals(PHONE)));

  expect(devicesNow()).toEqual(['Phone', THIS_ONE]);
  expect(shell.requestsOf(SESSIONS)).toEqual([sessionsAsked(), sessionsAsked()]);
  expect(rowOf(THIS)?.className).not.toMatch(/motion-row/);
  moveClock(399);
  expect(rowOf(PHONE)?.classList.contains('motion-row-in')).toBe(true);
  moveClock(1);
  expect(rowOf(PHONE)?.className).not.toMatch(/motion-row/);
  expect(offersOthers()).toBe(true);
});

test('security_039_a_frame_of_a_session_that_a_row_shows_and_a_replay_that_is_whole_have_nothing_read', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC));

  await sends(shell, sessionFrame('session.created', inCapitals(IMAC)), opened(false));

  await settled();
  expect(shell.requestsOf(SESSIONS)).toHaveLength(1);
});

test('security_039_where_the_replay_was_cut_short_the_first_page_is_read_again', async () => {
  const shell = await devicesShown(sessionsRead(THIS), sessionsRead(THIS, IMAC));

  await sends(shell, opened(true));

  await waitFor(() => expect(devicesNow()).toEqual([THIS_ONE, 'Office iMac']));
  expect(shell.requestsOf(SESSIONS)).toHaveLength(2);
  expect(rowOf(IMAC)?.className).not.toMatch(/motion-row/);
});

test('security_039_during_a_search_the_page_is_read_with_it_and_a_session_that_it_leaves_out_comes_later_as_any_row', async () => {
  const shell = await devicesShown(
    sessionsRead(THIS, IMAC),
    sessionsRead(IMAC),
    sessionsRead(IMAC),
    sessionsRead(PHONE, THIS, IMAC),
  );
  await searchFor('imac');
  await waitFor(() => expect(devicesNow()).toEqual(['Office iMac']));

  await sends(shell, sessionFrame('session.created', PHONE));

  await waitFor(() => expect(shell.requestsOf(SESSIONS)[2]).toEqual(sessionsAsked({ search: 'imac' })));
  expect(devicesNow()).toEqual(['Office iMac']);
  await userEvent.clear(field());
  await waitFor(() => expect(devicesNow()).toHaveLength(3));
  expect(rowOf(PHONE)?.className).not.toMatch(/motion-row/);
});

test('security_040_the_row_of_a_session_that_ended_fades_and_goes_with_no_request', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC, UNNAMED));
  vi.useFakeTimers();

  await sends(shell, sessionFrame('session.ended', inCapitals(IMAC)));

  moveClock(399);
  expect(rowOf(IMAC)?.classList.contains('motion-row-out')).toBe(true);
  expect(rowOf(UNNAMED)?.className).not.toMatch(/motion-row/);
  moveClock(1);
  expect(devicesNow()).toEqual([THIS_ONE, 'Unnamed device']);
  expect(shell.requestsOf(SESSIONS)).toHaveLength(1);
});

test('security_040_no_page_that_was_asked_for_before_brings_a_session_back_that_ended', async () => {
  const shell = await devicesShown(sessionsPage(SECOND, THIS), { kind: 'waits' });
  reduceMotion();
  await userEvent.click(button('Load more'));

  await sends(shell, sessionFrame('session.ended', inCapitals(IMAC)));
  await act(async () => shell.answerWaiting(SESSIONS, sessionsRead(IMAC, UNNAMED)));

  await waitFor(() => expect(devicesNow()).toEqual([THIS_ONE, 'Unnamed device']));
});

test('security_040_a_session_that_ended_before_its_beginning_was_read_has_nothing_read', async () => {
  const shell = await devicesShown(sessionsRead(THIS));

  await sends(shell, sessionFrame('session.ended', PHONE), sessionFrame('session.created', PHONE));

  await settled();
  expect(shell.requestsOf(SESSIONS)).toHaveLength(1);
  expect(offersOthers()).toBe(false);
});

test('security_040_the_focus_of_the_rows_button_stays_in_the_table_or_goes_to_the_search_field', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC, UNNAMED), sessionsRead(IMAC));
  reduceMotion();
  button('Sign out Unnamed device').focus();

  await sends(shell, sessionFrame('session.ended', UNNAMED));

  await waitFor(() =>
    expect(rowsIn('Devices').some((row) => row.contains(document.activeElement))).toBe(true),
  );
  await searchFor('imac');
  await waitFor(() => expect(devicesNow()).toEqual(['Office iMac']));
  // The table gives a row of the new page the focus that a row of the old one held, once it has drawn it.
  await settled();
  button('Sign out Office iMac').focus();
  await sends(shell, sessionFrame('session.ended', IMAC));
  await screen.findByText('No devices match “imac”');
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('security_043_sign_out_everywhere_else_follows_the_sessions_that_begin_and_end_also_during_a_search', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC), sessionsRead(), sessionsRead());
  reduceMotion();
  await searchFor('phone');
  await screen.findByText('No devices match “phone”');

  await sends(shell, sessionFrame('session.ended', IMAC));
  expect(offersOthers()).toBe(false);
  await sends(shell, sessionFrame('session.created', PHONE));

  await waitFor(() => expect(offersOthers()).toBe(true));
});

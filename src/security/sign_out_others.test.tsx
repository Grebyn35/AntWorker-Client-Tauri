import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { focusComesBackTo } from '../../tests/window/controls';
import {
  asksToSignOut,
  button,
  devicesNow,
  devicesShown,
  expectTheRowsToStay,
  field,
  IMAC,
  inCapitals,
  OF_OTHERS,
  offersOthers,
  PHONE,
  SESSIONS,
  SIGN_OUT_OTHERS,
  searchFor,
  sessionFrame,
  sessionsPage,
  sessionsRead,
  THIS,
  THIS_ONE,
  UNNAMED,
} from '../../tests/window/devices';
import { undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { SECOND } from '../../tests/window/list';
import { expectInOrder, toastOf } from '../../tests/window/page';
import { PROOF, PROVE, PROVED } from '../../tests/window/proof';
import { NOTHING } from '../../tests/window/security';
import { reduceMotion } from '../../tests/window/system';
import { sends } from '../../tests/window/table';

test('security_044_sign_out_everywhere_else_shows_only_while_another_session_is_known', async () => {
  for (const [page, offers] of [
    [sessionsRead(THIS), false],
    [sessionsRead(THIS, IMAC), true],
    [sessionsPage(SECOND, THIS), true],
  ] as const) {
    await devicesShown(page);

    expect(offersOthers()).toBe(offers);
    if (offers) {
      expectInOrder(screen.getByRole('heading', { level: 1 }), button('Sign out everywhere else'), field());
    }
    undrawAndRemoveStandInShell();
  }
});

test('security_044_a_session_that_the_next_page_brings_is_one_that_the_page_knows_of', async () => {
  const shell = await devicesShown(sessionsPage(SECOND, THIS), sessionsRead(IMAC));

  await userEvent.click(button('Load more'));

  await waitFor(() => expect(devicesNow()).toEqual([THIS_ONE, 'Office iMac']));
  expect(shell.requestsOf(SESSIONS)).toHaveLength(2);
  expect(offersOthers()).toBe(true);
});

test('security_044_the_next_page_of_a_search_says_nothing_of_the_next_page_without_one', async () => {
  for (const [first, searched, offers] of [
    [sessionsPage(SECOND, THIS), sessionsRead(), true],
    [sessionsRead(THIS), sessionsPage(SECOND), false],
  ] as const) {
    const shell = await devicesShown(first, searched);

    await searchFor('phone');

    await waitFor(() => expect(shell.requestsOf(SESSIONS)).toHaveLength(2));
    await waitFor(() => expect(screen.queryByText('Searching')).toBeNull());
    expect(offersOthers()).toBe(offers);
    undrawAndRemoveStandInShell();
  }
});

test('security_044_a_session_that_a_search_brings_is_one_that_the_page_knows_of', async () => {
  await devicesShown(sessionsRead(THIS), sessionsRead(PHONE));
  expect(offersOthers()).toBe(false);

  await searchFor('phone');

  await waitFor(() => expect(devicesNow()).toEqual(['Phone']));
  expect(offersOthers()).toBe(true);
});

test('security_043_a_session_that_began_while_the_others_were_signed_out_stays_with_the_button', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC), sessionsRead(PHONE, THIS, IMAC));
  reduceMotion();
  shell.replies(SIGN_OUT_OTHERS, { kind: 'waits' });
  const asked = await asksToSignOut('Sign out everywhere else', OF_OTHERS);
  await userEvent.click(within(asked).getByRole('button', { name: 'Sign out everywhere else' }));
  await sends(shell, sessionFrame('session.created', PHONE));
  await waitFor(() => expect(shell.requestsOf(SESSIONS)).toHaveLength(2));
  shell.replies(SESSIONS, sessionsRead(PHONE, THIS));

  await act(async () => shell.answerWaiting(SIGN_OUT_OTHERS, NOTHING));

  await waitFor(() => expect(shell.requestsOf(SESSIONS)).toHaveLength(3));
  await waitFor(() => expect(devicesNow()).toEqual(['Phone', THIS_ONE]));
  expect(offersOthers()).toBe(true);
  await focusComesBackTo(() => button('Sign out everywhere else'));
});

test('security_044_a_last_page_that_holds_no_other_session_takes_the_button_away', async () => {
  const shell = await devicesShown(sessionsPage(SECOND, THIS), sessionsRead());
  expect(offersOthers()).toBe(true);

  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));

  await waitFor(() => expect(shell.requestsOf(SESSIONS)).toHaveLength(2));
  await waitFor(() => expect(offersOthers()).toBe(false));
});

test('security_044_the_button_that_goes_with_the_last_other_session_gives_its_focus_to_the_search_field', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC));
  button('Sign out everywhere else').focus();

  await sends(shell, sessionFrame('session.ended', IMAC));

  await waitFor(() => expect(offersOthers()).toBe(false));
  await focusComesBackTo(field);
});

test('security_044_the_button_fades_in_with_the_page_alone_and_shows_at_once_where_a_device_signs_in_later', async () => {
  const shell = await devicesShown(sessionsRead(THIS), sessionsRead(PHONE, THIS));
  const fading = screen.getByRole('heading', { level: 1 }).nextElementSibling;
  expect(fading?.classList.contains('motion-fade-in')).toBe(true);

  await sends(shell, sessionFrame('session.created', PHONE));

  await waitFor(() => expect(offersOthers()).toBe(true));
  expect(button('Sign out everywhere else').closest('.motion-fade-in')).toBe(fading);
});

test('security_044_a_next_page_leaves_the_sessions_of_the_first', async () => {
  const shell = await devicesShown(sessionsPage(SECOND, PHONE), sessionsRead(THIS));

  await userEvent.click(button('Load more'));

  await waitFor(() => expect(devicesNow()).toEqual(['Phone', THIS_ONE]));
  expect(shell.requestsOf(SESSIONS)).toHaveLength(2);
  expect(offersOthers()).toBe(true);
});

test('security_043_the_button_goes_at_once_also_where_a_search_or_a_next_page_leaves_sessions_out', async () => {
  for (const [first, searched] of [
    [sessionsRead(THIS, IMAC, UNNAMED), sessionsRead(IMAC)],
    [sessionsPage(SECOND, THIS, IMAC), null],
  ] as const) {
    const waits = { kind: 'waits' } as const;
    const shell = await devicesShown(first, ...(searched === null ? [waits] : [searched, waits]));
    reduceMotion();
    if (searched !== null) {
      await searchFor('imac');
      await waitFor(() => expect(devicesNow()).toEqual(['Office iMac']));
    }
    shell.replies(SIGN_OUT_OTHERS, NOTHING);
    const asked = await asksToSignOut('Sign out everywhere else', OF_OTHERS);

    await userEvent.click(within(asked).getByRole('button', { name: 'Sign out everywhere else' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog', { name: OF_OTHERS })).toBeNull());
    await waitFor(() => expect(shell.requestsOf(SESSIONS)).toHaveLength(searched === null ? 2 : 3));
    expect(offersOthers()).toBe(false);
    await userEvent.click(
      within(toastOf('Signed out everywhere else')).getByRole('button', { name: 'Close' }),
    );
    undrawAndRemoveStandInShell();
  }
});

test('security_044_a_search_that_finds_no_session_changes_nothing_of_it', async () => {
  const shell = await devicesShown(
    sessionsRead(THIS, IMAC),
    sessionsRead(),
    sessionsRead(THIS),
    sessionsRead(),
  );
  await searchFor('phone');
  await screen.findByText('No devices match “phone”');
  expect(offersOthers()).toBe(true);
  await userEvent.click(screen.getByText('Clear search'));
  await waitFor(() => expect(offersOthers()).toBe(false));

  await searchFor('zoe');

  await screen.findByText('No devices match “zoe”');
  expect(offersOthers()).toBe(false);
  expect(shell.requestsOf(SESSIONS)).toHaveLength(4);
});

test('security_043_it_asks_first_and_then_every_other_row_goes_and_so_does_the_button', async () => {
  const shell = await devicesShown(sessionsRead(THIS, inCapitals(IMAC), UNNAMED), { kind: 'waits' });
  reduceMotion();
  shell.replies(SIGN_OUT_OTHERS, PROOF, NOTHING);
  shell.replies(PROVE, PROVED);
  shell.replies('GET /v1/users/me/identities', { kind: 'no_answer' });
  shell.replies('GET /v1/users/me/second-factors', { kind: 'no_answer' });
  const asked = await asksToSignOut('Sign out everywhere else', OF_OTHERS);
  expect(within(asked).getByText('Every device but this one will have to sign in again.')).toBeDefined();

  await userEvent.click(within(asked).getByRole('button', { name: 'Sign out everywhere else' }));
  const proof = await screen.findByRole('dialog', { name: "Confirm it's you" });
  await userEvent.type(await within(proof).findByLabelText('Password'), 'a password{Enter}');

  await waitFor(() => expect(devicesNow()).toEqual([THIS_ONE]));
  expect(shell.requestsOf(SIGN_OUT_OTHERS)).toHaveLength(2);
  expect(toastOf('Signed out everywhere else')).toBeDefined();
  await waitFor(() => expect(offersOthers()).toBe(false));
  await focusComesBackTo(field);
  expect(shell.requestsOf(SESSIONS)).toHaveLength(2);
});

test('security_043_a_failure_is_said_in_the_confirmation', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC));
  shell.replies(SIGN_OUT_OTHERS, INTERNAL_ERROR);
  const asked = await asksToSignOut('Sign out everywhere else', OF_OTHERS);

  await userEvent.click(within(asked).getByRole('button', { name: 'Sign out everywhere else' }));

  const line = await within(asked).findByRole('alert');
  expect(line.textContent).toMatch(/^Couldn't sign out everywhere else\. Try again/);
  await expectTheRowsToStay();
  expect(offersOthers()).toBe(true);
});

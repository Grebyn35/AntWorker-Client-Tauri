import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { failuresOfEachKind, INTERNAL_ERROR } from '../../tests/window/answers';
import { focusComesBackTo } from '../../tests/window/controls';
import {
  asksToSignOut,
  button,
  devicesDrawn,
  devicesNow,
  devicesShown,
  field,
  IMAC,
  inCapitals,
  offersOthers,
  PHONE,
  rowOf,
  SESSIONS,
  SIGN_OUT_ONE,
  SIGN_OUT_OTHERS,
  searchFor,
  sessionFrame,
  sessionsAsked,
  sessionsPage,
  sessionsRead,
  THIS,
  UNNAMED,
} from '../../tests/window/devices';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { SECOND } from '../../tests/window/list';
import { expectInOrder, expectStillBars, toastOf } from '../../tests/window/page';
import { expectToastOf } from '../../tests/window/profile';
import { PROOF, PROVE, PROVED } from '../../tests/window/proof';
import { leaves, NOTHING } from '../../tests/window/security';
import { TRACE_ID } from '../../tests/window/shell';
import { refusal } from '../../tests/window/sign_in';
import { reduceMotion } from '../../tests/window/system';
import { columnsOf, sends, wordsShownIn } from '../../tests/window/table';

/** The name of the row of {@link THIS}, with what stands beside it. */
const THIS_ONE = "Olivia's MacBook ProThis device";

const OF_IMAC = 'Sign out Office iMac?';
const OF_OTHERS = 'Sign out everywhere else?';

/** Closes the confirmation, and fails unless the rows of {@link THIS} and {@link IMAC} show then. */
async function expectTheRowsToStay(): Promise<void> {
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(devicesNow()).toEqual([THIS_ONE, 'Office iMac']));
}

test('security_036_the_page_lists_the_accounts_sessions_with_what_each_began_with_and_when', async () => {
  const shell = await devicesShown(sessionsRead(PHONE, THIS, IMAC, UNNAMED));

  expect(await wordsShownIn('Devices', 4)).toEqual([
    ['Phone', 'gitlab', 'Dec 20, 2026', 'Sign out'],
    [THIS_ONE, 'Password', 'Dec 3, 2026', ''],
    ['Office iMac', 'GitHub', 'Nov 28, 2026', 'Sign out'],
    ['Unnamed device', 'Password', 'Nov 14, 2026', 'Sign out'],
  ]);
  const table = screen.getByRole('grid', { name: 'Devices' });
  expect(columnsOf(table)).toEqual(['Device', 'Signed in with', 'Signed in', 'Actions']);
  const hidden = [...table.querySelectorAll('[role="columnheader"] .sr-only')];
  expect(hidden.map((words) => words.textContent)).toEqual(['Actions']);
  expectInOrder(screen.getByRole('heading', { level: 1, name: 'Devices' }), field(), table);
  expect(shell.requestsOf(SESSIONS)).toEqual([sessionsAsked()]);
});

test('security_037_while_the_list_is_read_its_place_shows_bars_and_nothing_can_be_pressed', async () => {
  const shell = devicesDrawn([{ kind: 'waits' }]);

  const loading = await screen.findByRole('grid', { name: 'Devices, loading' });

  expect(columnsOf(loading)).toEqual(['Device', 'Signed in with', 'Signed in', 'Actions']);
  expect(
    within(loading)
      .getAllByRole('rowheader')
      .map(({ textContent }) => textContent),
  ).toEqual(['Loading', 'Loading', 'Loading']);
  expectStillBars(loading);
  // The bar that stands where the search field will.
  const [bar, ...more] = [...document.querySelectorAll('.skeleton')].filter(
    (each) => !loading.contains(each),
  );
  expect(more).toEqual([]);
  expectInOrder(screen.getByRole('heading', { level: 1, name: 'Devices' }), bar as Element, loading);
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(offersOthers()).toBe(false);
  expect(screen.getByRole('heading', { level: 1, name: 'Devices' })).toBeDefined();
  await act(async () => shell.answerWaiting(SESSIONS, sessionsRead(THIS)));
  expect(screen.queryByRole('grid', { name: 'Devices, loading' })).toBeNull();
  expect(field()).toBeDefined();
});

test('security_037_a_failure_shows_a_note_under_the_search_field_whose_try_again_reads_the_list_again', async () => {
  const shell = await devicesShown(INTERNAL_ERROR, sessionsRead(THIS, IMAC));
  const note = screen.getByRole('alert');
  expect(note.textContent).toBe(
    `Couldn't load your devicesTry again. If it keeps failing, quote reference ${TRACE_ID.slice(0, 6)}.`,
  );
  expectInOrder(field(), note);
  expect(field().placeholder).toBe('Search devices');
  await sends(shell, sessionFrame('session.ended', PHONE));
  expect(offersOthers()).toBe(false);

  await userEvent.click(button('Try again'));

  await waitFor(() => expect(devicesNow()).toEqual([THIS_ONE, 'Office iMac']));
  expect(shell.requestsOf(SESSIONS)).toHaveLength(2);
  await focusComesBackTo(field);
});

test('security_037_a_failure_that_comes_again_gives_its_try_again_the_focus', async () => {
  const shell = await devicesShown(INTERNAL_ERROR, INTERNAL_ERROR);

  await userEvent.click(button('Try again'));

  await waitFor(() => expect(shell.requestsOf(SESSIONS)).toHaveLength(2));
  await focusComesBackTo(() => button('Try again'));
});

test('security_037_load_more_reads_the_next_page_and_gives_its_first_row_the_focus', async () => {
  const shell = await devicesShown(sessionsPage(SECOND, THIS), sessionsRead(IMAC, UNNAMED));
  expectInOrder(screen.getByRole('grid', { name: 'Devices' }), button('Load more'));

  await userEvent.click(button('Load more'));

  await waitFor(() => expect(devicesNow()).toEqual([THIS_ONE, 'Office iMac', 'Unnamed device']));
  expect(shell.requestsOf(SESSIONS)[1]).toEqual(sessionsAsked({ cursor: SECOND }));
  expect(document.querySelector('.table__footer')).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(rowOf(IMAC)));
});

test('security_037_the_search_field_searches_the_list_and_says_so_beside_it', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC), { kind: 'waits' });

  await searchFor('imac');

  expect(shell.requestsOf(SESSIONS)[1]).toEqual(sessionsAsked({ search: 'imac' }));
  const searching = screen.getByText('Searching');
  expect(searching.closest('[role=status]')).not.toBeNull();
  expectInOrder(field(), searching, screen.getByRole('grid', { name: 'Devices' }));
  await act(async () => shell.answerWaiting(SESSIONS, sessionsRead(IMAC)));
  await waitFor(() => expect(devicesNow()).toEqual(['Office iMac']));
});

test('security_038_a_search_that_finds_nothing_says_what_was_searched_for_and_clears_it', async () => {
  const shell = await devicesShown(sessionsRead(THIS), sessionsRead(), sessionsRead(THIS));

  await searchFor('phone');

  const title = await screen.findByText('No devices match “phone”');
  expect(title.closest('[role=status]')?.textContent).toContain('Check the spelling, or clear the search.');
  expect(screen.queryByRole('grid')).toBeNull();
  await userEvent.click(screen.getByText('Clear search'));
  await focusComesBackTo(field);
  expect(field().value).toBe('');
  await waitFor(() => expect(devicesNow()).toEqual([THIS_ONE]));
  expect(shell.requestsOf(SESSIONS)[2]).toEqual(sessionsAsked());
});

test('security_037_clear_search_that_goes_as_a_device_that_matches_signs_in_gives_the_field_its_focus', async () => {
  const shell = await devicesShown(sessionsRead(THIS), sessionsRead(), sessionsRead(PHONE));
  await searchFor('phone');
  const clear = await screen.findByText('Clear search');
  act(() => clear.closest('button')?.focus());

  await sends(shell, sessionFrame('session.created', PHONE));

  await waitFor(() => expect(devicesNow()).toEqual(['Phone']));
  expect(document.activeElement).toBe(field());
});

test('security_038_a_search_with_a_next_page_and_a_list_with_no_search_never_say_that_nothing_matches', async () => {
  await devicesShown(sessionsRead(THIS), sessionsPage(SECOND));
  await searchFor('phone');
  await waitFor(() => expect(button('Load more')).toBeDefined());
  expect(screen.queryByText(/No devices match/)).toBeNull();
  undrawAndRemoveStandInShell();

  await devicesShown(sessionsRead());

  expect(screen.getByRole('grid', { name: 'Devices' })).toBeDefined();
  expect(screen.queryByText(/No devices match/)).toBeNull();
});

test('security_041_the_focus_is_on_the_search_field_while_the_row_still_fades', async () => {
  // The row goes whatever the case of its ID.
  const shell = await devicesShown(sessionsRead(THIS, inCapitals(IMAC), UNNAMED));
  shell.replies(SIGN_OUT_ONE, NOTHING);
  const asked = await asksToSignOut('Sign out Office iMac', OF_IMAC);

  await userEvent.click(within(asked).getByRole('button', { name: 'Sign out' }));

  await focusComesBackTo(field);
  await waitFor(() => expect(devicesNow()).toEqual([THIS_ONE, 'Unnamed device']));
  expect(document.activeElement).toBe(field());
});

test('security_041_sign_out_asks_first_and_then_the_row_goes_with_a_toast_and_the_focus_on_the_search_field', async () => {
  for (const [session, reply, title, done] of [
    [IMAC, NOTHING, OF_IMAC, 'Office iMac signed out'],
    [UNNAMED, NOTHING, 'Sign out Unnamed device?', 'Unnamed device signed out'],
    [IMAC, refusal(404, 'auth.session_not_found'), OF_IMAC, 'Office iMac signed out'],
  ] as const) {
    const shell = await devicesShown(sessionsRead(THIS, IMAC, UNNAMED));
    reduceMotion();
    shell.replies(SIGN_OUT_ONE, reply);
    const name = session.device_name ?? 'Unnamed device';

    const asked = await asksToSignOut(`Sign out ${name}`, title);

    expect(within(asked).getByText('That device will have to sign in again.')).toBeDefined();
    expect(shell.requestsOf(SIGN_OUT_ONE)).toEqual([]);
    await userEvent.click(within(asked).getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog', { name: title })).toBeNull());
    expect(shell.requestsOf(SIGN_OUT_ONE)).toEqual([
      { operation: SIGN_OUT_ONE, path: { session_id: session.id } },
    ]);
    expect(devicesNow()).toEqual([THIS_ONE, 'Office iMac', 'Unnamed device'].filter((each) => each !== name));
    expect(shell.requestsOf(SESSIONS)).toHaveLength(1);
    await focusComesBackTo(field);
    await userEvent.click(within(toastOf(done)).getByRole('button', { name: 'Close' }));
    undrawAndRemoveStandInShell();
  }
});

test('security_041_the_sign_out_that_is_given_up_leaves_the_row_with_the_focus_on_its_button', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC));
  await asksToSignOut('Sign out Office iMac', OF_IMAC);

  await userEvent.click(button('Cancel'));

  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  await focusComesBackTo(() => button('Sign out Office iMac'));
  expect(shell.requestsOf(SIGN_OUT_ONE)).toEqual([]);
});

test('security_041_the_toast_of_a_device_goes_with_the_persons_own_session', async () => {
  const shell = await devicesShown(sessionsRead(THIS, IMAC));
  reduceMotion();
  shell.replies(SIGN_OUT_ONE, NOTHING);
  const asked = await asksToSignOut('Sign out Office iMac', OF_IMAC);
  await userEvent.click(within(asked).getByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(toastOf('Office iMac signed out')).toBeDefined());

  await act(() => shell.send('session_ended', null));

  // Long before it would leave by itself.
  await settled();
  expect(screen.queryByText('Office iMac signed out')).toBeNull();
});

test('security_042_another_failure_is_said_in_the_confirmation_or_by_a_toast_that_names_no_device', async () => {
  for (const failure of failuresOfEachKind('request.reauthentication_required')) {
    const shell = await devicesShown(sessionsRead(THIS, IMAC));
    // With less motion, a toast goes once it is closed.
    reduceMotion();
    shell.replies(SIGN_OUT_ONE, failure, { kind: 'waits' });
    const asked = await asksToSignOut('Sign out Office iMac', OF_IMAC);

    await userEvent.click(within(asked).getByRole('button', { name: 'Sign out' }));

    if (failure.kind === 'refusal' || failure.kind === 'undocumented') {
      const line = await within(asked).findByRole('alert');
      expect(line.textContent).toMatch(/^Couldn't sign out Office iMac\. Try again/);
    } else {
      // The confirmation has the role of a toast, so what each says is read by its title.
      await settled();
      expect(within(asked).queryByRole('alert')).toBeNull();
      expect(screen.queryAllByText('No connection')).toHaveLength(failure.kind === 'no_answer' ? 1 : 0);
      if (failure.kind === 'no_answer') {
        await userEvent.click(within(toastOf('No connection')).getByRole('button', { name: 'Close' }));
      }
    }
    await expectTheRowsToStay();
    undrawAndRemoveStandInShell();
  }
  const shell = await devicesShown(sessionsRead(THIS, IMAC));
  reduceMotion();
  shell.replies(SIGN_OUT_ONE, { kind: 'waits' });
  const asked = await asksToSignOut('Sign out Office iMac', OF_IMAC);
  await userEvent.click(within(asked).getByRole('button', { name: 'Sign out' }));
  await leaves();
  await act(async () => shell.answerWaiting(SIGN_OUT_ONE, INTERNAL_ERROR));
  await expectToastOf(INTERNAL_ERROR, "Couldn't sign out the device");
});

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

test('security_041_a_device_that_is_signed_out_once_the_person_left_the_page_is_said_and_nothing_is_read', async () => {
  for (const [operation, name, title, done] of [
    [SIGN_OUT_ONE, 'Sign out Office iMac', OF_IMAC, 'Office iMac signed out'],
    [SIGN_OUT_OTHERS, 'Sign out everywhere else', OF_OTHERS, 'Signed out everywhere else'],
  ] as const) {
    const shell = await devicesShown(sessionsRead(THIS, IMAC));
    reduceMotion();
    shell.replies(operation, { kind: 'waits' });
    const asked = await asksToSignOut(name, title);
    await userEvent.click(within(asked).getByRole('button', { name: /^Sign out/ }));
    await leaves();

    await act(async () => shell.answerWaiting(operation, NOTHING));

    await waitFor(() => expect(toastOf(done)).toBeDefined());
    await settled();
    expect(shell.requestsOf(SESSIONS)).toHaveLength(1);
    await userEvent.click(within(toastOf(done)).getByRole('button', { name: 'Close' }));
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

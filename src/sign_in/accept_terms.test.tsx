import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  expectAccessible,
  expectDisabled,
  expectNoPressTaken,
  expectRightUnder,
  expectStillBars,
  expectWaiting,
  toastOf,
} from '../../tests/window/page';
import {
  ACCEPT_TERMS,
  acceptButton,
  expectBarsInPlace,
  expectBarsWhileTheFirstRequestWaits,
  expectTermsNoteInPlace,
  READ_TERMS,
  readLink,
  SIGN_OUT,
  signedInShown,
  signOutLink,
  TERMS_LINE,
  termsLineShown,
  termsRead,
  termsShown,
} from '../../tests/window/sign_in';
import { expectSignOutFails, expectSignOutShowsSignInWithNoLine } from '../../tests/window/sign_out';
import { owingTheTerms, signedIn, TERMS_VERSION, termsAccepted } from '../../tests/window/start';

afterEach(undrawAndRemoveStandInShell);

test('sign_in_047_the_screen_reads_the_terms_as_it_shows_with_still_bars_meanwhile_and_sign_out_takes_no_press', async () => {
  const drawn = await termsShown([{ kind: 'waits' }]);

  await expectBarsWhileTheFirstRequestWaits(drawn, READ_TERMS, 'Updated terms');
});

test('sign_in_048_the_terms_show_their_version_the_link_accept_and_continue_which_takes_focus_and_sign_out_whether_the_account_accepted_them_or_not', async () => {
  for (const accepted of [null, '2026-12-11T10:00:00Z']) {
    const { root } = await termsShown(
      [termsRead(TERMS_VERSION, accepted)],
      [owingTheTerms, { kind: 'waits' }],
    );

    expectRightUnder(
      await screen.findByText(TERMS_LINE),
      screen.getByRole('heading', { name: 'Updated terms' }),
    );
    expect(readLink()).toBeDefined();
    expectWaiting(signOutLink(), false);
    await waitFor(() => expect(document.activeElement).toBe(acceptButton()));
    await expectAccessible(root);
    undrawAndRemoveStandInShell();
  }
});

test('sign_in_048_the_line_names_the_version_that_the_read_answers', async () => {
  await termsShown([termsRead('2027-01-15')]);

  expect(
    await screen.findByText(
      'The Terms of Service have changed. Version 2027-01-15 is now in force. Read them, then accept to carry on.',
    ),
  ).toBeDefined();
});

test('sign_in_048_terms_that_the_account_accepted_have_the_window_read_the_session_again_and_others_dont', async () => {
  const unaccepted = await termsLineShown([termsRead()], [owingTheTerms, signedIn]);
  await settled();
  expect(unaccepted.shell.inputsOf('session')).toHaveLength(1);
  undrawAndRemoveStandInShell();

  const { shell } = await termsShown(
    [termsRead(TERMS_VERSION, '2026-12-11T10:00:00Z')],
    [owingTheTerms, signedIn],
  );

  await shell.sentTimes('session', 2);
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Updated terms' })).toBeNull());
});

test('sign_in_049_read_the_terms_of_service_asks_the_shell_to_open_them_with_no_address', async () => {
  const { shell } = await termsShown();
  shell.answer('open_terms', () => null);

  await userEvent.click(await waitFor(readLink));

  expect(shell.inputsOf('open_terms')).toHaveLength(1);
  expect(JSON.stringify(shell.inputsOf('open_terms'))).not.toContain('example.com');
});

test('sign_in_049_terms_that_the_shell_can_t_open_show_the_toast_that_names_it', async () => {
  const { shell } = await termsShown();
  shell.refuse('plugin:shell|open_terms');

  await userEvent.click(await waitFor(readLink));

  expect(
    within(await waitFor(() => toastOf("Couldn't open the Terms of Service"))).getByText(
      'Nothing was changed. Try again.',
    ),
  ).toBeDefined();
});

test('sign_in_053_a_read_that_fails_shows_the_note_beside_sign_out_and_its_try_again_reads_again', async () => {
  const { shell, root } = await termsShown([INTERNAL_ERROR, termsRead()]);

  expect(await screen.findByText("Couldn't read the terms")).toBeDefined();
  expectTermsNoteInPlace();
  expectWaiting(signOutLink(), false);
  await expectAccessible(root);
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText(TERMS_LINE)).toBeDefined();
  expect(shell.requestsOf(READ_TERMS)).toHaveLength(2);
});

test('sign_in_053_while_the_read_of_try_again_is_under_way_its_bars_show_in_the_place_of_the_note', async () => {
  const { shell, root } = await termsShown([INTERNAL_ERROR, { kind: 'waits' }]);
  await screen.findByText("Couldn't read the terms");

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(shell.requestsOf(READ_TERMS)).toHaveLength(2);
  expectStillBars(root);
  expectBarsInPlace('Updated terms');
  expect(screen.queryByText("Couldn't read the terms")).toBeNull();
});

test('sign_in_054_a_read_of_another_version_than_the_capabilities_has_them_read_again_and_the_same_doesnt', async () => {
  const same = await termsLineShown();
  await settled();
  expect(same.shell.requestsOf('GET /v1/capabilities')).toHaveLength(1);
  undrawAndRemoveStandInShell();

  const { shell } = await termsShown([termsRead('2027-01-15')]);

  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
});

test('sign_in_055_a_frame_terms_accepted_while_the_screen_shows_has_the_window_read_the_session_again_and_says_nothing', async () => {
  const { shell } = await termsLineShown([termsRead()], [owingTheTerms, signedIn]);

  await act(() => shell.frame(termsAccepted()));

  await shell.sentTimes('session', 2);
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Updated terms' })).toBeNull());
  expect(screen.queryByRole('region')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('sign_in_055_a_frame_terms_accepted_while_the_screen_doesnt_show_reads_nothing', async () => {
  const { shell } = await signedInShown();

  await act(() => shell.frame(termsAccepted()));
  await settled();

  expect(shell.inputsOf('session')).toHaveLength(1);
});

test('sign_in_022_sign_out_of_accept_terms_ends_the_session_and_sign_in_shows_with_no_line', async () => {
  await expectSignOutShowsSignInWithNoLine(() => termsLineShown());
});

test('sign_in_022_while_sign_out_of_accept_terms_is_under_way_it_takes_no_press_and_the_link_and_accept_and_continue_are_disabled', async () => {
  const { shell, root } = await termsLineShown();
  shell.replies(SIGN_OUT, { kind: 'waits' });

  await userEvent.click(signOutLink());
  await userEvent.click(acceptButton());
  await userEvent.click(readLink());

  expectWaiting(signOutLink(), true);
  await expectNoPressTaken(userEvent.setup(), signOutLink(), () => shell.requestsOf(SIGN_OUT).length, 1);
  expectDisabled(acceptButton(), true);
  expectDisabled(readLink(), true);
  expect(shell.requestsOf(ACCEPT_TERMS)).toEqual([]);
  expect(shell.inputsOf('open_terms')).toEqual([]);
  await expectAccessible(root);
});

test('sign_in_022_while_sign_out_of_accept_terms_is_under_way_the_note_s_try_again_is_disabled', async () => {
  const { shell, root } = await termsShown([INTERNAL_ERROR, termsRead()]);
  shell.replies(SIGN_OUT, { kind: 'waits' });
  await screen.findByText("Couldn't read the terms");

  await userEvent.click(signOutLink());
  const again = screen.getByRole('button', { name: 'Try again' });
  await userEvent.click(again);

  expectDisabled(again, true);
  expect(shell.requestsOf(READ_TERMS)).toHaveLength(1);
  await expectAccessible(root);
});

test('sign_in_022_a_sign_out_of_accept_terms_that_fails_shows_the_toast_that_names_it_and_takes_a_press_again', async () => {
  const { shell } = await termsLineShown();

  await expectSignOutFails(shell, 'Updated terms');
});

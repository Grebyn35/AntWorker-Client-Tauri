import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { OTHERS, PROOF } from '../../tests/window/answers';
import { aFrameDrawn } from '../../tests/window/controls';
import { settled } from '../../tests/window/draw';
import { EMAIL_CHANGED, NEW_EMAIL } from '../../tests/window/profile';
import { changeSent } from '../../tests/window/profile_window';
import { dialogShown, passwordOf, sendOthers } from '../../tests/window/proof';
import type { SessionReply, StandInShell } from '../../tests/window/shell';
import { created, emailField, passwordField, SIGNED_OUT, signOutAnswered } from '../../tests/window/sign_in';
import {
  newSession,
  owingTheProof,
  owingTheSetup,
  owingTheTerms,
  read,
  signedIn,
  withTerms,
} from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { accountControlShown, menuSignOut } from '../../tests/window/window_frame';
import { accountReadWith, userUpdated } from '../../tests/window/window_frame_reads';

/** The address of the account that the window's frame's areas read. */
const ADDRESS = 'owner@example.com';

/** Starts the window with `session`, and has it end from elsewhere once `shows` has shown. */
async function endedAfter(session: SessionReply, shows: () => Promise<unknown>): Promise<StandInShell> {
  const shell = shellOfTheWindow(read(withTerms), session);
  await startTheWindow();
  await shows();
  await act(() => shell.send('session_ended', null));
  await screen.findByText(SIGNED_OUT);
  return shell;
}

test('sign_in_060_after_a_session_that_ended_elsewhere_the_address_that_profile_read_is_filled_in', async () => {
  await endedAfter(signedIn, accountControlShown);

  expect(emailField().value).toBe(ADDRESS);
  await waitFor(() => expect(document.activeElement).toBe(passwordField()));
});

test('sign_in_060_the_address_that_profile_read_last_is_filled_in', async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  await startTheWindow();
  await accountControlShown();
  shell.replies('GET /v1/users/me', accountReadWith({ email: 'olivia@example.com' }));
  await act(() => shell.frame(userUpdated));
  await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(2));
  await settled();

  await act(() => shell.send('session_ended', null));
  await screen.findByText(SIGNED_OUT);

  expect(emailField().value).toBe('olivia@example.com');
});

test('sign_in_060_after_a_session_that_began_in_this_window_the_address_is_filled_in_too', async () => {
  const shell = shellOfTheWindow(read(), { kind: 'none' });
  shell.replies('POST /v1/sessions', created);
  await startTheWindow();
  await screen.findByRole('heading', { name: 'Sign in' });
  await userEvent.type(emailField(), 'Owner@Example.com');
  await userEvent.type(passwordField(), 'correct horse{Enter}');
  await accountControlShown();

  await act(() => shell.send('session_ended', null));
  await screen.findByText(SIGNED_OUT);

  expect(emailField().value).toBe(ADDRESS);
});

test('sign_in_060_the_address_that_the_session_named_itself_is_filled_in', async () => {
  const session = { ...owingTheProof.session, email_to_verify: 'other@example.com' };

  await endedAfter({ kind: 'signed_in', session }, () =>
    screen.findByRole('heading', { name: 'Verify your email' }),
  );

  expect(emailField().value).toBe('other@example.com');
});

test('sign_in_060_a_session_that_ended_before_the_window_learned_its_address_leaves_the_field_empty', async () => {
  const shell = shellOfTheWindow(read(), { kind: 'ended' });
  await startTheWindow();
  await screen.findByText(SIGNED_OUT);

  expect(emailField().value).toBe('');
  await waitFor(() => expect(document.activeElement).toBe(emailField()));
  expect(shell.requestsOf('GET /v1/users/me')).toEqual([]);
});

test('sign_in_060_a_session_that_ends_while_its_account_is_read_leaves_the_field_empty_with_focus', async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies('GET /v1/users/me', { kind: 'waits' });
  await startTheWindow();
  await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1));

  await act(() => shell.send('session_ended', null));
  await screen.findByText(SIGNED_OUT);

  expect(emailField().value).toBe('');
  await waitFor(() => expect(document.activeElement).toBe(emailField()));
});

test('sign_in_060_the_address_that_the_session_names_last_is_filled_in', async () => {
  const naming = (emailToVerify: string) =>
    ({ kind: 'signed_in', session: { ...owingTheProof.session, email_to_verify: emailToVerify } }) as const;
  const shell = shellOfTheWindow(read(withTerms), naming('first@example.com'));
  await startTheWindow();
  await screen.findByText(/first@example\.com/);
  shell.sessions(naming('last@example.com'));
  await act(() => shell.send('step_owed', null));
  await screen.findByText(/last@example\.com/);

  await act(() => shell.send('session_ended', null));
  await screen.findByText(SIGNED_OUT);

  expect(emailField().value).toBe('last@example.com');
});

test('sign_in_060_after_a_sign_out_the_field_is_empty', async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies('DELETE /v1/users/me/sessions/current', signOutAnswered);
  await startTheWindow();
  await accountControlShown();

  await userEvent.click(await menuSignOut());
  await screen.findByRole('heading', { name: 'Sign in' });

  expect(emailField().value).toBe('');
});

test('sign_in_060_the_address_of_an_account_is_not_filled_in_after_the_session_of_another', async () => {
  const shell = await endedAfter(signedIn, accountControlShown);
  shell.replies('GET /v1/users/me/terms', { kind: 'waits' });
  shell.sessions({ ...owingTheTerms, session: { ...newSession, terms_acceptance_due: true } });
  shell.replies('POST /v1/sessions', {
    kind: 'success',
    status: 201,
    body: { ...newSession, terms_acceptance_due: true },
  });
  await userEvent.type(passwordField(), 'correct horse{Enter}');
  await screen.findByRole('heading', { name: 'Updated terms' });

  await act(() => shell.send('session_ended', null));
  await screen.findByText(SIGNED_OUT);
  await settled();

  expect(emailField().value).toBe('');
});

test('sign_in_060_a_sign_out_whose_session_ended_on_its_way_leaves_the_field_empty_too', async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies('DELETE /v1/users/me/sessions/current', { kind: 'waits' });
  await startTheWindow();
  await accountControlShown();
  await userEvent.click(await menuSignOut());

  // The shell says that the session ended before it answers the request on whose way it did (STARTUP-007).
  await act(() => shell.send('session_ended', null));
  await screen.findByText(SIGNED_OUT);
  await act(async () =>
    shell.answerWaiting('DELETE /v1/users/me/sessions/current', {
      kind: 'answered',
      code: 'request.unauthenticated',
    }),
  );

  expect(screen.queryByText(SIGNED_OUT)).toBeNull();
  expect(emailField().value).toBe('');
  await waitFor(() => expect(document.activeElement).toBe(emailField()));
});

test('sign_in_060_after_a_change_of_the_address_on_verify_your_email_the_new_one_is_filled_in', async () => {
  // The account owes the setup of an authenticator app next, so no area reads the account.
  const owes = { ...owingTheSetup.session, id: owingTheProof.session.id };
  const shell = await changeSent({ ...EMAIL_CHANGED, body: owes }, { kind: 'signed_in', session: owes });
  await screen.findByRole('heading', { name: 'Set up two-step verification' });
  // A toast that is taken away goes at once then, and one that leaves by itself does later.
  reduceMotion();

  await act(() => shell.send('session_ended', null));
  await screen.findByText(SIGNED_OUT);

  expect(emailField().value).toBe(NEW_EMAIL);
  // The toast of the change goes with the session (PROFILE-022).
  expect(screen.queryByText('Email address changed')).toBeNull();
});

test('sign_in_060_where_the_session_ends_while_confirm_its_you_is_open_focus_is_on_the_password_too', async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies(OTHERS, PROOF);
  await startTheWindow();
  (await accountControlShown()).focus();
  const areaOfTheWindow = await import('../shell');
  const outcome = sendOthers(areaOfTheWindow.send);
  await dialogShown();
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));

  await act(() => shell.send('session_ended', null));
  await screen.findByText(SIGNED_OUT);

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(outcome.failure).toEqual({ kind: 'answered', code: 'request.reauthentication_required' });
  await aFrameDrawn();
  expect(document.activeElement).toBe(passwordField());
});

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { undraw } from '../../tests/window/draw';
import { expectAccessible, toastOf } from '../../tests/window/page';
import { removeStandInShell } from '../../tests/window/shell';
import {
  acceptButton,
  READ_TERMS,
  readLink,
  refusal,
  signedInShown,
  signOutLink,
  TERMS_LINE,
  termsRead,
  termsShown,
} from '../../tests/window/sign_in';
import { owingTheTerms, signedIn, TERMS_VERSION } from '../../tests/window/start';

afterEach(() => {
  undraw();
  removeStandInShell();
});

/** A frame `terms.accepted` of {@link TERMS_VERSION}. */
const accepted = {
  event: 'terms.accepted',
  data: { version: TERMS_VERSION },
  trace_id: null,
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
} as const;

/** Fails unless `root` shows still bars, by the classes that the components' `Skeleton` gives them (TEST-06). */
function expectStillBars(root: HTMLElement): void {
  const bars = root.querySelectorAll('.skeleton');
  expect(bars.length).toBeGreaterThan(0);
  for (const bar of bars) {
    expect(bar.classList.contains('skeleton--none')).toBe(true);
  }
}

test('sign_in_047_the_screen_reads_the_terms_as_it_shows_with_still_bars_meanwhile_and_sign_out_takes_no_press', async () => {
  const { shell, root } = await termsShown([{ kind: 'waits' }]);

  await waitFor(() => expect(shell.requestsOf(READ_TERMS)).toEqual([{ operation: READ_TERMS }]));
  expectStillBars(root);
  expect(screen.queryByRole('button')).toBeNull();
  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  await userEvent.click(signOutLink());
  expect(shell.requestsOf('DELETE /v1/users/me/sessions/current')).toEqual([]);
  await expectAccessible(root);
});

test('sign_in_048_the_terms_show_their_version_the_link_accept_and_continue_which_takes_focus_and_sign_out', async () => {
  const { root } = await termsShown();

  expect(await screen.findByText(TERMS_LINE)).toBeDefined();
  expect(readLink()).toBeDefined();
  expect(signOutLink().getAttribute('aria-disabled')).not.toBe('true');
  await waitFor(() => expect(document.activeElement).toBe(acceptButton()));
  await expectAccessible(root);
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
  const unaccepted = await termsShown([termsRead()], [owingTheTerms, signedIn]);
  await screen.findByText(TERMS_LINE);
  await act(async () => undefined);
  expect(unaccepted.shell.inputsOf('session')).toHaveLength(1);
  undraw();
  removeStandInShell();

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
  const { shell, root } = await termsShown([refusal(500, 'request.internal_error'), termsRead()]);

  expect(await screen.findByText("Couldn't read the terms")).toBeDefined();
  expect(signOutLink().getAttribute('aria-disabled')).not.toBe('true');
  await expectAccessible(root);
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText(TERMS_LINE)).toBeDefined();
  expect(shell.requestsOf(READ_TERMS)).toHaveLength(2);
});

test('sign_in_053_while_the_read_of_try_again_is_under_way_its_bars_show_in_the_place_of_the_note', async () => {
  const { shell, root } = await termsShown([refusal(500, 'request.internal_error'), { kind: 'waits' }]);
  await screen.findByText("Couldn't read the terms");

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(shell.requestsOf(READ_TERMS)).toHaveLength(2);
  expectStillBars(root);
  expect(screen.queryByText("Couldn't read the terms")).toBeNull();
});

test('sign_in_054_a_read_of_another_version_than_the_capabilities_has_them_read_again_and_the_same_doesnt', async () => {
  const same = await termsShown();
  await screen.findByText(TERMS_LINE);
  await act(async () => undefined);
  expect(same.shell.requestsOf('GET /v1/capabilities')).toHaveLength(1);
  undraw();
  removeStandInShell();

  const { shell } = await termsShown([termsRead('2027-01-15')]);

  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
});

test('sign_in_055_a_frame_terms_accepted_while_the_screen_shows_has_the_window_read_the_session_again_and_says_nothing', async () => {
  const { shell } = await termsShown([termsRead()], [owingTheTerms, signedIn]);
  await screen.findByText(TERMS_LINE);

  await act(() => shell.frame(accepted));

  await shell.sentTimes('session', 2);
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Updated terms' })).toBeNull());
  expect(screen.queryByRole('region')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('sign_in_055_a_frame_terms_accepted_while_the_screen_doesnt_show_reads_nothing', async () => {
  const { shell } = await signedInShown();

  await act(() => shell.frame(accepted));
  await act(async () => undefined);

  expect(shell.inputsOf('session')).toHaveLength(1);
});

test('sign_in_022_sign_out_of_accept_terms_signs_out_and_sign_in_shows', async () => {
  const { shell } = await termsShown();
  shell.replies('DELETE /v1/users/me/sessions/current', { kind: 'waits' });
  await screen.findByText(TERMS_LINE);

  await userEvent.click(signOutLink());
  await userEvent.click(signOutLink());
  await userEvent.click(acceptButton());
  await userEvent.click(readLink());

  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  expect(shell.requestsOf('DELETE /v1/users/me/sessions/current')).toHaveLength(1);
  expect(acceptButton().hasAttribute('disabled')).toBe(true);
  expect(readLink().getAttribute('aria-disabled')).toBe('true');
  expect(shell.requestsOf('POST /v1/users/me/terms/accept')).toEqual([]);
  expect(shell.inputsOf('open_terms')).toEqual([]);
  await act(async () =>
    shell.answerWaiting('DELETE /v1/users/me/sessions/current', { kind: 'success', status: 204, body: null }),
  );
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
});

test('sign_in_022_while_sign_out_of_accept_terms_is_under_way_the_note_s_try_again_waits', async () => {
  const { shell } = await termsShown([refusal(500, 'request.internal_error'), termsRead()]);
  shell.replies('DELETE /v1/users/me/sessions/current', { kind: 'waits' });
  await screen.findByText("Couldn't read the terms");

  await userEvent.click(signOutLink());
  const again = screen.getByRole('button', { name: 'Try again' });
  await userEvent.click(again);

  expect(again.hasAttribute('disabled')).toBe(true);
  expect(shell.requestsOf(READ_TERMS)).toHaveLength(1);
});

test('sign_in_022_a_sign_out_of_accept_terms_that_fails_shows_the_toast_that_names_it_and_takes_a_press_again', async () => {
  const { shell } = await termsShown();
  shell.replies('DELETE /v1/users/me/sessions/current', refusal(500, 'request.internal_error'), {
    kind: 'waits',
  });
  await screen.findByText(TERMS_LINE);

  await userEvent.click(signOutLink());

  expect(await waitFor(() => toastOf("Couldn't sign out"))).toBeDefined();
  await waitFor(() => expect(signOutLink().getAttribute('aria-disabled')).toBeNull());
  await userEvent.click(signOutLink());
  expect(shell.requestsOf('DELETE /v1/users/me/sessions/current')).toHaveLength(2);
  expect(screen.getByRole('heading', { name: 'Updated terms' })).toBeDefined();
});

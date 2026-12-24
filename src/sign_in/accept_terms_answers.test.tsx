import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  expectAccessible,
  expectDisabled,
  expectNoPressTaken,
  expectRightUnder,
  expectWaiting,
  expectWorking,
  moveClock,
  personWithClock,
  pressByKey,
  toastOf,
} from '../../tests/window/page';
import type { Reply, SessionReply } from '../../tests/window/shell';
import {
  ACCEPT_TERMS,
  acceptButton,
  expectTermsNoteInPlace,
  NOTHING_CHANGED,
  READ_TERMS,
  readLink,
  refusal,
  SIGN_OUT,
  signOutLink,
  TERMS_LINE,
  termsLineShown,
  termsRead,
  termsShown,
  UNAVAILABLE,
} from '../../tests/window/sign_in';
import { owingTheTerms, read, signedIn, TERMS_URL, TERMS_VERSION, withTerms } from '../../tests/window/start';

afterEach(undrawAndRemoveStandInShell);

/** The answer of 200 to an acceptance of {@link TERMS_VERSION}. */
const acceptedNow = termsRead(TERMS_VERSION, '2026-12-11T10:05:00Z');

/** The refusal of an acceptance of a version that is not the one in force. */
const notCurrent = refusal(409, 'accounts.terms_version_not_current');

/** A version of the terms that is not {@link TERMS_VERSION}, and the capabilities that name it. */
const NEWER = '2026-12-01';
const withNewer = read({ ...withTerms, terms_of_service: { version: NEWER, url: TERMS_URL } });

/** The operation that reads the capabilities. */
const CAPABILITIES = 'GET /v1/capabilities';

/**
 * Shows Accept terms and the line of its terms, as {@link termsLineShown} does, presses `Accept and
 * continue`, which the API refuses with `accounts.terms_version_not_current`, and waits until the
 * note of the read that the refusal sent shows, which fails: the reads after it answer `next`.
 */
async function refusedReadFailed(...next: Reply[]) {
  const drawn = await termsLineShown([termsRead(), INTERNAL_ERROR, ...next]);
  drawn.shell.replies(ACCEPT_TERMS, notCurrent);
  await userEvent.click(acceptButton());
  await screen.findByText("Couldn't read the terms");
  return drawn;
}

/**
 * Shows Accept terms and the line of its terms, as {@link termsLineShown} does, presses `Accept and
 * continue`, which accepts them, and waits until the window has asked for the session a second time,
 * which answers `again`.
 */
async function acceptedAndReadAgain(again: SessionReply) {
  const drawn = await termsLineShown([termsRead()], [owingTheTerms, again]);
  drawn.shell.replies(ACCEPT_TERMS, acceptedNow);
  await userEvent.click(acceptButton());
  await drawn.shell.sentTimes('session', 2);
  return drawn;
}

test('sign_in_050_accept_and_continue_sends_the_version_that_the_screen_shows', async () => {
  const { shell } = await termsShown([termsRead('2027-01-15')], [owingTheTerms, { kind: 'waits' }]);
  shell.replies(ACCEPT_TERMS, acceptedNow);
  await screen.findByText(/Version 2027-01-15 is now in force/u);

  await userEvent.click(acceptButton());

  expect(shell.requestsOf(ACCEPT_TERMS)).toEqual([
    { operation: ACCEPT_TERMS, body: { version: '2027-01-15' } },
  ]);
});

test('sign_in_050_while_the_acceptance_is_under_way_it_works_and_the_link_and_sign_out_are_disabled', async () => {
  const { shell, root } = await termsLineShown();
  shell.replies(ACCEPT_TERMS, { kind: 'waits' });

  await userEvent.click(acceptButton());
  await userEvent.click(readLink());
  await userEvent.click(signOutLink());

  expectWorking(acceptButton(), true);
  await expectNoPressTaken(userEvent.setup(), acceptButton(), () => shell.requestsOf(ACCEPT_TERMS).length, 1);
  expectDisabled(readLink(), true);
  expectDisabled(signOutLink(), true);
  expect(shell.inputsOf('open_terms')).toEqual([]);
  expect(shell.requestsOf(SIGN_OUT)).toEqual([]);
  await expectAccessible(root);
});

test('sign_in_050_an_acceptance_reads_the_session_again_works_until_the_read_ends_and_the_screen_goes', async () => {
  const { shell } = await acceptedAndReadAgain({ kind: 'waits' });

  expectWorking(acceptButton(), true);
  await act(async () => shell.answerSessionWaiting(signedIn));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Updated terms' })).toBeNull());
});

test('sign_in_050_a_read_that_still_owes_the_acceptance_keeps_the_screen_and_the_button_takes_a_press_with_no_toast', async () => {
  await acceptedAndReadAgain(owingTheTerms);

  await waitFor(() => expectWorking(acceptButton(), false));
  expect(screen.getByRole('heading', { name: 'Updated terms' })).toBeDefined();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('sign_in_050_a_read_that_fails_says_the_server_can_t_be_reached_and_the_button_takes_a_press', async () => {
  await acceptedAndReadAgain({ kind: 'unread' });

  expect(
    within(await waitFor(() => toastOf("Can't reach the server"))).getByText(
      'Check your connection, then try again.',
    ),
  ).toBeDefined();
  await waitFor(() => expectWorking(acceptButton(), false));
});

test('sign_in_051_a_version_no_longer_in_force_reads_the_terms_again_and_the_next_press_accepts_the_new_one', async () => {
  const { shell, root } = await termsLineShown([termsRead(), { kind: 'waits' }]);
  shell.replies(ACCEPT_TERMS, notCurrent);

  await userEvent.click(acceptButton());
  await waitFor(() => expect(shell.requestsOf(READ_TERMS)).toHaveLength(2));
  expectWorking(acceptButton(), true);
  await act(async () => shell.answerWaiting(READ_TERMS, termsRead('2026-12-01')));

  expectRightUnder(
    await screen.findByText(
      'The Terms of Service changed again while this was open. Version 2026-12-01 is now in force. Read them, then accept to carry on.',
    ),
    screen.getByRole('heading', { name: 'Updated terms' }),
  );
  await waitFor(() => expectWorking(acceptButton(), false));
  await expectAccessible(root);
  await userEvent.click(acceptButton());
  expect(shell.requestsOf(ACCEPT_TERMS).at(-1)).toEqual({
    operation: ACCEPT_TERMS,
    body: { version: '2026-12-01' },
  });
});

test('sign_in_051_after_the_read_that_the_refusal_sent_fails_the_read_of_the_note_s_try_again_shows_the_line_of_a_first_read', async () => {
  await refusedReadFailed(termsRead('2026-12-01'));

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(
    await screen.findByText(
      'The Terms of Service have changed. Version 2026-12-01 is now in force. Read them, then accept to carry on.',
    ),
  ).toBeDefined();
});

test('sign_in_053_a_read_after_a_version_no_longer_in_force_that_fails_shows_the_note', async () => {
  await refusedReadFailed();

  expectTermsNoteInPlace();
});

test('sign_in_053_where_the_read_that_a_press_sent_fails_the_note_s_try_again_takes_focus', async () => {
  const { shell } = await termsLineShown([termsRead(), INTERNAL_ERROR, INTERNAL_ERROR]);
  shell.replies(ACCEPT_TERMS, notCurrent);

  await pressByKey(acceptButton());
  const first = await screen.findByRole('button', { name: 'Try again' });
  expect(document.activeElement).toBe(first);
  await userEvent.keyboard('{Enter}');

  await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).not.toBe(first));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' }));
});

test('sign_in_053_where_accept_and_continue_holds_no_focus_as_it_goes_the_note_s_try_again_takes_none', async () => {
  const { shell } = await termsLineShown([termsRead(), { kind: 'waits' }]);
  shell.replies(ACCEPT_TERMS, notCurrent);
  await pressByKey(acceptButton());
  await waitFor(() => expect(shell.requestsOf(READ_TERMS)).toHaveLength(2));
  act(() => acceptButton().blur());

  await act(async () => shell.answerWaiting(READ_TERMS, INTERNAL_ERROR));

  expect(await screen.findByRole('button', { name: 'Try again' })).toBeDefined();
  expect(document.activeElement).toBe(document.body);
});

test('sign_in_054_a_read_compares_its_version_with_the_capabilities_that_the_window_holds_as_it_answers_and_not_as_the_screen_showed', async () => {
  const { shell } = await termsShown([{ kind: 'waits' }]);
  shell.replies(CAPABILITIES, withNewer);
  shell.replies(ACCEPT_TERMS, notCurrent);
  await waitFor(() => expect(shell.requestsOf(READ_TERMS)).toHaveLength(1));
  await act(async () => shell.answerWaiting(READ_TERMS, termsRead(NEWER)));
  await waitFor(() => expect(shell.requestsOf(CAPABILITIES)).toHaveLength(2));
  await settled();

  await userEvent.click(acceptButton());
  await waitFor(() => expect(shell.requestsOf(READ_TERMS)).toHaveLength(2));
  await act(async () => shell.answerWaiting(READ_TERMS, termsRead(NEWER)));
  await settled();

  expect(shell.requestsOf(CAPABILITIES)).toHaveLength(2);
});

test('sign_in_054_a_read_that_a_refusal_or_the_note_s_try_again_sent_has_the_capabilities_read_again_where_its_version_differs', async () => {
  const { shell } = await refusedReadFailed();
  shell.replies(READ_TERMS, termsRead(TERMS_VERSION), termsRead(NEWER), INTERNAL_ERROR, termsRead(NEWER));
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByText(TERMS_LINE);
  await settled();
  expect(shell.requestsOf(CAPABILITIES)).toHaveLength(1);

  await userEvent.click(acceptButton());
  await screen.findByText(/changed again while this was open. Version 2026-12-01/u);
  await waitFor(() => expect(shell.requestsOf(CAPABILITIES)).toHaveLength(2));

  await userEvent.click(acceptButton());
  await screen.findByText("Couldn't read the terms");
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByText(/have changed. Version 2026-12-01/u);
  await waitFor(() => expect(shell.requestsOf(CAPABILITIES)).toHaveLength(3));
});

test('sign_in_052_too_many_tries_says_when_under_the_button_and_it_waits_until_then', async () => {
  const person = personWithClock();
  const { shell, root } = await termsLineShown();
  shell.replies(ACCEPT_TERMS, { kind: 'waits' });

  await person.click(acceptButton());
  await act(async () => shell.answerWaiting(ACCEPT_TERMS, TOO_MANY));

  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 12 minutes.');
  expectRightUnder(screen.getByRole('status'), acceptButton());
  expectWaiting(acceptButton(), true);
  await expectAccessible(root);
  const accepts = () => shell.requestsOf(ACCEPT_TERMS).length;
  await expectNoPressTaken(person, acceptButton(), accepts, 1);
  moveClock(719_999);
  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 1 minute.');
  expectWaiting(acceptButton(), true);
  await expectNoPressTaken(person, acceptButton(), accepts, 1);
  moveClock(1);
  expect(screen.queryByRole('status')).toBeNull();
  expectWaiting(acceptButton(), false);
  vi.useRealTimers();

  await userEvent.click(acceptButton());
  await act(async () => shell.answerWaiting(ACCEPT_TERMS, UNAVAILABLE));
  expect(shell.requestsOf(ACCEPT_TERMS)).toHaveLength(2);
  expect(within(root).queryByRole('status')).toBeNull();
  expectWaiting(acceptButton(), false);
});

test('sign_in_052_another_failure_shows_the_toast_that_names_it_and_the_button_takes_a_press', async () => {
  const { shell } = await termsLineShown();
  shell.replies(ACCEPT_TERMS, INTERNAL_ERROR);

  await userEvent.click(acceptButton());

  expect(
    within(await waitFor(() => toastOf("Couldn't accept the terms"))).getByText(NOTHING_CHANGED),
  ).toBeDefined();
  await waitFor(() => expectWorking(acceptButton(), false));
  expect(screen.getByText(TERMS_LINE)).toBeDefined();
});

test('sign_in_052_no_answer_shows_the_toast_of_no_connection', async () => {
  const { shell } = await termsLineShown();
  shell.replies(ACCEPT_TERMS, { kind: 'no_answer' });

  await userEvent.click(acceptButton());

  expect(await within(screen.getByRole('region')).findByText('No connection')).toBeDefined();
  await waitFor(() => expectWorking(acceptButton(), false));
});

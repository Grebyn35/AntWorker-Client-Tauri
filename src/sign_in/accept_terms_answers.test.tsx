import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { undraw } from '../../tests/window/draw';
import { moveClock, personWithClock } from '../../tests/window/page';
import { removeStandInShell } from '../../tests/window/shell';
import {
  ACCEPT_TERMS,
  READ_TERMS,
  REFERENCE,
  refusal,
  TERMS_VERSION,
  termsRead,
  termsShown,
} from '../../tests/window/sign_in';
import { owingTheTerms, signedIn } from '../../tests/window/start';

afterEach(() => {
  undraw();
  removeStandInShell();
});

/** The line of the terms of {@link TERMS_VERSION}, of the board's state "New version to accept". */
const LINE = `The Terms of Service have changed. Version ${TERMS_VERSION} is now in force. Read them, then accept to carry on.`;

/** The answer of 200 to an acceptance of {@link TERMS_VERSION}. */
const acceptedNow = {
  kind: 'success' as const,
  status: 200,
  body: { version: TERMS_VERSION, url: 'https://example.com/terms', accepted_at: '2026-12-11T10:05:00Z' },
};

const acceptButton = () => screen.getByRole('button', { name: 'Accept and continue' });
const readLink = () => screen.getByRole('link', { name: 'Read the Terms of Service' });
const signOutLink = () => screen.getByRole('link', { name: 'Sign out' });

/** The toast whose title is `title`. */
function toastOf(title: string): HTMLElement {
  const shown = within(screen.getByRole('region')).getByText(title).closest('[data-slot="toast"]');
  if (!(shown instanceof HTMLElement)) {
    throw new Error(`no toast holds ${title}`);
  }
  return shown;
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

test('sign_in_050_while_the_acceptance_is_under_way_it_works_and_the_link_and_sign_out_wait', async () => {
  const { shell } = await termsShown();
  shell.replies(ACCEPT_TERMS, { kind: 'waits' });
  await screen.findByText(LINE);

  await userEvent.click(acceptButton());
  await userEvent.click(acceptButton());
  await userEvent.click(readLink());
  await userEvent.click(signOutLink());

  expect(acceptButton().getAttribute('aria-disabled')).toBe('true');
  expect(readLink().getAttribute('aria-disabled')).toBe('true');
  expect(signOutLink().getAttribute('aria-disabled')).toBe('true');
  expect(shell.requestsOf(ACCEPT_TERMS)).toHaveLength(1);
  expect(shell.inputsOf('open_terms')).toEqual([]);
  expect(shell.requestsOf('DELETE /v1/users/me/sessions/current')).toEqual([]);
});

test('sign_in_050_an_acceptance_reads_the_session_again_works_until_the_read_ends_and_the_screen_goes', async () => {
  const { shell } = await termsShown([termsRead()], [owingTheTerms, { kind: 'waits' }]);
  shell.replies(ACCEPT_TERMS, acceptedNow);
  await screen.findByText(LINE);

  await userEvent.click(acceptButton());
  await shell.sentTimes('session', 2);

  expect(acceptButton().getAttribute('aria-disabled')).toBe('true');
  await act(async () => shell.answerSessionWaiting(signedIn));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Updated terms' })).toBeNull());
});

test('sign_in_050_a_read_that_still_owes_the_acceptance_keeps_the_screen_and_the_button_takes_a_press', async () => {
  const { shell } = await termsShown([termsRead()], [owingTheTerms]);
  shell.replies(ACCEPT_TERMS, acceptedNow);
  await screen.findByText(LINE);

  await userEvent.click(acceptButton());
  await shell.sentTimes('session', 2);

  await waitFor(() => expect(acceptButton().getAttribute('aria-disabled')).not.toBe('true'));
  expect(screen.getByRole('heading', { name: 'Updated terms' })).toBeDefined();
});

test('sign_in_050_a_read_that_fails_says_the_server_can_t_be_reached_and_the_button_takes_a_press', async () => {
  const { shell } = await termsShown([termsRead()], [owingTheTerms, { kind: 'unread' }]);
  shell.replies(ACCEPT_TERMS, acceptedNow);
  await screen.findByText(LINE);

  await userEvent.click(acceptButton());

  expect(
    within(await waitFor(() => toastOf("Can't reach the server"))).getByText(
      'Check your connection, then try again.',
    ),
  ).toBeDefined();
  await waitFor(() => expect(acceptButton().getAttribute('aria-disabled')).not.toBe('true'));
});

test('sign_in_051_a_version_no_longer_in_force_reads_the_terms_again_and_the_next_press_accepts_the_new_one', async () => {
  const { shell } = await termsShown([termsRead(), { kind: 'waits' }]);
  shell.replies(ACCEPT_TERMS, refusal(409, 'accounts.terms_version_not_current'));
  await screen.findByText(LINE);

  await userEvent.click(acceptButton());
  await waitFor(() => expect(shell.requestsOf(READ_TERMS)).toHaveLength(2));
  expect(acceptButton().getAttribute('aria-disabled')).toBe('true');
  await act(async () =>
    shell.answerWaiting(READ_TERMS, {
      kind: 'success',
      status: 200,
      body: { version: '2026-12-01', url: 'https://example.com/terms', accepted_at: null },
    }),
  );

  expect(
    await screen.findByText(
      'The Terms of Service changed again while this was open. Version 2026-12-01 is now in force. Read them, then accept to carry on.',
    ),
  ).toBeDefined();
  await waitFor(() => expect(acceptButton().getAttribute('aria-disabled')).not.toBe('true'));
  await userEvent.click(acceptButton());
  expect(shell.requestsOf(ACCEPT_TERMS).at(-1)).toEqual({
    operation: ACCEPT_TERMS,
    body: { version: '2026-12-01' },
  });
});

test('sign_in_053_a_read_after_a_version_no_longer_in_force_that_fails_shows_the_note', async () => {
  const { shell } = await termsShown([termsRead(), refusal(500, 'request.internal_error')]);
  shell.replies(ACCEPT_TERMS, refusal(409, 'accounts.terms_version_not_current'));
  await screen.findByText(LINE);

  await userEvent.click(acceptButton());

  expect(await screen.findByText("Couldn't read the terms")).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Accept and continue' })).toBeNull();
});

test('sign_in_052_too_many_tries_says_when_under_the_button_and_it_waits_until_then', async () => {
  const person = personWithClock();
  const { shell } = await termsShown();
  shell.replies(ACCEPT_TERMS, { kind: 'waits' });
  await screen.findByText(LINE);

  await person.click(acceptButton());
  await act(async () =>
    shell.answerWaiting(ACCEPT_TERMS, refusal(429, 'request.rate_limited', { retry_after: 720 })),
  );

  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 12 minutes.');
  expect(acceptButton().nextElementSibling).toBe(screen.getByRole('status'));
  expect(acceptButton().hasAttribute('disabled')).toBe(true);
  moveClock(719_999);
  expect(screen.getByRole('status').textContent).toBe('Too many tries. Try again in 1 minute.');
  moveClock(1);
  expect(screen.queryByRole('status')).toBeNull();
  expect(acceptButton().hasAttribute('disabled')).toBe(false);
});

test('sign_in_052_another_failure_shows_the_toast_that_names_it_and_the_button_takes_a_press', async () => {
  const { shell } = await termsShown();
  shell.replies(ACCEPT_TERMS, refusal(500, 'request.internal_error'));
  await screen.findByText(LINE);

  await userEvent.click(acceptButton());

  expect(
    within(await waitFor(() => toastOf("Couldn't accept the terms"))).getByText(
      `Nothing was changed. Try again, or quote reference ${REFERENCE}.`,
    ),
  ).toBeDefined();
  await waitFor(() => expect(acceptButton().getAttribute('aria-disabled')).not.toBe('true'));
  expect(screen.getByText(LINE)).toBeDefined();
});

test('sign_in_052_no_answer_shows_the_toast_of_no_connection', async () => {
  const { shell } = await termsShown();
  shell.replies(ACCEPT_TERMS, { kind: 'no_answer' });
  await screen.findByText(LINE);

  await userEvent.click(acceptButton());

  expect(await within(screen.getByRole('region')).findByText('No connection')).toBeDefined();
  await waitFor(() => expect(acceptButton().getAttribute('aria-disabled')).not.toBe('true'));
});

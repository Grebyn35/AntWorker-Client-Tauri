import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw, undraw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { type Reply, removeStandInShell, type SessionReply, StandInShell } from '../../tests/window/shell';
import type { Capabilities, Session } from '../contract';
import { Start, useCapabilities, useSession } from './index';

afterEach(() => {
  // The start stops listening for the shell's message as it goes, which needs the stand-in.
  undraw();
  removeStandInShell();
});

/** Capabilities that the copy of the contract documents, with the feature `email` on. */
const capabilities: Capabilities = {
  features: { email: true },
  sign_in_providers: [],
  terms_of_service: null,
};

/** The user whom the session signs in. */
const USER = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

/** A session of {@link USER}, as the copy of the contract documents one. */
const aSession: Session = {
  id: '5e4d3c2b-1a09-4f8e-9d7c-6b5a49382716',
  user_id: USER,
  created_at: '2026-12-11T10:00:00Z',
  access_token_expires_at: '2026-12-11T10:00:00Z',
  refresh_token_expires_at: '2026-12-11T10:00:00Z',
  expires_at: '2026-12-11T10:00:00Z',
  authenticated_at: '2026-12-11T10:00:00Z',
  email_verification_required: false,
  second_factor_setup_required: false,
  terms_acceptance_due: false,
  device_id: null,
  device_name: null,
  provider: null,
};

/** The session of {@link aSession}, as the shell answers it. */
const signedIn: SessionReply = { kind: 'signed_in', session: aSession };

/** The answer of 200 to `GET /v1/capabilities` that gives `given`. */
const read = (given: Capabilities = capabilities) => ({
  kind: 'success' as const,
  status: 200,
  body: given,
});

/**
 * What the start draws once it has read the capabilities and the session: whether the feature
 * `email` is on, and the session, by its kind and the user whom it signs in.
 */
function Next() {
  const held = useSession();
  return (
    <>
      <p>{useCapabilities().features.email ? 'Email is on' : 'Email is off'}</p>
      <p>{held.kind === 'signed_in' ? `Signed in as ${held.session.user_id}` : `Session: ${held.kind}`}</p>
    </>
  );
}

/**
 * Draws the start, with `Next` after it, on a stand-in for the shell that gives the reads of the
 * capabilities `replies`, and each ask for the session `sessions`, or no session.
 */
function started(replies: Reply[], ...sessions: SessionReply[]) {
  const shell = new StandInShell();
  shell.replies('GET /v1/capabilities', ...replies);
  shell.sessions(...(sessions.length === 0 ? [{ kind: 'none' as const }] : sessions));
  const { root } = draw(
    <Start>
      <Next />
    </Start>,
  );
  return { shell, root };
}

/** Fails unless the page shows the panel that says the server can't be reached, and nothing of the spinner. */
async function expectUnreachable(root: HTMLElement): Promise<void> {
  expect(await screen.findByRole('heading', { name: "Can't reach the server" })).toBeDefined();
  expect(screen.getByText('Check your connection, then try again.')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  await expectAccessible(root);
}

/** Fails unless the page shows the spinner of the start-up screen alone. */
function expectStarting(): void {
  expect(screen.getByRole('status', { name: 'Starting' })).toBeDefined();
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.queryByText('Email is on')).toBeNull();
}

test('startup_001_the_start_reads_the_capabilities_and_shows_the_spinner_until_the_read_ends', async () => {
  const { shell, root } = started([{ kind: 'waits' }]);

  await shell.sentTimes('send', 1);
  expect(shell.requestsOf('GET /v1/capabilities')).toEqual([{ operation: 'GET /v1/capabilities' }]);
  expectStarting();
  await expectAccessible(root);

  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));

  await screen.findByText('Email is on');
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
});

test('startup_001_the_start_asks_for_the_session_once_the_capabilities_are_read_and_shows_the_spinner_until_it_answers', async () => {
  const { shell, root } = started([{ kind: 'waits' }], { kind: 'waits' });
  await shell.sentTimes('send', 1);
  expect(shell.inputsOf('session')).toHaveLength(0);

  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));

  await shell.sentTimes('session', 1);
  expectStarting();
  await expectAccessible(root);

  await act(async () => shell.answerSessionWaiting(signedIn));

  await screen.findByText(`Signed in as ${USER}`);
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
});

test('startup_002_a_refusal_of_the_read_shows_the_panel_that_says_the_server_can_t_be_reached', async () => {
  const { shell, root } = started([{ kind: 'refusal', status: 500, code: 'request.internal_error' }]);

  await expectUnreachable(root);
  expect(screen.queryByText('Email is on')).toBeNull();
  expect(shell.inputsOf('session')).toHaveLength(0);
});

test('startup_002_a_refusal_of_another_status_shows_the_panel_too', async () => {
  const { root } = started([{ kind: 'refusal', status: 429, code: 'request.rate_limited', retry_after: 60 }]);

  await expectUnreachable(root);
});

test('startup_002_a_read_with_no_answer_shows_the_panel', async () => {
  const { root } = started([{ kind: 'no_answer' }]);

  await expectUnreachable(root);
});

test('startup_002_an_answer_that_the_copy_doesn_t_document_shows_the_panel', async () => {
  const { root } = started([{ kind: 'undocumented' }]);

  await expectUnreachable(root);
});

test('startup_002_a_read_of_the_session_that_failed_shows_the_panel', async () => {
  const { root } = started([read()], { kind: 'unread' });

  await expectUnreachable(root);
  expect(screen.queryByText('Email is on')).toBeNull();
});

test('startup_003_try_again_reads_the_capabilities_again_and_shows_the_spinner_until_the_read_ends', async () => {
  const { shell } = started([{ kind: 'no_answer' }, { kind: 'waits' }]);
  await screen.findByRole('heading', { name: "Can't reach the server" });

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  await shell.sentTimes('send', 2);
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
  expectStarting();

  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));

  await screen.findByText('Email is on');
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  expect(shell.inputsOf('session')).toHaveLength(1);
});

test('startup_003_a_try_again_that_fails_shows_the_panel_again_whose_button_reads_once_more', async () => {
  const { shell, root } = started([
    { kind: 'no_answer' },
    { kind: 'refusal', status: 503, code: 'request.unavailable' },
    read(),
  ]);
  await screen.findByRole('heading', { name: "Can't reach the server" });

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await shell.sentTimes('send', 2);
  await expectUnreachable(root);

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByText('Email is on');
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(3);
});

test('startup_003_try_again_after_the_read_of_the_session_failed_reads_the_session_alone', async () => {
  const { shell } = started([read()], { kind: 'unread' }, { kind: 'waits' });
  await screen.findByRole('heading', { name: "Can't reach the server" });

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  await shell.sentTimes('session', 2);
  expectStarting();
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(1);

  await act(async () => shell.answerSessionWaiting(signedIn));

  await screen.findByText(`Signed in as ${USER}`);
});

test('startup_004_what_the_start_draws_once_it_has_read_the_capabilities_reads_those_that_it_read', async () => {
  const { shell } = started([read({ ...capabilities, features: { email: false } })]);

  await screen.findByText('Email is off');
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  expect(screen.queryByRole('heading', { name: "Can't reach the server" })).toBeNull();
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(1));
});

test('startup_004_what_the_start_draws_reads_a_feature_that_is_on_where_the_read_gave_it_on', async () => {
  started([read()]);

  await screen.findByText('Email is on');
});

test('startup_004_what_the_start_draws_reads_the_session_that_the_api_answered', async () => {
  started([read()], signedIn);

  await screen.findByText(`Signed in as ${USER}`);
});

test('startup_004_what_the_start_draws_reads_no_session_where_the_shell_answered_none', async () => {
  started([read()], { kind: 'none' });

  await screen.findByText('Session: none');
});

test('startup_004_what_the_start_draws_reads_a_session_that_ended_where_the_shell_answered_so', async () => {
  started([read()], { kind: 'ended' });

  await screen.findByText('Session: ended');
});

test('startup_009_the_message_that_the_session_ended_ends_the_session_that_the_window_holds', async () => {
  const { shell } = started([read()], signedIn);
  await screen.findByText(`Signed in as ${USER}`);

  await act(async () => shell.send('session_ended', null));

  await screen.findByText('Session: ended');
  expect(screen.queryByText(`Signed in as ${USER}`)).toBeNull();
});

test('startup_009_a_message_while_the_window_asks_for_the_session_ends_the_session_that_it_answers', async () => {
  const { shell } = started([read()], { kind: 'waits' });
  await shell.sentTimes('session', 1);

  await act(async () => shell.send('session_ended', null));
  await act(async () => shell.answerSessionWaiting(signedIn));

  await screen.findByText('Session: ended');
  expect(screen.queryByText(`Signed in as ${USER}`)).toBeNull();
});

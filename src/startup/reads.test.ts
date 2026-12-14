import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { undraw } from '../../tests/window/draw';
import { removeStandInShell, type StandInShell, TRACE_ID } from '../../tests/window/shell';
import {
  capabilities,
  OWES_THE_PROOF,
  owingTheProof,
  read,
  signedIn,
  started,
  USER,
} from '../../tests/window/start';
import type { Frame } from '../contract';

afterEach(() => {
  // The start stops listening for the shell's messages as it goes, which needs the stand-in.
  undraw();
  removeStandInShell();
});

/** The frame `stream.opened` whose replay was cut short where `cut` holds. */
const opened = (cut: boolean): Frame => ({
  event: 'stream.opened',
  data: { truncated: cut, heartbeat_seconds: 25 },
  trace_id: TRACE_ID,
});

/** Lets what the window does by itself after a message come about, such as a read that it sends. */
async function settled(): Promise<void> {
  await act(() => new Promise((done) => setTimeout(done, 0)));
}

/** Has the stream's `stream.opened` say that its replay was cut short, and then {@link settled}. */
async function cutShortAndSettled(shell: StandInShell): Promise<void> {
  await act(() => shell.frame(opened(true)));
  await settled();
}

/** Has the shell say that a feature is off, and then {@link settled}. */
async function featureOffAndSettled(shell: StandInShell): Promise<void> {
  await act(() => shell.send('feature_disabled', null));
  await settled();
}

/** Draws the start, which reads the capabilities and then each session of `sessions`, and waits until it shows the first. */
async function holding(...sessions: Parameters<typeof started>[1][]) {
  const drawn = started([read()], ...sessions);
  await screen.findByText(`Signed in as ${USER}`);
  return drawn;
}

/**
 * Draws the start as {@link holding} does, with the sessions `signedIn` and then each of `sessions`,
 * has the stream's `stream.opened` say that its replay was cut short, and waits until the window has
 * asked for the session again.
 */
async function readingAgain(...sessions: Parameters<typeof started>[1][]) {
  const drawn = await holding(signedIn, ...sessions);
  await act(() => drawn.shell.frame(opened(true)));
  await drawn.shell.sentTimes('session', 2);
  return drawn;
}

test('startup_018_a_replay_cut_short_has_the_window_read_the_session_again', async () => {
  const { shell } = await holding(signedIn);

  await act(() => shell.frame(opened(true)));

  await shell.sentTimes('session', 2);
});

test('startup_019_a_read_again_holds_the_session_that_it_answered', async () => {
  const { shell } = await holding(signedIn, owingTheProof);

  await act(() => shell.frame(opened(true)));

  await screen.findByText(OWES_THE_PROOF);
  expect(shell.inputsOf('session')).toHaveLength(2);
});

test('startup_018_a_stream_opened_whose_replay_wasn_t_cut_short_reads_nothing', async () => {
  const { shell } = await holding(signedIn, owingTheProof);

  await act(() => shell.frame(opened(false)));
  await settled();

  expect(shell.inputsOf('session')).toHaveLength(1);
  expect(screen.queryByText(OWES_THE_PROOF)).toBeNull();
});

test('startup_018_a_replay_cut_short_while_the_window_holds_no_session_reads_nothing', async () => {
  const { shell } = started([read()], { kind: 'none' }, signedIn);
  await screen.findByText('Session: none');

  await cutShortAndSettled(shell);

  expect(shell.inputsOf('session')).toHaveLength(1);
  expect(screen.getByText('Session: none')).toBeDefined();
});

test('startup_018_a_replay_cut_short_while_the_window_holds_a_session_that_ended_reads_nothing', async () => {
  const { shell } = await holding(signedIn);
  await act(() => shell.send('session_ended', null));
  await screen.findByText('Session: ended');

  await cutShortAndSettled(shell);

  expect(shell.inputsOf('session')).toHaveLength(1);
  expect(screen.getByText('Session: ended')).toBeDefined();
});

test('startup_018_a_replay_cut_short_while_the_start_reads_the_capabilities_reads_nothing_more', async () => {
  const { shell } = started([{ kind: 'waits' }], signedIn, owingTheProof);
  await shell.sentTimes('send', 1);

  await act(() => shell.frame(opened(true)));
  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));
  await screen.findByText(`Signed in as ${USER}`);
  await settled();

  expect(shell.inputsOf('session')).toHaveLength(1);
});

test('startup_018_a_replay_cut_short_while_the_start_reads_the_session_reads_it_again_once_that_read_has_ended', async () => {
  const { shell } = started([read()], { kind: 'waits' }, owingTheProof);
  await shell.sentTimes('session', 1);

  await cutShortAndSettled(shell);
  expect(shell.inputsOf('session')).toHaveLength(1);
  await act(async () => shell.answerSessionWaiting(signedIn));

  await screen.findByText(OWES_THE_PROOF);
  expect(shell.inputsOf('session')).toHaveLength(2);
});

test('startup_018_a_replay_cut_short_while_the_start_reads_a_session_that_is_none_reads_nothing_more', async () => {
  const { shell } = started([read()], { kind: 'waits' }, signedIn);
  await shell.sentTimes('session', 1);

  await act(() => shell.frame(opened(true)));
  await act(async () => shell.answerSessionWaiting({ kind: 'none' }));
  await screen.findByText('Session: none');
  await settled();

  expect(shell.inputsOf('session')).toHaveLength(1);
});

test('startup_018_replays_cut_short_while_a_read_again_is_under_way_make_one_read_more', async () => {
  const { shell } = await readingAgain({ kind: 'waits' }, owingTheProof);

  await act(() => shell.frame(opened(true)));
  await cutShortAndSettled(shell);
  expect(shell.inputsOf('session')).toHaveLength(2);
  await act(async () => shell.answerSessionWaiting(signedIn));

  await screen.findByText(OWES_THE_PROOF);
  await settled();
  expect(shell.inputsOf('session')).toHaveLength(3);
});

test('startup_019_while_the_window_reads_the_session_again_the_screen_shows_what_it_holds_and_no_spinner', async () => {
  await readingAgain({ kind: 'waits' });

  expect(screen.getByText(`Signed in as ${USER}`)).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
});

test('startup_019_a_read_again_that_fails_keeps_the_session_that_the_window_holds', async () => {
  await readingAgain({ kind: 'unread' });
  await settled();

  expect(screen.getByText(`Signed in as ${USER}`)).toBeDefined();
  expect(screen.queryByRole('heading', { name: "Can't reach the server" })).toBeNull();
});

test('startup_019_a_read_again_that_answers_a_session_that_ended_or_none_holds_it', async () => {
  for (const answer of [{ kind: 'ended' as const }, { kind: 'none' as const }]) {
    const { shell } = await holding(signedIn, answer);

    await act(() => shell.frame(opened(true)));

    await screen.findByText(`Session: ${answer.kind}`);
    undraw();
    removeStandInShell();
  }
});

test('startup_009_a_message_while_the_window_reads_the_session_again_ends_the_session_that_it_answers', async () => {
  for (const answer of [signedIn, { kind: 'none' as const }]) {
    const { shell } = await readingAgain({ kind: 'waits' });

    await act(async () => shell.send('session_ended', null));
    await act(async () => shell.answerSessionWaiting(answer));
    await settled();

    expect(screen.getByText('Session: ended')).toBeDefined();
    expect(screen.queryByText(`Signed in as ${USER}`)).toBeNull();
    undraw();
    removeStandInShell();
  }
});

test('startup_021_the_message_that_the_account_owes_a_step_has_the_window_read_the_session_again', async () => {
  const { shell } = await holding(signedIn, owingTheProof);

  await act(() => shell.send('step_owed', null));

  await screen.findByText(OWES_THE_PROOF);
  expect(shell.inputsOf('session')).toHaveLength(2);
});

/** The answer of the capabilities whose feature `email` is off. */
const emailOff = () => read({ ...capabilities, features: { email: false } });

/** Draws the start, which gives the reads of the capabilities `replies`, and waits until it shows the first. */
async function holdingCapabilities(...replies: Parameters<typeof started>[0]) {
  const drawn = started(replies, signedIn);
  await screen.findByText('Email is on');
  return drawn;
}

test('startup_022_the_message_that_a_feature_is_off_has_the_window_read_the_capabilities_again_and_hold_them', async () => {
  const { shell } = await holdingCapabilities(read(), emailOff());

  await act(() => shell.send('feature_disabled', null));

  await screen.findByText('Email is off');
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
  expect(shell.inputsOf('session')).toHaveLength(1);
});

test('startup_022_messages_while_a_read_again_is_under_way_make_one_read_more', async () => {
  const { shell } = await readingCapabilitiesAgain({ kind: 'waits' }, emailOff());

  await act(() => shell.send('feature_disabled', null));
  await featureOffAndSettled(shell);
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));

  await screen.findByText('Email is off');
  await settled();
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(3);
});

test('startup_022_a_message_while_the_start_reads_has_the_window_read_the_capabilities_again_once_it_holds_them', async () => {
  const { shell } = started([{ kind: 'waits' }, emailOff()], signedIn);
  await shell.sentTimes('send', 1);

  await featureOffAndSettled(shell);
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(1);
  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));

  await screen.findByText('Email is off');
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
});

test('startup_022_a_message_after_the_start_failed_has_the_window_read_the_capabilities_again_once_it_holds_them', async () => {
  const { shell } = started([{ kind: 'no_answer' }, read(), emailOff()], signedIn);
  await screen.findByRole('heading', { name: "Can't reach the server" });

  await featureOffAndSettled(shell);
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(1);
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  await screen.findByText('Email is off');
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(3);
});

test('startup_022_while_the_window_reads_the_capabilities_again_the_screen_shows_what_it_holds_and_no_spinner', async () => {
  await readingCapabilitiesAgain({ kind: 'waits' });

  expect(screen.getByText('Email is on')).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
});

/**
 * Draws the start as {@link holdingCapabilities} does, with the replies `read()` and then each of
 * `replies`, has the shell say that a feature is off, and waits until the window has sent the read
 * again.
 */
async function readingCapabilitiesAgain(...replies: Parameters<typeof started>[0]) {
  const drawn = await holdingCapabilities(read(), ...replies);
  await act(() => drawn.shell.send('feature_disabled', null));
  await waitFor(() => expect(drawn.shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
  return drawn;
}

/**
 * Reads the capabilities again as {@link readingCapabilitiesAgain} does, with the reply `failed`,
 * and lets what the window does with that read's end come about.
 */
async function readAgainEndingWith(failed: Parameters<typeof started>[0][number]) {
  await readingCapabilitiesAgain(failed);
  await settled();
}

test('startup_022_a_read_again_that_fails_keeps_the_capabilities_that_the_window_holds', async () => {
  for (const failed of [
    { kind: 'no_answer' as const },
    { kind: 'refusal' as const, status: 500, code: 'request.internal_error' },
    // An answer that the copy doesn't document (TEST-04).
    { kind: 'undocumented' as const },
  ]) {
    await readAgainEndingWith(failed);

    expect(screen.getByText('Email is on')).toBeDefined();
    expect(screen.queryByRole('heading', { name: "Can't reach the server" })).toBeNull();
    undraw();
    removeStandInShell();
  }
});

test('startup_022_a_read_again_that_an_area_answered_keeps_the_capabilities_where_the_copy_documents_no_such_refusal_of_it', async () => {
  // The copy documents no refusal of the read of the capabilities that an area answers (UI-06),
  // so the stand-in gives one that the contract doesn't document (TEST-04).
  await readAgainEndingWith({ kind: 'answered', code: 'request.feature_disabled', checked: false });

  expect(screen.getByText('Email is on')).toBeDefined();
  expect(screen.queryByRole('heading', { name: "Can't reach the server" })).toBeNull();
});

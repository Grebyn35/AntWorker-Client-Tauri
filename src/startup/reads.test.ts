import { screen } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { undraw } from '../../tests/window/draw';
import { removeStandInShell } from '../../tests/window/shell';
import { OWES_THE_PROOF, owingTheProof, read, signedIn, started, USER } from '../../tests/window/start';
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
  trace_id: null,
});

/** Lets what the window does by itself after a message come about, such as a read that it sends. */
async function settled(): Promise<void> {
  await act(() => new Promise((done) => setTimeout(done, 0)));
}

/** Draws the start, which reads the capabilities and then each session of `sessions`, and waits until it shows the first. */
async function holding(...sessions: Parameters<typeof started>[1][]) {
  const drawn = started([read()], ...sessions);
  await screen.findByText(`Signed in as ${USER}`);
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

  await act(() => shell.frame(opened(true)));
  await settled();

  expect(shell.inputsOf('session')).toHaveLength(1);
  expect(screen.getByText('Session: none')).toBeDefined();
});

test('startup_018_a_replay_cut_short_while_the_window_holds_a_session_that_ended_reads_nothing', async () => {
  const { shell } = await holding(signedIn);
  await act(() => shell.send('session_ended', null));
  await screen.findByText('Session: ended');

  await act(() => shell.frame(opened(true)));
  await settled();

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

  await act(() => shell.frame(opened(true)));
  await settled();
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
  const { shell } = await holding(signedIn, { kind: 'waits' }, owingTheProof);
  await act(() => shell.frame(opened(true)));
  await shell.sentTimes('session', 2);

  await act(() => shell.frame(opened(true)));
  await act(() => shell.frame(opened(true)));
  await settled();
  expect(shell.inputsOf('session')).toHaveLength(2);
  await act(async () => shell.answerSessionWaiting(signedIn));

  await screen.findByText(OWES_THE_PROOF);
  await settled();
  expect(shell.inputsOf('session')).toHaveLength(3);
});

test('startup_019_while_the_window_reads_the_session_again_the_screen_shows_what_it_holds_and_no_spinner', async () => {
  const { shell } = await holding(signedIn, { kind: 'waits' });

  await act(() => shell.frame(opened(true)));
  await shell.sentTimes('session', 2);

  expect(screen.getByText(`Signed in as ${USER}`)).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
});

test('startup_019_a_read_again_that_fails_keeps_the_session_that_the_window_holds', async () => {
  const { shell } = await holding(signedIn, { kind: 'unread' });

  await act(() => shell.frame(opened(true)));
  await shell.sentTimes('session', 2);
  await settled();

  expect(screen.getByText(`Signed in as ${USER}`)).toBeDefined();
  expect(screen.queryByRole('heading', { name: "Can't reach the server" })).toBeNull();
});

test('startup_019_a_read_again_that_answers_a_session_that_ended_holds_it', async () => {
  const { shell } = await holding(signedIn, { kind: 'ended' });

  await act(() => shell.frame(opened(true)));

  await screen.findByText('Session: ended');
});

test('startup_009_a_message_while_the_window_reads_the_session_again_ends_the_session_that_it_answers', async () => {
  const { shell } = await holding(signedIn, { kind: 'waits' });
  await act(() => shell.frame(opened(true)));
  await shell.sentTimes('session', 2);

  await act(async () => shell.send('session_ended', null));
  await act(async () => shell.answerSessionWaiting(signedIn));
  await settled();

  expect(screen.getByText('Session: ended')).toBeDefined();
  expect(screen.queryByText(`Signed in as ${USER}`)).toBeNull();
});

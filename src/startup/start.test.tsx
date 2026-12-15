import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { undraw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { removeStandInShell, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import {
  aSession,
  capabilities,
  Next,
  OWES_THE_PROOF,
  OWES_THE_SECOND_FACTOR,
  read,
  signedIn,
  started,
  startedOn,
  startedOnPrepared,
  USER,
} from '../../tests/window/start';
import { useHoldSession } from './index';

afterEach(() => {
  // The start stops listening for the shell's message as it goes, which needs the stand-in.
  undraw();
  removeStandInShell();
});

/**
 * Fails unless the page shows the panel that says the server can't be reached, whose heading and line
 * a screen reader hears as an alert, and nothing of the spinner.
 */
async function expectUnreachable(root: HTMLElement): Promise<void> {
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByRole('heading', { name: "Can't reach the server" })).toBeDefined();
  expect(within(alert).getByText('Check your connection, then try again.')).toBeDefined();
  expect(within(alert).queryByRole('button')).toBeNull();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeDefined();
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  await expectAccessible(root);
}

/** Presses Try again once the page shows the panel that says the server can't be reached. */
async function tryAgainOnThePanel(): Promise<void> {
  await screen.findByRole('heading', { name: "Can't reach the server" });
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
}

/**
 * Gives the oldest read of the capabilities that waits for its reply the answer of {@link read},
 * and fails unless the page then shows that the feature `email` is on, which the start draws once
 * its reads have succeeded, and no spinner.
 */
async function capabilitiesRead(shell: StandInShell): Promise<void> {
  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));
  await screen.findByText('Email is on');
  expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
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

  await capabilitiesRead(shell);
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

test('startup_001_the_start_asks_for_no_session_where_the_read_of_the_capabilities_fails', async () => {
  const { shell } = started([{ kind: 'no_answer' }]);

  // The panel shows once the read has ended, which is where the start asks for the session after a
  // read that succeeds.
  await screen.findByRole('heading', { name: "Can't reach the server" });

  expect(shell.inputsOf('session')).toHaveLength(0);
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

test('startup_002_a_read_that_an_area_answered_shows_the_panel_where_the_copy_documents_no_such_refusal_of_it', async () => {
  // The copy documents no refusal of the read of the capabilities that an area answers (UI-06),
  // so the stand-in gives one that the contract doesn't document (TEST-04).
  const { root } = started([{ kind: 'answered', code: 'request.feature_disabled', checked: false }]);

  await expectUnreachable(root);
});

test('startup_002_a_read_of_the_session_that_failed_shows_the_panel', async () => {
  const { root } = started([read()], { kind: 'unread' });

  await expectUnreachable(root);
  expect(screen.queryByText('Email is on')).toBeNull();
});

test('startup_003_try_again_reads_the_capabilities_again_showing_the_spinner_and_asks_for_the_session_once_they_answer', async () => {
  const { shell } = started([{ kind: 'no_answer' }, { kind: 'waits' }]);

  await tryAgainOnThePanel();

  await shell.sentTimes('send', 2);
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
  expect(shell.inputsOf('session')).toHaveLength(0);
  expectStarting();

  await capabilitiesRead(shell);
  expect(shell.inputsOf('session')).toHaveLength(1);
});

test('startup_003_a_try_again_that_fails_shows_the_panel_again_whose_button_reads_once_more', async () => {
  const { shell, root } = started([
    { kind: 'no_answer' },
    { kind: 'refusal', status: 503, code: 'request.unavailable' },
    read(),
  ]);

  await tryAgainOnThePanel();
  await shell.sentTimes('send', 2);
  await expectUnreachable(root);

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByText('Email is on');
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(3);
});

test('startup_003_try_again_after_the_read_of_the_session_failed_reads_the_session_alone', async () => {
  const { shell } = started([read()], { kind: 'unread' }, { kind: 'waits' });

  await tryAgainOnThePanel();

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
  expect(screen.queryByText(OWES_THE_PROOF)).toBeNull();
  expect(screen.queryByText(OWES_THE_SECOND_FACTOR)).toBeNull();
});

test('startup_004_what_the_start_draws_reads_the_steps_that_the_session_s_account_owes', async () => {
  const owingBoth = {
    ...aSession,
    email_to_verify: 'owner@example.com',
    email_verification_required: true,
    second_factor_setup_required: true,
  };

  started([read()], { kind: 'signed_in', session: owingBoth });

  await screen.findByText(`Signed in as ${USER}`);
  expect(screen.getByText(OWES_THE_PROOF)).toBeDefined();
  expect(screen.getByText(OWES_THE_SECOND_FACTOR)).toBeDefined();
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
  for (const answer of [signedIn, { kind: 'none' as const }]) {
    const { shell } = started([read()], { kind: 'waits' });
    await shell.sentTimes('session', 1);

    await act(async () => shell.send('session_ended', null));
    await act(async () => shell.answerSessionWaiting(answer));

    await screen.findByText('Session: ended');
    expect(screen.queryByText(`Signed in as ${USER}`)).toBeNull();
    undraw();
    removeStandInShell();
  }
});

/**
 * What the start draws once it has read, as `Next` shows it, with a button that holds the session
 * of {@link aSession} with its account owing the proof of its email address, as a sign-in's answer
 * gives it.
 */
function HoldOnPress() {
  const hold = useHoldSession();
  return (
    <>
      <Next />
      <button
        type="button"
        onClick={() =>
          hold({ ...aSession, email_to_verify: 'owner@example.com', email_verification_required: true })
        }
      >
        Hold the answered session
      </button>
    </>
  );
}

test('startup_024_a_session_that_an_answer_gave_is_the_one_that_the_window_holds_in_place_of_none_or_one_that_ended', async () => {
  for (const held of [{ kind: 'none' as const }, { kind: 'ended' as const }]) {
    startedOn(shellTakingLines(), [read()], [held], <HoldOnPress />);
    await screen.findByText(`Session: ${held.kind}`);

    await userEvent.click(screen.getByRole('button', { name: 'Hold the answered session' }));

    expect(screen.getByText(`Signed in as ${USER}`)).toBeDefined();
    expect(screen.getByText(OWES_THE_PROOF)).toBeDefined();
    undraw();
    removeStandInShell();
  }
});

/** The shell's messages that the start listens for, in the order in which it asks to listen for them. */
const MESSAGES = ['session_ended', 'frame', 'step_owed', 'feature_disabled'];

/**
 * Waits until the window has stopped listening for as many messages as {@link MESSAGES} holds, and
 * fails unless it stopped listening for each of them, in their order, and the log got no line.
 */
async function expectEachStoppedWithNoLine(shell: StandInShell): Promise<void> {
  // The stops' answers, and a line that the end of a stop would write, come before `waitFor` hands
  // back: `asyncWrapper` in `tests/window/draw.ts` runs a turn of the event loop after it.
  await waitFor(() => expect(shell.stopped).toHaveLength(MESSAGES.length));
  expect(shell.stopped).toEqual(MESSAGES);
  expect(shell.inputsOf('log')).toEqual([]);
}

test('startup_023_a_message_that_the_window_can_t_listen_for_is_a_line_of_the_log_and_the_start_reads_all_the_same', async () => {
  const { shell } = startedOnPrepared((stand) => stand.refuse('plugin:event|listen'), [read()]);

  await screen.findByText('Email is on');
  await shell.sentTimes('log', MESSAGES.length);
  expect(shell.inputsOf('log')).toEqual(
    MESSAGES.map((message) => ({
      line: { level: 'error', event: 'message.unheard', values: { message } },
    })),
  );
});

test('startup_023_once_the_start_is_undrawn_it_stops_listening_for_each_message_and_the_log_gets_no_line', async () => {
  const { shell } = started([read()]);
  await screen.findByText('Email is on');

  undraw();

  await expectEachStoppedWithNoLine(shell);
});

test('startup_023_a_start_undrawn_before_its_listens_settle_stops_listening_for_each_message_once_they_settle', async () => {
  const { shell } = startedOnPrepared((stand) => stand.holdListens(), [read()]);

  // The start is undrawn while the stand-in holds the answers of its listens, which settle once it
  // gives them.
  undraw();
  shell.releaseListens();

  await expectEachStoppedWithNoLine(shell);
});

test('startup_023_a_message_that_the_start_can_t_stop_listening_for_once_it_is_undrawn_is_a_line_of_the_log', async () => {
  const { shell } = started([read()]);
  await screen.findByText('Email is on');
  shell.refuse('plugin:event|unlisten');

  undraw();

  await shell.sentTimes('log', MESSAGES.length);
  expect(shell.inputsOf('log')).toEqual(
    MESSAGES.map((message) => ({
      line: { level: 'error', event: 'message.unstopped', values: { message } },
    })),
  );
});

import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, useCallback, useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import { undraw } from '../../tests/window/draw';
import {
  type Reply,
  removeStandInShell,
  type SessionReply,
  shellTakingLines,
  TRACE_ID,
} from '../../tests/window/shell';
import {
  aSession,
  capabilities,
  Next,
  OWES_THE_PROOF,
  owingTheProof,
  read,
  signedIn,
  startedOn,
  USER,
} from '../../tests/window/start';
import type { Frame, Session } from '../contract';
import {
  type ReadAgainEnd,
  useFrames,
  useHoldSession,
  useReadCapabilitiesAgain,
  useReadSessionAgain,
} from './index';

afterEach(() => {
  // The start stops listening for the shell's messages as it goes, which needs the stand-in.
  undraw();
  removeStandInShell();
});

/** The session of {@link aSession} whose account owes the setup of a second factor. */
const owingTheSecondFactor: Session = { ...aSession, second_factor_setup_required: true };

/** The answer of the capabilities whose feature `email` is off. */
const emailOff = () => read({ ...capabilities, features: { email: false } });

/**
 * What the start draws once it has read, as `Next` shows it, with a button that gives the window
 * each of `sessions`, a session or none, by `useHoldSession`, one that asks it to read the session
 * again, by `useReadSessionAgain`, one that asks it so with a function, which shows each end that
 * it is called with, in the order of the calls, or `none`, and one that asks it to read the
 * capabilities again, by `useReadCapabilitiesAgain`.
 */
function Giving({ sessions }: { readonly sessions: readonly (Session | null)[] }) {
  const hold = useHoldSession();
  const readAgain = useReadSessionAgain();
  const readCapabilitiesAgain = useReadCapabilitiesAgain();
  const [ends, setEnds] = useState<readonly ReadAgainEnd[]>([]);
  return (
    <>
      <Next />
      {sessions.map((session, at) => (
        <button key={String(at)} type="button" onClick={() => hold(session)}>
          {`Give ${at}`}
        </button>
      ))}
      <button type="button" onClick={() => readAgain()}>
        Read the session again
      </button>
      <button type="button" onClick={() => readCapabilitiesAgain()}>
        Read the capabilities again
      </button>
      <button type="button" onClick={() => readAgain((end) => setEnds((before) => [...before, end]))}>
        Read the session again and wait
      </button>
      <p>{`Ends: ${ends.length === 0 ? 'none' : ends.join(', ')}`}</p>
    </>
  );
}

/** Presses the button that asks the window to read the session again with a function. */
async function readAndWait(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Read the session again and wait' }));
}

/**
 * Draws the start, which reads the capabilities `replies` and then each session of `reads`, with
 * {@link Giving} of `sessions`, and waits until the window holds what the start read.
 */
async function givingOn(replies: Reply[], reads: SessionReply[], sessions: readonly (Session | null)[]) {
  const drawn = startedOn(shellTakingLines(), replies, reads, <Giving sessions={sessions} />);
  await screen.findByRole('button', { name: 'Read the session again' });
  return drawn;
}

/** Presses the button that gives the window the `at`th of the sessions. */
async function give(at: number): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: `Give ${at}` }));
}

/** Lets what the window does by itself after a press come about, such as a read that it sends. */
async function settled(): Promise<void> {
  await act(() => new Promise((done) => setTimeout(done, 0)));
}

test('startup_024_no_session_given_is_held_in_place_of_the_session_that_the_api_answered', async () => {
  await givingOn([read()], [signedIn], [null]);

  await give(0);

  expect(screen.getByText('Session: none')).toBeDefined();
  expect(screen.queryByText(`Signed in as ${USER}`)).toBeNull();
});

test('startup_024_a_read_again_under_way_when_an_area_gives_a_session_or_none_holds_nothing_once_it_ends', async () => {
  for (const [given, shows] of [
    [null, 'Session: none'],
    [owingTheProof.session, OWES_THE_PROOF],
  ] as const) {
    const { shell } = await givingOn([read()], [signedIn, { kind: 'waits' }], [given]);
    await act(() =>
      shell.frame({
        event: 'stream.opened',
        data: { truncated: true, heartbeat_seconds: 25 },
        trace_id: TRACE_ID,
      }),
    );
    await shell.sentTimes('session', 2);

    await give(0);
    await act(async () => shell.answerSessionWaiting({ kind: 'ended' }));
    await settled();

    expect(screen.getByText(shows)).toBeDefined();
    expect(screen.queryByText('Session: ended')).toBeNull();
    undraw();
    removeStandInShell();
  }
});

test('startup_009_the_message_that_the_session_ended_while_the_window_holds_no_session_changes_nothing', async () => {
  const { shell } = await givingOn([read()], [{ kind: 'none' }], []);

  await act(async () => shell.send('session_ended', null));
  await settled();

  expect(screen.getByText('Session: none')).toBeDefined();
});

test('startup_026_a_session_given_that_owes_no_step_where_the_one_held_owed_one_has_the_window_read_the_session_again', async () => {
  for (const owing of [owingTheProof.session, owingTheSecondFactor]) {
    const { shell } = await givingOn([read()], [{ kind: 'signed_in', session: owing }, signedIn], [aSession]);

    await give(0);

    await shell.sentTimes('session', 2);
    undraw();
    removeStandInShell();
  }
});

test('startup_026_a_session_given_that_owes_a_step_or_after_one_that_owed_none_reads_nothing', async () => {
  for (const [held, given] of [
    [signedIn.session, aSession],
    [owingTheProof.session, owingTheProof.session],
    [owingTheProof.session, owingTheSecondFactor],
  ] as const) {
    const { shell } = await givingOn([read()], [{ kind: 'signed_in', session: held }], [given]);

    await give(0);
    await settled();

    expect(shell.inputsOf('session')).toHaveLength(1);
    undraw();
    removeStandInShell();
  }
});

test('startup_027_an_area_s_ask_has_the_window_read_the_session_again_and_hold_what_it_answers', async () => {
  const { shell } = await givingOn([read()], [owingTheProof, signedIn], []);
  expect(screen.getByText(OWES_THE_PROOF)).toBeDefined();

  await userEvent.click(screen.getByRole('button', { name: 'Read the session again' }));

  await shell.sentTimes('session', 2);
  await settled();
  expect(screen.queryByText(OWES_THE_PROOF)).toBeNull();
  expect(screen.getByText(`Signed in as ${USER}`)).toBeDefined();
});

test('startup_027_an_ask_s_function_is_called_with_read_once_the_read_has_ended', async () => {
  const { shell } = await givingOn([read()], [owingTheProof, { kind: 'waits' }], []);

  await readAndWait();
  await shell.sentTimes('session', 2);
  await settled();
  expect(screen.getByText('Ends: none')).toBeDefined();
  await act(async () => shell.answerSessionWaiting(signedIn));

  expect(screen.getByText('Ends: read')).toBeDefined();
  expect(screen.queryByText(OWES_THE_PROOF)).toBeNull();
});

test('startup_027_an_ask_s_function_is_called_with_unread_where_the_read_fails', async () => {
  const { shell } = await givingOn([read()], [owingTheProof, { kind: 'unread' }], []);

  await readAndWait();
  await shell.sentTimes('session', 2);
  await settled();

  expect(screen.getByText('Ends: unread')).toBeDefined();
  expect(screen.getByText(OWES_THE_PROOF)).toBeDefined();
});

test('startup_027_an_ask_while_a_read_is_under_way_is_called_once_the_read_after_it_has_ended', async () => {
  const { shell } = await givingOn([read()], [owingTheProof, { kind: 'waits' }, { kind: 'waits' }], []);
  await userEvent.click(screen.getByRole('button', { name: 'Read the session again' }));
  await shell.sentTimes('session', 2);

  await readAndWait();
  await act(async () => shell.answerSessionWaiting({ kind: 'unread' }));
  await shell.sentTimes('session', 3);
  await settled();
  expect(screen.getByText('Ends: none')).toBeDefined();
  await act(async () => shell.answerSessionWaiting(signedIn));

  expect(screen.getByText('Ends: read')).toBeDefined();
});

test('startup_027_an_ask_where_the_window_holds_no_session_that_the_api_answered_reads_nothing_and_is_called_with_read', async () => {
  const { shell } = await givingOn([read()], [owingTheProof], [null]);
  await give(0);

  await readAndWait();
  await settled();

  expect(screen.getByText('Ends: read')).toBeDefined();
  expect(shell.inputsOf('session')).toHaveLength(1);
});

test('startup_028_a_session_read_that_owes_the_proof_while_email_is_off_has_the_window_read_the_capabilities_again', async () => {
  const { shell } = await givingOn([emailOff(), read()], [owingTheProof], []);

  await screen.findByText('Email is on');
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
});

test('startup_028_a_session_read_again_that_owes_the_proof_while_email_is_off_has_the_window_read_the_capabilities_again', async () => {
  const { shell } = await givingOn([emailOff(), read()], [signedIn, owingTheProof], []);
  await screen.findByText('Email is off');

  await userEvent.click(screen.getByRole('button', { name: 'Read the session again' }));

  await screen.findByText('Email is on');
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
});

test('startup_028_a_session_given_that_owes_the_proof_while_email_is_off_has_the_window_read_the_capabilities_again', async () => {
  const { shell } = await givingOn([emailOff(), read()], [{ kind: 'none' }], [owingTheProof.session]);
  await screen.findByText('Email is off');

  await give(0);

  await screen.findByText('Email is on');
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
});

test('startup_028_a_session_that_owes_no_proof_or_one_while_email_is_on_reads_no_capabilities_again', async () => {
  for (const [replies, reads] of [
    [[emailOff()], [signedIn]],
    [[read()], [owingTheProof]],
  ] as const) {
    const { shell } = await givingOn([...replies], [...reads], []);
    await settled();

    expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(1);
    undraw();
    removeStandInShell();
  }
});

test('startup_029_an_area_s_ask_has_the_window_read_the_capabilities_again_and_hold_them', async () => {
  const { shell } = await givingOn([read(), emailOff()], [signedIn], []);
  expect(screen.getByText('Email is on')).toBeDefined();

  await userEvent.click(screen.getByRole('button', { name: 'Read the capabilities again' }));

  expect(await screen.findByText('Email is off')).toBeDefined();
  expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2);
  expect(shell.inputsOf('session')).toHaveLength(1);
});

/** What asks for the frames `terms.accepted`, and gives `took` the version of each that it takes. */
function AskingForFrames({ took }: { readonly took: (version: string) => void }) {
  useFrames(
    'terms.accepted',
    useCallback(
      (frame: Frame) => {
        if (frame.event === 'terms.accepted') {
          took(frame.data.version);
        }
      },
      [took],
    ),
  );
  return <p>Asking</p>;
}

/** What the start draws once it has read: {@link AskingForFrames} until `Stop asking` is pressed. */
function Asking({ took }: { readonly took: (version: string) => void }) {
  const [asking, setAsking] = useState(true);
  return (
    <>
      {asking ? <AskingForFrames took={took} /> : <p>Not asking</p>}
      <button type="button" onClick={() => setAsking(false)}>
        Stop asking
      </button>
    </>
  );
}

/** A frame `terms.accepted` of `version`. */
const accepted = (version: string) =>
  ({
    event: 'terms.accepted',
    data: { version },
    trace_id: null,
    id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  }) as const;

test('startup_030_an_area_gets_each_frame_of_the_name_that_it_asked_for_in_order_while_it_is_drawn_and_no_other', async () => {
  const taken: string[] = [];
  const took = (version: string) => taken.push(version);
  const { shell } = startedOn(shellTakingLines(), [read()], [signedIn], <Asking took={took} />);
  await screen.findByText('Asking');

  await act(() => shell.frame(accepted('2026-11-01')));
  await act(() =>
    shell.frame({
      event: 'stream.opened',
      data: { truncated: false, heartbeat_seconds: 25 },
      trace_id: TRACE_ID,
    }),
  );
  await act(() => shell.frame(accepted('2026-12-01')));

  expect(taken).toEqual(['2026-11-01', '2026-12-01']);
  await userEvent.click(screen.getByRole('button', { name: 'Stop asking' }));
  await screen.findByText('Not asking');
  await act(() => shell.frame(accepted('2027-01-01')));
  expect(taken).toEqual(['2026-11-01', '2026-12-01']);
});

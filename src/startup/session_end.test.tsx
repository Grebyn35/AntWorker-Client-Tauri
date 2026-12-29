import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { type SessionReply, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import {
  aSession,
  Next,
  newSession,
  OWES_THE_SECOND_FACTOR,
  opened,
  owingTheSetup,
  read,
  signedIn,
  startedOn,
} from '../../tests/window/start';
import type { Session } from '../contract';
import { useHoldSession, useUntilSessionEnds } from './index';

/** The functions that the areas of the test gave the window, by their number, in the order in which it called them. */
let called: number[] = [];

/** What the area of a test does with an answer that comes later, as it was last drawn before the press of `Send`. */
let later: {
  readonly hold: (session: Session | null) => void;
  readonly untilSessionEnds: (end: () => void) => void;
};

/** What an area draws that asks to be told of the session's end, twice, that gives the window a session, or none, and that waits for an answer. */
function Asking({ given }: { readonly given: Session | null }) {
  const hold = useHoldSession();
  const untilSessionEnds = useUntilSessionEnds();
  const ask = () => {
    for (const number of [1, 2]) {
      untilSessionEnds(() => called.push(number));
    }
  };
  return (
    <>
      <Next />
      <button type="button" onClick={ask}>
        Ask
      </button>
      <button type="button" onClick={() => hold(given)}>
        Give
      </button>
      <button type="button" onClick={() => hold(null)}>
        Give none
      </button>
      <button
        type="button"
        onClick={() => {
          later = { hold, untilSessionEnds };
        }}
      >
        Send
      </button>
    </>
  );
}

const presses = (name: string): Promise<void> => userEvent.click(screen.getByRole('button', { name }));

const sessionEnds = (shell: StandInShell) => act(async () => shell.send('session_ended', null));

/** Draws the start of a window whose reads of the session give `reads`, in turn, of which an area asked to be told of its end. */
async function asked(reads: SessionReply[], given: Session | null = null): Promise<StandInShell> {
  called = [];
  const { shell } = startedOn(shellTakingLines(), [read()], reads, <Asking given={given} />);
  await screen.findByRole('button', { name: 'Ask' });
  await presses('Ask');
  await settled();
  expect(called).toEqual([]);
  return shell;
}

test('startup_035_each_function_is_called_once_as_the_session_ends_or_is_given_up', async () => {
  for (const ends of [
    sessionEnds,
    () => presses('Give'),
    // A read of the session again finds that it has ended.
    async (shell: StandInShell) => {
      await act(() => shell.frame(opened(true)));
      await settled();
    },
  ]) {
    const shell = await asked([signedIn, { kind: 'ended' }]);

    await ends(shell);

    expect(called).toEqual([1, 2]);
    await presses('Give');
    expect(called).toEqual([1, 2]);
    undrawAndRemoveStandInShell();
  }
});

/** Another person's session, which began after that of {@link aSession}. */
const next: Session = { ...newSession, user_id: '9f8e7d6c-5b4a-4392-8170-6f5e4d3c2b1a' };

/** What can become of the session under a request that the API answers later, each with what the window shows then. */
const MEANWHILE = [
  [sessionEnds, 'Session: ended'],
  [() => presses('Give none'), 'Session: none'],
  [
    async (shell: StandInShell) => {
      await sessionEnds(shell);
      await presses('Give');
    },
    `Signed in as ${next.user_id}`,
  ],
] as const;

test('startup_036_an_answer_of_a_session_that_the_window_holds_no_more_changes_nothing', async () => {
  for (const [ends, shows] of MEANWHILE) {
    const shell = await asked([signedIn], next);
    await presses('Send');
    await ends(shell);
    expect(screen.getByText(shows)).toBeDefined();

    await act(async () => later.hold(aSession));
    await settled();

    expect(screen.getByText(shows)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('startup_036_a_late_sign_out_leaves_the_next_session_and_takes_the_place_of_one_that_ended', async () => {
  for (const [[ends], shows] of [
    [MEANWHILE[0], 'Session: none'],
    [MEANWHILE[2], `Signed in as ${next.user_id}`],
  ] as const) {
    const shell = await asked([signedIn], next);
    await presses('Send');
    await ends(shell);

    await act(async () => later.hold(null));

    expect(screen.getByText(shows)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('startup_036_an_answer_is_of_the_session_held_whatever_the_case_of_the_letters_of_its_id', async () => {
  const inCapitals = { kind: 'signed_in', session: { ...aSession, id: aSession.id.toUpperCase() } } as const;
  for (const [first, second] of [
    [signedIn, inCapitals],
    [inCapitals, signedIn],
  ] as const) {
    const shell = await asked([first, second]);
    await presses('Send');
    await act(() => shell.frame(opened(true)));
    await shell.sentTimes('session', 2);
    await settled();

    await act(async () => later.hold(owingTheSetup.session));

    expect(screen.getByText(OWES_THE_SECOND_FACTOR)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('startup_035_a_function_for_the_end_of_a_session_that_the_window_holds_no_more_is_called_at_once_and_never_again', async () => {
  for (const [ends] of MEANWHILE) {
    const shell = await asked([signedIn], next);
    await presses('Send');
    await ends(shell);
    called = [];

    await act(async () => later.untilSessionEnds(() => called.push(3)));
    expect(called).toEqual([3]);

    await presses('Give');
    await sessionEnds(shell);
    expect(called).toEqual([3]);
    undrawAndRemoveStandInShell();
  }
});

test('startup_035_a_part_that_stays_drawn_into_the_next_session_gives_a_function_for_the_end_of_that_one', async () => {
  const shell = await asked([signedIn], next);
  await sessionEnds(shell);
  await presses('Give');
  called = [];

  await presses('Ask');
  expect(called).toEqual([]);

  await sessionEnds(shell);
  expect(called).toEqual([1, 2]);
});

test('startup_035_a_function_that_a_part_gives_which_was_drawn_while_no_session_was_held_is_called_at_once', async () => {
  const shell = await asked([signedIn]);
  await sessionEnds(shell);
  called = [];

  await presses('Ask');

  expect(called).toEqual([1, 2]);
});

test('startup_035_a_session_that_takes_the_place_of_another_has_the_window_call_none', async () => {
  const shell = await asked([signedIn], owingTheSetup.session);

  await presses('Give');
  await settled();
  expect(called).toEqual([]);

  await sessionEnds(shell);
  expect(called).toEqual([1, 2]);
});

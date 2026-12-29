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
  opened,
  owingTheSetup,
  read,
  signedIn,
  startedOn,
  USER,
} from '../../tests/window/start';
import type { Session } from '../contract';
import { useHoldSession, useUntilSessionEnds } from './index';

/** The functions that the areas of the test gave the window, by their number, in the order in which it called them. */
let called: number[] = [];

/** What an area draws that asks to be told of the session's end, twice, and that gives the window a session, or none. */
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
    </>
  );
}

const presses = (name: string): Promise<void> => userEvent.click(screen.getByRole('button', { name }));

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
    (shell: StandInShell) => act(async () => shell.send('session_ended', null)),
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

test('startup_035_a_function_that_is_given_where_no_session_is_held_is_called_at_once', async () => {
  const shell = await asked([signedIn]);
  await act(async () => shell.send('session_ended', null));
  called = [];

  await presses('Ask');

  expect(called).toEqual([1, 2]);
});

test('startup_024_a_session_that_an_answer_gives_once_it_has_ended_or_was_given_up_changes_nothing', async () => {
  const Id = aSession.id;
  for (const [end, shows] of [
    [(shell: StandInShell) => shell.send('session_ended', null), 'Session: ended'],
    [() => screen.getByRole('button', { name: 'Give none' }).click(), 'Session: none'],
  ] as const) {
    // The IDs of the two answers are the one session's.
    const shell = await asked([signedIn], { ...aSession, id: Id.toUpperCase() });
    await act(async () => end(shell));
    expect(screen.getByText(shows)).toBeDefined();

    await presses('Give');
    await settled();

    expect(screen.getByText(shows)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('startup_024_a_session_of_another_id_is_held_once_one_has_ended', async () => {
  const shell = await asked([signedIn], newSession);
  await act(async () => shell.send('session_ended', null));

  await presses('Give');

  expect(screen.getByText(`Signed in as ${USER}`)).toBeDefined();
});

test('startup_035_a_session_that_takes_the_place_of_another_has_the_window_call_none', async () => {
  const shell = await asked([signedIn], owingTheSetup.session);

  await presses('Give');
  await settled();
  expect(called).toEqual([]);

  await act(async () => shell.send('session_ended', null));
  expect(called).toEqual([1, 2]);
});

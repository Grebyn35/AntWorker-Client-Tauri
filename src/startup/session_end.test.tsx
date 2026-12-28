import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { type SessionReply, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { Next, opened, owingTheSetup, read, signedIn, startedOn } from '../../tests/window/start';
import type { Session } from '../contract';
import { useHoldSession, useUntilSessionEnds } from './index';

/** How many times the window called the function that the area of the test gave it. */
let calls = 0;

/** What an area draws that asks to be told of the session's end, and that gives the window a session, or none. */
function Asking({ given }: { readonly given: Session | null }) {
  const hold = useHoldSession();
  const untilSessionEnds = useUntilSessionEnds();
  const ask = () =>
    untilSessionEnds(() => {
      calls += 1;
    });
  return (
    <>
      <Next />
      <button type="button" onClick={ask}>
        Ask
      </button>
      <button type="button" onClick={() => hold(given)}>
        Give
      </button>
    </>
  );
}

const presses = (name: string): Promise<void> => userEvent.click(screen.getByRole('button', { name }));

/** Draws the start of a window whose reads of the session give `reads`, in turn, of which an area asked to be told of its end. */
async function asked(reads: SessionReply[], given: Session | null = null): Promise<StandInShell> {
  calls = 0;
  const { shell } = startedOn(shellTakingLines(), [read()], reads, <Asking given={given} />);
  await screen.findByRole('button', { name: 'Ask' });
  await presses('Ask');
  await settled();
  expect(calls).toBe(0);
  return shell;
}

test('startup_035_the_area_is_told_once_as_the_session_ends_or_is_given_up', async () => {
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

    expect(calls).toBe(1);
    await presses('Give');
    expect(calls).toBe(1);
    undrawAndRemoveStandInShell();
  }
});

test('startup_035_a_session_that_takes_the_place_of_another_tells_the_area_nothing', async () => {
  const shell = await asked([signedIn], owingTheSetup.session);

  await presses('Give');
  await settled();
  expect(calls).toBe(0);

  await act(async () => shell.send('session_ended', null));
  expect(calls).toBe(1);
});

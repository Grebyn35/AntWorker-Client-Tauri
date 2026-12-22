import { screen, waitFor } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { draw, settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { pressByKey } from '../../tests/window/page';
import { type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { answerTheStart, Next, read, started } from '../../tests/window/start';
import { ThrowsAsDrawn, ThrowsInAnEffect, throwingOnPurpose } from '../../tests/window/throws';
import { CaughtScreens } from '../shell';
import { Start } from './index';

beforeEach(throwingOnPurpose);
afterEach(undrawAndRemoveStandInShell);

/** The line `window.drawn`, as the window sends it. */
const DRAWN = { line: { level: 'info', event: 'window.drawn', values: {} } };

/** Waits until a timer that was set before this call has run. */
function aTurn(): Promise<void> {
  return act(async () => {
    await new Promise((resolve) => setTimeout(resolve));
  });
}

test('startup_033_once_the_reads_have_ended_and_what_shows_then_is_drawn_the_log_says_so', async () => {
  const { shell } = started([{ kind: 'waits' }]);
  await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(1));
  await aTurn();
  expect(shell.inputsOf('log')).toEqual([]);

  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));

  await screen.findByText('Email is on');
  await waitFor(() => expect(shell.inputsOf('log')).toEqual([DRAWN]));
});

test('startup_033_the_panel_that_the_server_cant_be_reached_has_it_said_once_and_not_again_after_try_again', async () => {
  const { shell } = started([{ kind: 'no_answer' }, read()]);
  const again = await screen.findByRole('button', { name: 'Try again' });
  await waitFor(() => expect(shell.inputsOf('log')).toEqual([DRAWN]));

  await pressByKey(again);
  await screen.findByText('Email is on');
  await aTurn();

  expect(shell.inputsOf('log')).toEqual([DRAWN]);
});

test('startup_033_where_what_shows_then_throws_the_log_doesnt_say_so', async () => {
  for (const thrower of [<ThrowsAsDrawn key="drawn" />, <ThrowsInAnEffect key="effect" />]) {
    const shell: StandInShell = shellTakingLines();
    answerTheStart(shell, [read()], []);
    draw(
      <CaughtScreens>
        <Start>
          <Next />
          {thrower}
        </Start>
      </CaughtScreens>,
    );

    await screen.findByRole('heading', { name: 'Something went wrong' });
    await settled();
    await aTurn();

    expect(shell.inputsOf('log')).not.toContainEqual(DRAWN);
    undrawAndRemoveStandInShell();
  }
});

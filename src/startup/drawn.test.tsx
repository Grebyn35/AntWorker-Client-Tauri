import { screen, waitFor } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { draw, settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { pressByKey } from '../../tests/window/page';
import { type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { answerTheStart, Next, owingTheProof, read, started } from '../../tests/window/start';
import { ThrowsAsDrawn, ThrowsInAnEffect, throwingOnPurpose } from '../../tests/window/throws';
import { IMPORT_BOUND, shellOfTheWindow, startListens, startTheWindow } from '../../tests/window/window';
import { CaughtScreens } from '../shell';
import { Start } from './index';

beforeEach(throwingOnPurpose);
afterEach(undrawAndRemoveStandInShell);

/** The line `window.drawn`, as the window sends it. */
const DRAWN = { line: { level: 'info', event: 'window.drawn', values: {} } };

/**
 * Waits until the page says `Something went wrong` in the place of what threw, and two turns of the
 * event loop after it, and fails where `shell` then took the line {@link DRAWN}.
 */
async function expectNotSaidWhereWhatShowsThrew(shell: StandInShell): Promise<void> {
  await screen.findByRole('heading', { name: 'Something went wrong' });
  await settled();
  await settled();
  expect(shell.inputsOf('log')).not.toContainEqual(DRAWN);
}

test('startup_033_once_the_reads_have_ended_and_what_shows_then_is_drawn_the_log_says_so', async () => {
  const { shell } = started([{ kind: 'waits' }]);
  await startListens(shell);
  await settled();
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
  await settled();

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

    await expectNotSaidWhereWhatShowsThrew(shell);
    undrawAndRemoveStandInShell();
  }
});

test(
  'startup_033_where_the_first_screen_that_the_window_draws_throws_the_log_doesnt_say_so',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read());
    // An address to prove that is no text, nor can be made one, which Verify your email throws on as it
    // is drawn. The copy of the contract documents no such session: the test proves what the window
    // does with a screen that throws, whatever has it throw (TEST-04).
    const session = { ...owingTheProof.session, email_to_verify: Object.create(null) };
    shell.answer('session', () => ({ ...owingTheProof, session }));

    await startTheWindow();

    await expectNotSaidWhereWhatShowsThrew(shell);
  },
);

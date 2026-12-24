import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  deferred,
  expectAccessible,
  expectNoPressTaken,
  expectRightUnder,
  expectWorking,
  pressByKey,
  toastOf,
} from '../../tests/window/page';
import {
  FAULT_TEXT,
  fault,
  ThrowsAsDrawn,
  ThrowsInAnEffect,
  throwingOnPurpose,
} from '../../tests/window/throws';
import { expectLineUnder, updateShell } from '../../tests/window/update';
import { CaughtScreens, HeldUpdate, Toasts } from './index';
import { recordUncaughtErrors } from './logger';

// The page of this file's tests has the window's own handler of its errors, which stays on it.
recordUncaughtErrors(window);

beforeEach(throwingOnPurpose);
afterEach(undrawAndRemoveStandInShell);

/** Draws `screens` as the window's composition file draws its own, with `ready` as the update that is ready, and gives the stand-in and what it drew them in. */
function drawn(screens: ReactNode, ready: { version: string } | null = null) {
  const shell = updateShell(ready);
  const { root } = draw(
    <>
      <HeldUpdate>
        <CaughtScreens>{screens}</CaughtScreens>
      </HeldUpdate>
      <Toasts />
    </>,
  );
  return { shell, root };
}

/** Fails unless the panel `Something went wrong` shows, whose heading and line a screen reader hears as an alert, right over `Restart`, and gives that button. */
function expectWentWrong(): HTMLElement {
  const alert = screen.getByRole('alert');
  expect(within(alert).getByRole('heading', { level: 1 }).textContent).toBe('Something went wrong');
  expect(
    within(alert).getByText('Restart the app. If it keeps happening, install the latest version.'),
  ).toBeDefined();
  const restart = screen.getByRole('button', { name: 'Restart' });
  expectRightUnder(restart, alert);
  return restart;
}

/** A screen that throws as a press has it drawn again, and one whose press throws in its handler. */
function ThrowsOncePressed() {
  const [pressed, setPressed] = useState(false);
  return (
    <>
      <h1>Members</h1>
      <button type="button" onClick={() => setPressed(true)}>
        Draw
      </button>
      <button type="button" onClick={fault}>
        Handle
      </button>
      {pressed ? <ThrowsAsDrawn /> : null}
    </>
  );
}

test('shell_104_a_screen_that_throws_as_it_is_drawn_gives_way_to_the_panel_over_the_line_of_the_update', async () => {
  const { root } = drawn(
    <>
      <h1>Beside it</h1>
      <ThrowsAsDrawn />
    </>,
    { version: '1.5.0' },
  );

  const restart = expectWentWrong();
  expect(screen.queryByText('Beside it')).toBeNull();
  expect(document.activeElement).toBe(document.body);
  await expectLineUnder(restart);
  await expectAccessible(root);
});

test('shell_104_a_screen_that_throws_in_an_effect_or_at_a_later_drawing_gives_way_to_the_panel_too', async () => {
  drawn(<ThrowsInAnEffect />);
  expectWentWrong();
  expect(screen.queryByText('Drawn')).toBeNull();
  undrawAndRemoveStandInShell();

  drawn(<ThrowsOncePressed />);
  expect(screen.getByRole('heading', { name: 'Members' })).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Draw' }));

  expectWentWrong();
  expect(screen.queryByRole('heading', { name: 'Members' })).toBeNull();
});

test('shell_104_an_error_of_a_handler_of_a_press_takes_no_screen_away', async () => {
  drawn(<ThrowsOncePressed />);

  await userEvent.click(screen.getByRole('button', { name: 'Handle' }));

  expect(screen.getByRole('heading', { name: 'Members' })).toBeDefined();
  expect(screen.queryByText('Something went wrong')).toBeNull();
});

test('shell_010_an_error_that_a_screen_throws_as_it_is_drawn_is_one_line_with_none_of_its_text', async () => {
  const { shell } = drawn(<ThrowsAsDrawn />);

  await waitFor(() => expect(shell.inputsOf('log')).toHaveLength(1));
  expect(shell.inputsOf('log')).toEqual([
    {
      line: {
        level: 'error',
        event: 'window.error',
        // The page of a window test gives the place that reports the error.
        values: { name: 'ScreenFault', at: expect.stringMatching(/^\w+\.tsx:[1-9]\d*:[1-9]\d*$/) },
      },
    },
  ]);
  expect(JSON.stringify(shell.inputsOf('log'))).not.toContain(FAULT_TEXT);
});

test('shell_105_restart_asks_the_shell_once_to_open_the_app_again_and_works_until_it_closes', async () => {
  const { shell } = drawn(<ThrowsAsDrawn />);
  shell.answer('restart', () => new Promise(() => undefined));
  const restart = expectWentWrong();

  await pressByKey(restart);
  expectWorking(restart, true);

  await expectNoPressTaken(userEvent.setup(), restart, () => shell.inputsOf('restart'), [{}]);
  expect(shell.inputsOf('restart_to_update')).toEqual([]);
});

test('shell_105_where_the_app_isnt_opened_again_a_toast_says_so_and_restart_takes_a_press_again', async () => {
  const { shell } = drawn(<ThrowsAsDrawn />);
  const asked = deferred<never>();
  shell.answer('restart', () => asked.promise);
  await pressByKey(expectWentWrong());

  asked.reject('not_opened_again');

  await waitFor(() => expect(toastOf("Couldn't restart the app")).toBeDefined());
  expect(
    within(toastOf("Couldn't restart the app")).getByText('Nothing was changed. Try again.'),
  ).toBeDefined();
  expectWorking(expectWentWrong(), false);
  shell.answer('restart', () => new Promise(() => undefined));
  await userEvent.click(expectWentWrong());
  expect(shell.inputsOf('restart')).toHaveLength(2);
});

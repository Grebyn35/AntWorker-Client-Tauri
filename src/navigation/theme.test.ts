import { screen, waitFor } from '@testing-library/dom';
import { act, createElement } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { deferred, shownTheme } from '../../tests/window/page';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import { expectFolded } from '../../tests/window/sidebar';
import { read, signedIn } from '../../tests/window/start';
import { changeSystemTheme, systemThemeListeners } from '../../tests/window/system';
import { IMPORT_BOUND, shellOfTheWindow, startListens, startTheWindow } from '../../tests/window/window';
import { answerTheWindowFrame, chosenIn, menuTheme, windowFrameProps } from '../../tests/window/window_frame';
import { ACME, LIST, SIDE_PROJECT, workspacesRead } from '../../tests/window/workspaces';

afterEach(removeStandInShell);

/**
 * Draws the window's frame of the window's code as the window's composition file started it, of the
 * workspace Acme and the account of Olivia Owner.
 */
async function drawWindowFrame(): Promise<void> {
  const { WindowFrame } = await import('./window_frame');
  // The window's code that the composition file started holds what the shell answered, so the
  // window's frame is that code's, and its workspace's control none of another copy of `components`.
  draw(createElement(WindowFrame, { ...windowFrameProps(), workspace: () => null }));
}

/** Each line `chosen.unanswered` that the window gave the log on `shell`. */
function unanswered(shell: StandInShell): unknown[] {
  return shell
    .inputsOf('log')
    .filter((input) => (input as { line: { event: string } }).line.event === 'chosen.unanswered');
}

test(
  'navigation_001_the_window_is_drawn_once_the_shell_has_answered_what_the_person_chose_in_its_theme',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow({ kind: 'waits' });
    const chosen = deferred<unknown>();
    shell.answer('chosen', () => chosen.promise);

    await startTheWindow();
    await shell.sentTimes('chosen', 1);

    expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
    expect(shell.inputsOf('send')).toEqual([]);
    expect(shownTheme()).toBeNull();
    chosen.resolve({ theme: 'dark', sidebar_folded: false });
    await screen.findByRole('status', { name: 'Starting' });
    expect(shownTheme()).toBe('dark');
    await startListens(shell);
    expect(unanswered(shell)).toEqual([]);
  },
);

test(
  'navigation_001_where_the_ask_fails_the_window_is_drawn_in_the_system_s_theme_and_the_log_says_so',
  IMPORT_BOUND,
  async () => {
    for (const systemDark of [true, false]) {
      const shell = shellOfTheWindow({ kind: 'waits' });
      shell.answer('chosen', () => ({ theme: 'light', sidebar_folded: false }));
      shell.refuse('plugin:shell|chosen');

      await startTheWindow({ systemDark });

      await screen.findByRole('status', { name: 'Starting' });
      expect(shownTheme()).toBe(systemDark ? 'dark' : 'light');
      await startListens(shell);
      expect(unanswered(shell)).toEqual([
        { line: { level: 'error', event: 'chosen.unanswered', values: {} } },
      ]);
      removeStandInShell();
    }
  },
);

test(
  'navigation_001_the_window_s_frame_starts_from_what_the_shell_answered_or_from_nothing_chosen_where_the_ask_fails',
  IMPORT_BOUND,
  async () => {
    for (const [kept, refused, folded, theme] of [
      [{ theme: 'dark', sidebar_folded: true }, false, true, 'Dark'],
      [{ theme: 'light', sidebar_folded: false }, false, false, 'Light'],
      [{ theme: 'dark', sidebar_folded: true }, true, false, 'System'],
    ] as const) {
      const shell = shellOfTheWindow(read());
      shell.answer('chosen', () => kept);
      answerTheWindowFrame(shell);
      if (refused) {
        shell.refuse('plugin:shell|chosen');
      }

      await startTheWindow();

      await screen.findByRole('heading', { name: 'Sign in' });
      await drawWindowFrame();
      expectFolded(folded);
      expect(chosenIn(await menuTheme())).toBe(theme);
      await startListens(shell);
      undrawAndRemoveStandInShell();
    }
  },
);

/**
 * Starts the window's composition file on `shell`, whose read of the capabilities waits, on a system
 * whose setting is dark where `systemDark` holds, and gives the start-up screen's spinner once it
 * shows.
 */
async function startUpScreen(shell: StandInShell, systemDark: boolean): Promise<HTMLElement> {
  await startTheWindow({ systemDark });
  const spinner = await screen.findByRole('status', { name: 'Starting' });
  await startListens(shell);
  return spinner;
}

/** Answers the waiting read of the capabilities on `shell`, and gives Sign in's heading once it shows. */
async function signInScreen(shell: StandInShell): Promise<HTMLElement> {
  await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));
  return screen.findByRole('heading', { name: 'Sign in' });
}

test(
  'navigation_001_where_the_ask_for_the_region_fails_the_window_holds_the_theme_the_fold_and_the_workspace_that_the_shell_answered',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow({ kind: 'waits' }, signedIn);
    shell.answer('chosen', () => ({ theme: 'dark', sidebar_folded: true, workspace_id: SIDE_PROJECT.id }));
    shell.replies(LIST, workspacesRead(ACME, SIDE_PROJECT));
    shell.refuse('plugin:shell|region');

    const spinner = await startUpScreen(shell, false);

    expect(shownTheme(spinner)).toBe('dark');
    await act(async () => shell.answerWaiting('GET /v1/capabilities', read()));
    expect(await screen.findByRole('button', { name: 'Side Project, switch workspace' })).toBeDefined();
    expectFolded(true);
    expect(shownTheme()).toBe('dark');
  },
);

test(
  'navigation_002_the_window_shows_the_light_or_the_dark_theme_that_it_holds_whatever_the_system_says',
  IMPORT_BOUND,
  async () => {
    for (const [theme, systemDark] of [
      ['light', true],
      ['dark', false],
    ] as const) {
      const shell = shellOfTheWindow({ kind: 'waits' });
      shell.answer('chosen', () => ({ theme, sidebar_folded: false }));

      const spinner = await startUpScreen(shell, systemDark);

      expect(shownTheme(spinner)).toBe(theme);
      act(() => changeSystemTheme(!systemDark));
      expect(shownTheme(spinner)).toBe(theme);
      const signIn = await signInScreen(shell);
      expect(shownTheme(signIn)).toBe(theme);
      act(() => changeSystemTheme(systemDark));
      expect(shownTheme(signIn)).toBe(theme);
      expect(systemThemeListeners()).toBe(0);
      removeStandInShell();
    }
  },
);

test(
  'navigation_002_where_the_window_holds_the_system_s_theme_it_follows_the_system_s_setting_as_it_changes',
  IMPORT_BOUND,
  async () => {
    for (const systemDark of [true, false]) {
      const [setting, other] = systemDark ? (['dark', 'light'] as const) : (['light', 'dark'] as const);
      const shell = shellOfTheWindow({ kind: 'waits' });

      const spinner = await startUpScreen(shell, systemDark);

      expect(shownTheme(spinner)).toBe(setting);
      act(() => changeSystemTheme(!systemDark));
      await waitFor(() => expect(shownTheme(spinner)).toBe(other));
      const signIn = await signInScreen(shell);
      expect(shownTheme(signIn)).toBe(other);
      act(() => changeSystemTheme(systemDark));
      await waitFor(() => expect(shownTheme(signIn)).toBe(setting));
      removeStandInShell();
    }
  },
);

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, createElement } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import { read } from '../../tests/window/start';
import { changeSystemTheme, systemThemeListeners } from '../../tests/window/system';
import { IMPORT_BOUND, shellOfTheWindow, startListens, startTheWindow } from '../../tests/window/window';

afterEach(removeStandInShell);

/** The theme that the page shows, by the attribute `data-theme` of its root, or `null` where it shows none. */
function shown(): string | null {
  return document.documentElement.getAttribute('data-theme');
}

/**
 * Draws the frame of the window's code as the window's composition file started it, of the
 * workspace Acme and the account of Olivia Owner, and gives whether its sidebar is folded and the
 * theme that the choice of its account menu shows.
 */
async function frameStarts(): Promise<{ folded: boolean; theme: string | null }> {
  const { WindowFrame } = await import('./window_frame');
  draw(
    createElement(WindowFrame, {
      pages: {
        own: [],
        workspace: [{ key: 'members', icon: 'Group', words: 'Members', page: null }],
        everyWorkspace: [],
        account: [],
      },
      workspace: null,
      workspaceName: 'Acme',
      account: { name: 'Olivia Owner', email: 'owner@example.com' },
      signOut: () => Promise.resolve(),
    }),
  );
  const folded = screen.queryByRole('button', { name: 'Expand sidebar' }) !== null;
  await userEvent.click(screen.getByRole('button', { name: 'Olivia Owner, account menu' }));
  const menu = await screen.findByRole('dialog', { name: 'Olivia Owner, account menu' });
  const choice = within(menu).getByRole('group', { name: 'Theme' });
  return { folded, theme: within(choice).getByRole('tab', { selected: true }).textContent };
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
    let answerChosen: (kept: unknown) => void = () => undefined;
    shell.answer('chosen', () => new Promise((answered) => (answerChosen = answered)));

    await startTheWindow();
    await shell.sentTimes('chosen', 1);

    expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
    expect(shell.inputsOf('send')).toEqual([]);
    expect(shown()).toBeNull();
    answerChosen({ theme: 'dark', sidebar_folded: false });
    await screen.findByRole('status', { name: 'Starting' });
    expect(shown()).toBe('dark');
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
      expect(shown()).toBe(systemDark ? 'dark' : 'light');
      await startListens(shell);
      expect(unanswered(shell)).toEqual([
        { line: { level: 'error', event: 'chosen.unanswered', values: {} } },
      ]);
      removeStandInShell();
    }
  },
);

test(
  'navigation_001_the_frame_starts_from_what_the_shell_answered_or_from_nothing_chosen_where_the_ask_fails',
  IMPORT_BOUND,
  async () => {
    for (const [kept, refused, folded, theme] of [
      [{ theme: 'dark', sidebar_folded: true }, false, true, 'Dark'],
      [{ theme: 'light', sidebar_folded: false }, false, false, 'Light'],
      [{ theme: 'dark', sidebar_folded: true }, true, false, 'System'],
    ] as const) {
      const shell = shellOfTheWindow(read());
      shell.answer('chosen', () => kept);
      shell.answer('reconnecting', () => false);
      shell.answer('version', () => '1.4.2');
      if (refused) {
        shell.refuse('plugin:shell|chosen');
      }

      await startTheWindow();

      await screen.findByRole('heading', { name: 'Sign in' });
      expect(await frameStarts()).toEqual({ folded, theme });
      await startListens(shell);
      undrawAndRemoveStandInShell();
    }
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
      const shell = shellOfTheWindow(read());
      shell.answer('chosen', () => ({ theme, sidebar_folded: false }));

      await startTheWindow({ systemDark });

      await screen.findByRole('heading', { name: 'Sign in' });
      expect(shown()).toBe(theme);
      act(() => changeSystemTheme(!systemDark));
      expect(shown()).toBe(theme);
      expect(systemThemeListeners()).toBe(0);
      await startListens(shell);
      removeStandInShell();
    }
  },
);

test(
  'navigation_002_where_the_window_holds_the_system_s_theme_it_follows_the_system_s_setting_as_it_changes',
  IMPORT_BOUND,
  async () => {
    for (const systemDark of [true, false]) {
      const shell = shellOfTheWindow(read());

      await startTheWindow({ systemDark });

      await screen.findByRole('heading', { name: 'Sign in' });
      expect(shown()).toBe(systemDark ? 'dark' : 'light');
      act(() => changeSystemTheme(!systemDark));
      await waitFor(() => expect(shown()).toBe(systemDark ? 'light' : 'dark'));
      act(() => changeSystemTheme(systemDark));
      await waitFor(() => expect(shown()).toBe(systemDark ? 'dark' : 'light'));
      await startListens(shell);
      removeStandInShell();
    }
  },
);

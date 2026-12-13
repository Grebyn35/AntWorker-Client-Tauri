import { screen, waitFor } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { removeStandInShell, StandInShell } from '../../tests/window/shell';
import { startListens, startTheWindow } from '../../tests/window/window';

afterEach(removeStandInShell);

/**
 * The bound of each test, each of which imports the window's composition file anew, and so reads
 * the window's whole code within the test: such an import took more than vitest's 5 seconds on
 * CI's macOS on Intel's chips, as the test of SHELL-010 in `logger.test.ts` says.
 */
const BOUND = { timeout: 30_000 };

/** A time whose date the region `SE` writes as `3 Dec 2026`, and no region as `Dec 3, 2026`. */
const AT = new Date('2026-12-03T14:02:00Z');

/**
 * A stand-in for the shell that takes each line of the log, answers that no update is ready, and
 * leaves the start's read of the capabilities waiting, so that the start-up screen shows its spinner.
 */
function shellOfTheWindow(): StandInShell {
  const shell = new StandInShell();
  shell.answer('log', () => null);
  shell.answer('update_status', () => null);
  shell.replies('GET /v1/capabilities', { kind: 'waits' });
  return shell;
}

test(
  'shell_057_the_window_is_drawn_once_the_shell_has_answered_the_region_and_its_dates_follow_it',
  BOUND,
  async () => {
    const shell = shellOfTheWindow();
    let answerRegion: (region: string | null) => void = () => undefined;
    shell.answer('region', () => new Promise((answered) => (answerRegion = answered)));

    const formatDate = await startTheWindow();
    await shell.sentTimes('region', 1);

    expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
    expect(shell.inputsOf('send')).toEqual([]);
    answerRegion('SE');
    await screen.findByRole('status', { name: 'Starting' });
    expect(formatDate(AT, 'date')).toBe('3 Dec 2026');
    await startListens(shell);
  },
);

test(
  'shell_057_where_the_shell_answers_no_region_the_window_s_dates_follow_its_language_alone',
  BOUND,
  async () => {
    const shell = shellOfTheWindow();
    shell.answer('region', () => null);

    const formatDate = await startTheWindow();

    await screen.findByRole('status', { name: 'Starting' });
    expect(formatDate(AT, 'date')).toBe('Dec 3, 2026');
    await startListens(shell);
  },
);

test(
  'shell_057_where_the_ask_for_the_region_fails_the_window_is_drawn_all_the_same_and_the_log_says_so',
  BOUND,
  async () => {
    const shell = shellOfTheWindow();
    shell.answer('region', () => 'SE');
    shell.refuse('plugin:shell|region');

    const formatDate = await startTheWindow();

    await screen.findByRole('status', { name: 'Starting' });
    expect(formatDate(AT, 'date')).toBe('Dec 3, 2026');
    await waitFor(() =>
      expect(shell.inputsOf('log')).toContainEqual({
        line: { level: 'error', event: 'region.unanswered', values: {} },
      }),
    );
    await startListens(shell);
  },
);

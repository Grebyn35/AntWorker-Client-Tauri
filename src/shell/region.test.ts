import { screen } from '@testing-library/dom';
import { afterEach, expect, test, vi } from 'vitest';
import { deferred } from '../../tests/window/page';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow, startUpScreen } from '../../tests/window/window';
import type { formatDate } from '../components';

afterEach(removeStandInShell);

/** A time whose date the region `SE` writes as `3 Dec 2026`, and no region as `Dec 3, 2026`. */
const AT = new Date('2026-12-03T14:02:00Z');

/**
 * Starts the window on `shell`, whose read of the capabilities waits, and gives a function that waits
 * until the start-up screen shows ({@link startUpScreen}), and gives how the window's `formatDate`
 * wrote {@link AT} as a date as the window's first element came into the page, `first`, and how it
 * writes it then, and each line `region.unanswered` that the window gave the log by then.
 */
async function started(shell: StandInShell) {
  const first = vi.fn((format: typeof formatDate) => format(AT, 'date'));
  const format = await startTheWindow({ atFirstDrawing: first });
  return async () => {
    await startUpScreen(shell);
    const unanswered = shell
      .inputsOf('log')
      .filter((input) => (input as { line: { event: string } }).line.event === 'region.unanswered');
    return { first: first.mock.results[0]?.value, date: format(AT, 'date'), unanswered };
  };
}

test(
  'shell_057_the_window_is_drawn_once_the_shell_has_answered_the_region_and_its_dates_follow_it',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow({ kind: 'waits' });
    const region = deferred<string | null>();
    shell.answer('region', () => region.promise);

    const drawn = await started(shell);
    await shell.sentTimes('region', 1);

    expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
    expect(shell.inputsOf('send')).toEqual([]);
    region.resolve('SE');
    expect(await drawn()).toEqual({ first: '3 Dec 2026', date: '3 Dec 2026', unanswered: [] });
  },
);

test(
  'shell_057_the_window_s_dates_follow_the_region_where_the_ask_for_what_the_person_chose_fails',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow({ kind: 'waits' });
    shell.answer('region', () => 'SE');
    shell.refuse('plugin:shell|chosen');

    const drawn = await started(shell);

    expect(await drawn()).toEqual({ first: '3 Dec 2026', date: '3 Dec 2026', unanswered: [] });
  },
);

test(
  'shell_057_where_the_shell_answers_no_region_the_window_s_dates_follow_its_language_alone',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow({ kind: 'waits' });
    shell.answer('region', () => null);

    const drawn = await started(shell);

    expect(await drawn()).toEqual({ first: 'Dec 3, 2026', date: 'Dec 3, 2026', unanswered: [] });
  },
);

test(
  'shell_057_where_the_ask_for_the_region_fails_the_window_is_drawn_all_the_same_and_the_log_says_so',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow({ kind: 'waits' });
    shell.answer('region', () => 'SE');
    shell.refuse('plugin:shell|region');

    const drawn = await started(shell);

    expect(await drawn()).toEqual({
      first: 'Dec 3, 2026',
      date: 'Dec 3, 2026',
      unanswered: [{ line: { level: 'error', event: 'region.unanswered', values: {} } }],
    });
  },
);

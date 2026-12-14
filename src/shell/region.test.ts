import { screen } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { removeStandInShell, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { IMPORT_BOUND, startListens, startTheWindow } from '../../tests/window/window';
import type { formatDate } from '../components';

afterEach(removeStandInShell);

/** A time whose date the region `SE` writes as `3 Dec 2026`, and no region as `Dec 3, 2026`. */
const AT = new Date('2026-12-03T14:02:00Z');

/**
 * A stand-in for the shell that takes each line of the log, answers that no update is ready, and
 * leaves the start's read of the capabilities waiting, so that the start-up screen shows its spinner.
 */
function shellOfTheWindow(): StandInShell {
  const shell = shellTakingLines();
  shell.answer('update_status', () => null);
  shell.replies('GET /v1/capabilities', { kind: 'waits' });
  return shell;
}

/**
 * Waits until the window that the test started on `shell` shows the start-up screen's spinner,
 * and its start listens for the shell's messages, and gives how its `formatDate` writes
 * {@link AT} as a date, and each line `region.unanswered` that the window gave the log by then.
 */
async function drawn(shell: StandInShell, format: typeof formatDate) {
  await screen.findByRole('status', { name: 'Starting' });
  await startListens(shell);
  const unanswered = shell
    .inputsOf('log')
    .filter((input) => (input as { line: { event: string } }).line.event === 'region.unanswered');
  return { date: format(AT, 'date'), unanswered };
}

test(
  'shell_057_the_window_is_drawn_once_the_shell_has_answered_the_region_and_its_dates_follow_it',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow();
    let answerRegion: (region: string | null) => void = () => undefined;
    shell.answer('region', () => new Promise((answered) => (answerRegion = answered)));

    const formatDate = await startTheWindow();
    await shell.sentTimes('region', 1);

    expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
    expect(shell.inputsOf('send')).toEqual([]);
    answerRegion('SE');
    expect(await drawn(shell, formatDate)).toEqual({ date: '3 Dec 2026', unanswered: [] });
  },
);

test(
  'shell_057_where_the_shell_answers_no_region_the_window_s_dates_follow_its_language_alone',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow();
    shell.answer('region', () => null);

    const formatDate = await startTheWindow();

    expect(await drawn(shell, formatDate)).toEqual({ date: 'Dec 3, 2026', unanswered: [] });
  },
);

test(
  'shell_057_where_the_ask_for_the_region_fails_the_window_is_drawn_all_the_same_and_the_log_says_so',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow();
    shell.answer('region', () => 'SE');
    shell.refuse('plugin:shell|region');

    const formatDate = await startTheWindow();

    expect(await drawn(shell, formatDate)).toEqual({
      date: 'Dec 3, 2026',
      unanswered: [{ line: { level: 'error', event: 'region.unanswered', values: {} } }],
    });
  },
);

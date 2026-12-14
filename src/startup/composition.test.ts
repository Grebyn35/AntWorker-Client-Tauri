import { screen } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import {
  removeStandInShell,
  type SessionReply,
  type StandInShell,
  shellTakingLines,
} from '../../tests/window/shell';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, startListens, startTheWindow } from '../../tests/window/window';

afterEach(removeStandInShell);

/**
 * A stand-in for the shell that takes each line of the log, answers that no update is ready and no
 * region, reads the capabilities, and answers the ask for the session with `session`.
 */
function shellOfTheWindow(session: SessionReply): StandInShell {
  const shell = shellTakingLines();
  shell.answer('update_status', () => null);
  shell.answer('region', () => null);
  shell.replies('GET /v1/capabilities', read());
  shell.sessions(session);
  return shell;
}

test(
  'startup_025_the_window_shows_sign_in_where_it_holds_no_session_or_one_that_ended',
  IMPORT_BOUND,
  async () => {
    for (const session of [{ kind: 'none' as const }, { kind: 'ended' as const }]) {
      const shell = shellOfTheWindow(session);

      await startTheWindow();

      expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
      await startListens(shell);
      removeStandInShell();
    }
  },
);

test(
  'startup_025_the_window_shows_no_sign_in_where_it_holds_the_session_that_the_api_answered',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow({ kind: 'waits' });

    await startTheWindow();
    await screen.findByRole('status', { name: 'Starting' });
    await shell.sentTimes('session', 1);
    await act(async () => shell.answerSessionWaiting(signedIn));

    expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
    expect(screen.queryByRole('heading')).toBeNull();
  },
);

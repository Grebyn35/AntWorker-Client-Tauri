import { screen, waitFor } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import {
  removeStandInShell,
  type SessionReply,
  type StandInShell,
  shellTakingLines,
} from '../../tests/window/shell';
import { capabilities, owingTheProof, owingTheSetup, read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, startListens, startTheWindow } from '../../tests/window/window';
import type { Capabilities } from '../contract';

afterEach(removeStandInShell);

/**
 * A stand-in for the shell that takes each line of the log, answers that no update is ready and no
 * region, reads the capabilities `given`, and answers the ask for the session with `session`.
 */
function shellOfTheWindow(session: SessionReply, given: Capabilities = capabilities): StandInShell {
  const shell = shellTakingLines();
  shell.answer('update_status', () => null);
  shell.answer('region', () => null);
  shell.replies('GET /v1/capabilities', read(given));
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

test(
  'startup_025_the_window_shows_verify_your_email_where_the_session_owes_the_proof_of_the_address_that_it_names_and_email_is_on',
  IMPORT_BOUND,
  async () => {
    const owingAll = {
      ...owingTheProof.session,
      second_factor_setup_required: true,
      terms_acceptance_due: true,
    };
    for (const session of [owingTheProof.session, owingAll]) {
      const shell = shellOfTheWindow({ kind: 'signed_in', session });

      await startTheWindow();

      expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeDefined();
      expect(screen.getByText(/owner@example\.com/)).toBeDefined();
      await startListens(shell);
      removeStandInShell();
    }
  },
);

test(
  'startup_025_the_window_shows_no_verify_your_email_where_email_is_off_or_the_session_names_no_address',
  IMPORT_BOUND,
  async () => {
    const emailOff = { ...capabilities, features: { email: false } };
    for (const [session, given, reads] of [
      [owingTheProof.session, emailOff, 2],
      [{ ...owingTheProof.session, email_to_verify: null }, capabilities, 1],
    ] as const) {
      const shell = shellOfTheWindow({ kind: 'signed_in', session }, given);

      await startTheWindow();
      await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(reads));
      await waitFor(() => expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull());

      expect(screen.queryByRole('heading')).toBeNull();
      removeStandInShell();
    }
  },
);

test(
  'startup_025_the_window_shows_set_up_authenticator_where_the_session_owes_the_setup_and_not_the_proof',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(owingTheSetup);
    shell.replies('POST /v1/users/me/second-factors/totp/setup', { kind: 'waits' });

    await startTheWindow();

    expect(await screen.findByRole('heading', { name: 'Set up two-step verification' })).toBeDefined();
    await waitFor(() =>
      expect(shell.requestsOf('POST /v1/users/me/second-factors/totp/setup')).toHaveLength(1),
    );
  },
);

test(
  'startup_025_the_window_shows_no_set_up_authenticator_where_the_session_owes_the_proof_too',
  IMPORT_BOUND,
  async () => {
    const owingBoth = { ...owingTheProof.session, second_factor_setup_required: true };
    const shell = shellOfTheWindow(
      { kind: 'signed_in', session: owingBoth },
      { ...capabilities, features: { email: false } },
    );

    await startTheWindow();
    await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull());

    expect(screen.queryByRole('heading')).toBeNull();
    expect(shell.requestsOf('POST /v1/users/me/second-factors/totp/setup')).toEqual([]);
  },
);

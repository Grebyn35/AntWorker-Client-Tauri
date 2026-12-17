import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import {
  removeStandInShell,
  type SessionReply,
  type StandInShell,
  shellTakingLines,
} from '../../tests/window/shell';
import { START_SETUP, setupStarted, TURN_ON } from '../../tests/window/sign_in';
import {
  capabilities,
  emailOff,
  opened,
  owingTheProof,
  owingTheSetup,
  owingTheTerms,
  read,
  signedIn,
  withTerms,
} from '../../tests/window/start';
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

/**
 * Ends the session that the window on `shell` holds, as the shell says, and waits until Sign in
 * shows, which holds no code boxes. The window that a test started stays drawn once the test ends,
 * and code boxes read the page's layout each second while they are drawn, which would fail once the
 * page of the test's file is gone: a test whose window shows code boxes ends so.
 */
async function codeBoxesGone(shell: StandInShell): Promise<void> {
  await act(async () => shell.send('session_ended', null));
  await screen.findByRole('heading', { name: 'Sign in' });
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
      await codeBoxesGone(shell);
      removeStandInShell();
    }
  },
);

test(
  'startup_025_the_window_shows_no_verify_your_email_where_email_is_off_or_the_session_names_no_address',
  IMPORT_BOUND,
  async () => {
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
    shell.replies(START_SETUP, { kind: 'waits' });

    await startTheWindow();

    expect(await screen.findByRole('heading', { name: 'Set up two-step verification' })).toBeDefined();
    await waitFor(() => expect(shell.requestsOf(START_SETUP)).toHaveLength(1));
  },
);

test(
  'startup_025_the_window_shows_no_set_up_authenticator_where_the_session_owes_the_proof_too',
  IMPORT_BOUND,
  async () => {
    const owingBoth = { ...owingTheProof.session, second_factor_setup_required: true };
    const shell = shellOfTheWindow({ kind: 'signed_in', session: owingBoth }, emailOff);

    await startTheWindow();
    await waitFor(() => expect(shell.requestsOf('GET /v1/capabilities')).toHaveLength(2));
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull());

    expect(screen.queryByRole('heading')).toBeNull();
    expect(shell.requestsOf(START_SETUP)).toEqual([]);
  },
);

test(
  'startup_025_the_window_shows_accept_terms_where_the_session_owes_the_acceptance_alone_and_the_capabilities_name_terms',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(owingTheTerms, withTerms);
    shell.replies('GET /v1/users/me/terms', { kind: 'waits' });

    await startTheWindow();

    expect(await screen.findByRole('heading', { name: 'Updated terms' })).toBeDefined();
    await waitFor(() => expect(shell.requestsOf('GET /v1/users/me/terms')).toHaveLength(1));
  },
);

test(
  'startup_025_the_window_shows_no_accept_terms_where_the_capabilities_name_no_terms_or_a_step_before_it_is_owed',
  IMPORT_BOUND,
  async () => {
    const owingTheSetupToo = { ...owingTheSetup.session, terms_acceptance_due: true };
    const owingTheProofToo = { ...owingTheProof.session, terms_acceptance_due: true };
    for (const [session, given, heading] of [
      [owingTheTerms.session, capabilities, null],
      [owingTheSetupToo, withTerms, 'Set up two-step verification'],
      [owingTheProofToo, { ...withTerms, features: emailOff.features }, null],
    ] as const) {
      const shell = shellOfTheWindow({ kind: 'signed_in', session }, given);
      shell.replies(START_SETUP, { kind: 'waits' });

      await startTheWindow();
      await waitFor(() => expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull());
      await act(async () => undefined);

      expect(screen.queryByRole('heading', { name: 'Updated terms' })).toBeNull();
      if (heading !== null) {
        expect(screen.getByRole('heading', { name: heading })).toBeDefined();
      }
      expect(shell.requestsOf('GET /v1/users/me/terms')).toEqual([]);
      removeStandInShell();
    }
  },
);

/** The heading of the recovery codes. */
const SAVE = 'Save your recovery codes';

/**
 * Starts the window on `shell`, whose first session's account owes the setup of a second factor,
 * turns the app on with a code once the setup has started, and waits until the recovery codes show.
 */
async function codesShown(shell: StandInShell): Promise<void> {
  shell.replies(START_SETUP, setupStarted);
  shell.replies(TURN_ON, {
    kind: 'success',
    status: 200,
    body: { recovery_codes: Array.from({ length: 10 }, (_, at) => `7K2M-9QXD-4T8R-HV3N-6WPC-1ZB${at}`) },
  });

  await startTheWindow();
  const boxes = await screen.findByRole('textbox', { name: 'Code from the app' });
  await userEvent.type(boxes, '421337{Enter}');
  await screen.findByRole('heading', { name: SAVE });
}

test(
  'startup_025_the_window_shows_accept_terms_once_the_recovery_codes_moved_on_and_not_while_they_show',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(owingTheSetup, withTerms);
    shell.sessions(owingTheSetup, owingTheTerms);
    shell.replies('GET /v1/users/me/terms', {
      kind: 'success',
      status: 200,
      body: { ...withTerms.terms_of_service, accepted_at: null },
    });
    await codesShown(shell);

    await act(() => shell.frame(opened(true)));
    await shell.sentTimes('session', 2);
    await act(async () => undefined);

    expect(screen.getByRole('heading', { name: SAVE })).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'I have saved them' }));
    expect(await screen.findByRole('heading', { name: 'Updated terms' })).toBeDefined();
  },
);

test(
  'startup_025_the_window_shows_sign_in_in_place_of_the_recovery_codes_once_it_holds_no_session_or_one_that_ended',
  IMPORT_BOUND,
  async () => {
    for (const session of [{ kind: 'none' as const }, { kind: 'ended' as const }]) {
      const shell = shellOfTheWindow(owingTheSetup);
      shell.sessions(owingTheSetup, session);
      await codesShown(shell);

      await act(() => shell.frame(opened(true)));

      expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
      expect(screen.queryByRole('heading', { name: SAVE })).toBeNull();
      removeStandInShell();
    }
  },
);

test(
  'startup_025_the_window_shows_verify_your_email_in_place_of_the_recovery_codes_once_it_holds_a_session_that_shows_it',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(owingTheSetup);
    shell.sessions(owingTheSetup, owingTheProof);
    await codesShown(shell);

    await act(() => shell.frame(opened(true)));

    expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: SAVE })).toBeNull();
    await codeBoxesGone(shell);
  },
);

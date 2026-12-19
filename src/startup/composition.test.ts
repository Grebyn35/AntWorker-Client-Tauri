import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { ACME, accountRead, workspacesRead } from '../../tests/window/frame_reads';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import {
  CODE,
  READ_TERMS,
  SAVE,
  START_SETUP,
  savedButton,
  setupCodeBoxes,
  setupStarted,
  TURN_ON,
  termsRead,
  turnedOn,
} from '../../tests/window/sign_in';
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
import { IMPORT_BOUND, shellOfTheWindow, startListens, startTheWindow } from '../../tests/window/window';

/** The name of the account's control of the window's frame, of the account of Olivia Owner. */
const ACCOUNT_MENU = 'Olivia Owner, account menu';

afterEach(removeStandInShell);

test(
  'startup_025_the_window_shows_sign_in_where_it_holds_no_session_or_one_that_ended',
  IMPORT_BOUND,
  async () => {
    for (const session of [{ kind: 'none' as const }, { kind: 'ended' as const }]) {
      const shell = shellOfTheWindow(read(), session);

      await startTheWindow();

      expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
      await startListens(shell);
      removeStandInShell();
    }
  },
);

test(
  'startup_025_the_window_shows_the_window_frame_where_the_session_owes_no_step',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), { kind: 'waits' });

    await startTheWindow();
    await screen.findByRole('status', { name: 'Starting' });
    await shell.sentTimes('session', 1);
    await act(async () => shell.answerSessionWaiting(signedIn));

    expect(await screen.findByRole('button', { name: ACCOUNT_MENU })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
    expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  },
);

test(
  'startup_025_the_window_shows_no_window_frame_where_the_session_owes_a_step_whose_screen_doesnt_show',
  IMPORT_BOUND,
  async () => {
    // The second session owes the proof and names no address, which the copy doesn't document, as
    // the test of Verify your email below says.
    for (const [session, given] of [
      [owingTheProof.session, emailOff],
      [{ ...owingTheProof.session, email_to_verify: null }, capabilities],
      [owingTheTerms.session, capabilities],
    ] as const) {
      const shell = shellOfTheWindow(read(given), { kind: 'signed_in', session });

      await startTheWindow();
      await waitFor(() => expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull());
      await act(async () => undefined);

      expect(screen.queryByRole('button', { name: ACCOUNT_MENU })).toBeNull();
      expect(shell.requestsOf('GET /v1/users/me')).toEqual([]);
      expect(shell.requestsOf('GET /v1/workspaces')).toEqual([]);
      removeStandInShell();
    }
  },
);

test(
  'startup_032_the_window_shows_starting_until_the_reads_of_the_account_and_of_the_workspace_end_then_the_frame',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies('GET /v1/users/me', { kind: 'waits' });
    shell.replies('GET /v1/workspaces', { kind: 'waits' });

    await startTheWindow();
    await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1));
    await waitFor(() => expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(1));
    await act(async () => shell.answerWaiting('GET /v1/users/me', accountRead));

    expect(screen.getByRole('status', { name: 'Starting' })).toBeDefined();
    expect(screen.queryByRole('button', { name: ACCOUNT_MENU })).toBeNull();
    await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME)));
    expect(await screen.findByRole('button', { name: ACCOUNT_MENU })).toBeDefined();
    expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull();
  },
);

test(
  'startup_032_where_a_read_of_the_frame_fails_the_panel_shows_and_try_again_sends_again_the_read_that_failed',
  IMPORT_BOUND,
  async () => {
    for (const failed of ['GET /v1/users/me', 'GET /v1/workspaces'] as const) {
      const shell = shellOfTheWindow(read(), signedIn);
      shell.replies(failed, { kind: 'no_answer' }, { kind: 'waits' });

      await startTheWindow();
      await screen.findByRole('heading', { name: "Can't reach the server" });
      await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

      expect(await screen.findByRole('status', { name: 'Starting' })).toBeDefined();
      expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(failed === 'GET /v1/users/me' ? 2 : 1);
      expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(failed === 'GET /v1/workspaces' ? 2 : 1);
      await act(async () =>
        shell.answerWaiting(failed, failed === 'GET /v1/users/me' ? accountRead : workspacesRead(ACME)),
      );
      expect(await screen.findByRole('button', { name: ACCOUNT_MENU })).toBeDefined();
      removeStandInShell();
    }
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
      shellOfTheWindow(read(), { kind: 'signed_in', session });

      await startTheWindow();

      expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeDefined();
      expect(screen.getByText(/owner@example\.com/)).toBeDefined();
      removeStandInShell();
    }
  },
);

test(
  'startup_025_the_window_shows_no_verify_your_email_where_email_is_off_or_the_session_names_no_address',
  IMPORT_BOUND,
  async () => {
    // The second session owes the proof and names no address, which breaks what the copy says of
    // `email_to_verify` (the `startup` Design, Which screen shows): the copy documents no such answer
    // (TEST-04), and the stand-in for the shell, which reads the schema, takes it.
    for (const [session, given, reads] of [
      [owingTheProof.session, emailOff, 2],
      [{ ...owingTheProof.session, email_to_verify: null }, capabilities, 1],
    ] as const) {
      const shell = shellOfTheWindow(read(given), { kind: 'signed_in', session });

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
    const shell = shellOfTheWindow(read(), owingTheSetup);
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
    const shell = shellOfTheWindow(read(emailOff), { kind: 'signed_in', session: owingBoth });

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
    const shell = shellOfTheWindow(read(withTerms), owingTheTerms);
    shell.replies(READ_TERMS, { kind: 'waits' });

    await startTheWindow();

    expect(await screen.findByRole('heading', { name: 'Updated terms' })).toBeDefined();
    await waitFor(() => expect(shell.requestsOf(READ_TERMS)).toHaveLength(1));
  },
);

test(
  'startup_025_the_window_shows_no_accept_terms_where_the_session_owes_no_acceptance_the_capabilities_name_no_terms_or_a_step_before_it_is_owed',
  IMPORT_BOUND,
  async () => {
    const owingTheSetupToo = { ...owingTheSetup.session, terms_acceptance_due: true };
    const owingTheProofToo = { ...owingTheProof.session, terms_acceptance_due: true };
    for (const [session, given, heading] of [
      [signedIn.session, withTerms, null],
      [owingTheTerms.session, capabilities, null],
      [owingTheSetupToo, withTerms, 'Set up two-step verification'],
      [owingTheProofToo, { ...withTerms, features: emailOff.features }, null],
    ] as const) {
      const shell = shellOfTheWindow(read(given), { kind: 'signed_in', session });
      shell.replies(START_SETUP, { kind: 'waits' });

      await startTheWindow();
      await waitFor(() => expect(screen.queryByRole('status', { name: 'Starting' })).toBeNull());
      await act(async () => undefined);

      expect(screen.queryByRole('heading', { name: 'Updated terms' })).toBeNull();
      if (heading !== null) {
        expect(screen.getByRole('heading', { name: heading })).toBeDefined();
      }
      expect(shell.requestsOf(READ_TERMS)).toEqual([]);
      removeStandInShell();
    }
  },
);

/**
 * Starts the window on `shell`, whose first session's account owes the setup of a second factor,
 * turns the app on with a code once the setup has started, and waits until the recovery codes show.
 */
async function codesShown(shell: StandInShell): Promise<void> {
  shell.replies(START_SETUP, setupStarted);
  shell.replies(TURN_ON, turnedOn);

  await startTheWindow();
  await userEvent.type(await waitFor(setupCodeBoxes), `${CODE}{Enter}`);
  await screen.findByRole('heading', { name: SAVE });
}

test(
  'startup_025_the_window_shows_accept_terms_once_the_recovery_codes_moved_on_and_not_while_they_show',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(withTerms), owingTheSetup, owingTheTerms);
    shell.replies(READ_TERMS, termsRead());
    await codesShown(shell);

    await act(() => shell.frame(opened(true)));
    await shell.sentTimes('session', 2);
    await act(async () => undefined);

    expect(screen.getByRole('heading', { name: SAVE })).toBeDefined();
    await userEvent.click(savedButton());
    expect(await screen.findByRole('heading', { name: 'Updated terms' })).toBeDefined();
  },
);

test(
  'startup_025_the_window_shows_sign_in_in_place_of_the_recovery_codes_once_it_holds_no_session_or_one_that_ended',
  IMPORT_BOUND,
  async () => {
    for (const session of [{ kind: 'none' as const }, { kind: 'ended' as const }]) {
      const shell = shellOfTheWindow(read(), owingTheSetup, session);
      await codesShown(shell);

      await act(() => shell.frame(opened(true)));

      expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
      expect(screen.queryByRole('heading', { name: SAVE })).toBeNull();
      removeStandInShell();
    }
  },
);

test(
  'startup_025_the_window_shows_verify_your_email_once_the_recovery_codes_moved_on_and_not_while_they_show',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), owingTheSetup, owingTheProof);
    await codesShown(shell);

    await act(() => shell.frame(opened(true)));
    await shell.sentTimes('session', 2);
    await act(async () => undefined);

    expect(screen.getByRole('heading', { name: SAVE })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Verify your email' })).toBeNull();
    await userEvent.click(savedButton());
    expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: SAVE })).toBeNull();
  },
);

test(
  'startup_025_the_window_shows_the_window_frame_once_the_recovery_codes_moved_on_and_not_while_they_show',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), owingTheSetup, signedIn);
    await codesShown(shell);

    await act(() => shell.frame(opened(true)));
    await shell.sentTimes('session', 2);
    await act(async () => undefined);

    expect(screen.getByRole('heading', { name: SAVE })).toBeDefined();
    expect(screen.queryByRole('button', { name: ACCOUNT_MENU })).toBeNull();
    expect(shell.requestsOf('GET /v1/users/me')).toEqual([]);
    await userEvent.click(savedButton());
    expect(await screen.findByRole('button', { name: ACCOUNT_MENU })).toBeDefined();
    expect(screen.queryByRole('heading', { name: SAVE })).toBeNull();
  },
);

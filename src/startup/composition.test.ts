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
import {
  capabilities,
  owingTheProof,
  owingTheSetup,
  owingTheTerms,
  read,
  signedIn,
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

/** Capabilities that name the terms of service. */
const withTerms: Capabilities = {
  ...capabilities,
  terms_of_service: { version: '2026-11-01', url: 'https://example.com/terms' },
};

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
      [owingTheProofToo, { ...withTerms, features: { email: false } }, null],
    ] as const) {
      const shell = shellOfTheWindow({ kind: 'signed_in', session }, given);
      shell.replies('POST /v1/users/me/second-factors/totp/setup', { kind: 'waits' });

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

test(
  'startup_025_the_window_shows_accept_terms_once_the_recovery_codes_moved_on_and_not_while_they_show',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(owingTheSetup, withTerms);
    shell.sessions(owingTheSetup, owingTheTerms);
    shell.replies('POST /v1/users/me/second-factors/totp/setup', {
      kind: 'success',
      status: 200,
      body: {
        secret: 'JBSWY3DPEHPK3PXP',
        uri: 'otpauth://totp/Workspace:owner%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=Workspace',
        expires_at: '2026-12-11T10:15:00Z',
      },
    });
    shell.replies('POST /v1/users/me/second-factors/totp/setup/confirm', {
      kind: 'success',
      status: 200,
      body: { recovery_codes: Array.from({ length: 10 }, (_, at) => `7K2M-9QXD-4T8R-HV3N-6WPC-1ZB${at}`) },
    });
    shell.replies('GET /v1/users/me/terms', {
      kind: 'success',
      status: 200,
      body: { version: '2026-11-01', url: 'https://example.com/terms', accepted_at: null },
    });

    await startTheWindow();
    const boxes = await screen.findByRole('textbox', { name: 'Code from the app' });
    await userEvent.type(boxes, '421337{Enter}');
    await screen.findByRole('heading', { name: 'Save your recovery codes' });
    await act(() =>
      shell.frame({
        event: 'stream.opened',
        data: { truncated: true, heartbeat_seconds: 25 },
        trace_id: null,
      }),
    );
    await shell.sentTimes('session', 2);
    await act(async () => undefined);

    expect(screen.getByRole('heading', { name: 'Save your recovery codes' })).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'I have saved them' }));
    expect(await screen.findByRole('heading', { name: 'Updated terms' })).toBeDefined();
  },
);

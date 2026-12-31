// What the window tests of the start share: the capabilities, the sessions and the frames
// `stream.opened` and `terms.accepted` that the stand-in for the shell gives, a read of the
// capabilities again, a stand-in that answers the start's reads of the capabilities and of the session, the start drawn on it, with
// what it draws once it has read them, and the panel that says the server can't be reached, with
// its `Try again`.

import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, type ReactNode } from 'react';
import { expect } from 'vitest';
import type { Capabilities, Frame, Session } from '../../src/contract';
import { Start, useCapabilities, useSession } from '../../src/startup';
import { draw, settled } from './draw';
import { type Reply, type SessionReply, type StandInShell, shellTakingLines, TRACE_ID } from './shell';

/** Capabilities that the copy of the contract documents, with the feature `email` on. */
export const capabilities: Capabilities = {
  features: { email: true },
  sign_in_providers: [],
  terms_of_service: null,
};

/** Capabilities that the copy of the contract documents, with the feature `email` off. */
export const emailOff: Capabilities = { ...capabilities, features: { email: false } };

/** Has the window on `shell` read the capabilities again, as where the shell says that a feature is off. */
export async function capabilitiesReadAgain(shell: StandInShell): Promise<void> {
  const read = () => shell.requestsOf('GET /v1/capabilities').length;
  const before = read();
  await act(() => shell.send('feature_disabled', null));
  await waitFor(() => expect(read()).toBe(before + 1));
  await settled();
}

/** The version of the terms of service in force, and the address where they are read. */
export const TERMS_VERSION = '2026-11-01';
export const TERMS_URL = 'https://example.com/terms';

/** Capabilities that name the terms of service of {@link TERMS_VERSION}, with the feature `email` on. */
export const withTerms: Capabilities = {
  ...capabilities,
  terms_of_service: { version: TERMS_VERSION, url: TERMS_URL },
};

/** The user whom the session signs in. */
export const USER = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

/** A session of {@link USER} whose account owes no step, as the copy of the contract documents one. */
export const aSession: Session = {
  id: '5e4d3c2b-1a09-4f8e-9d7c-6b5a49382716',
  user_id: USER,
  created_at: '2026-12-11T10:00:00Z',
  access_token_expires_at: '2026-12-11T10:00:00Z',
  refresh_token_expires_at: '2026-12-11T10:00:00Z',
  expires_at: '2026-12-11T10:00:00Z',
  authenticated_at: '2026-12-11T10:00:00Z',
  email_to_verify: null,
  email_verification_required: false,
  second_factor_setup_required: false,
  terms_acceptance_due: false,
  device_id: null,
  device_name: null,
  provider: null,
};

/** The session of {@link aSession}, but for its ID, which no session before it had, as a sign-in begins one. */
export const newSession: Session = { ...aSession, id: '8c7b6a59-4837-4261-b5a4-938271605f4e' };

/** A session that the API answered, as the shell answers it. */
type SignedIn = Extract<SessionReply, { kind: 'signed_in' }>;

/** The session of {@link aSession}, as the shell answers it. */
export const signedIn: SignedIn = { kind: 'signed_in', session: aSession };

/** The session of {@link aSession} whose account owes the proof of its email address, as the shell answers it. */
export const owingTheProof: SignedIn = {
  kind: 'signed_in',
  session: { ...aSession, email_to_verify: 'owner@example.com', email_verification_required: true },
};

/** The session of {@link aSession} whose account owes the setup of a second factor, as the shell answers it. */
export const owingTheSetup: SignedIn = {
  kind: 'signed_in',
  session: { ...aSession, second_factor_setup_required: true },
};

/**
 * The session of {@link aSession} whose account owes the proof of its email address and the setup
 * of a second factor, as the shell answers it.
 */
export const owingTheProofAndTheSetup: SignedIn = {
  kind: 'signed_in',
  session: { ...owingTheProof.session, second_factor_setup_required: true },
};

/** The session of {@link aSession} whose account owes the acceptance of the terms of service in force, as the shell answers it. */
export const owingTheTerms: SignedIn = {
  kind: 'signed_in',
  session: { ...aSession, terms_acceptance_due: true },
};

/** The frame `stream.opened` whose replay was cut short where `cut` holds, of the trace ID {@link TRACE_ID}. */
export const opened = (cut: boolean): Frame => ({
  event: 'stream.opened',
  data: { truncated: cut, heartbeat_seconds: 25 },
  trace_id: TRACE_ID,
});

/** The frame `terms.accepted` that says that the account accepted the terms of service of `version`. */
export const termsAccepted = (version: string = TERMS_VERSION): Frame => ({
  event: 'terms.accepted',
  data: { version },
  trace_id: null,
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
});

/** The words that {@link Next} shows where the session's account owes the proof of its email address. */
export const OWES_THE_PROOF = 'Owes the proof of the email address';

/** The words that {@link Next} shows where the session's account owes the setup of a second factor. */
export const OWES_THE_SECOND_FACTOR = 'Owes the setup of a second factor';

/** The answer of 200 to `GET /v1/capabilities` that gives `given`. */
export const read = (given: Capabilities = capabilities) => ({
  kind: 'success' as const,
  status: 200,
  body: given,
});

/**
 * What the start draws once it has read the capabilities and the session: whether the feature
 * `email` is on, the session, by its kind and the user whom it signs in, and whether its account
 * owes the proof of its email address and the setup of a second factor.
 */
export function Next() {
  const held = useSession();
  return (
    <>
      <p>{useCapabilities().features.email ? 'Email is on' : 'Email is off'}</p>
      <p>{held.kind === 'signed_in' ? `Signed in as ${held.session.user_id}` : `Session: ${held.kind}`}</p>
      {held.kind === 'signed_in' && held.session.email_verification_required ? <p>{OWES_THE_PROOF}</p> : null}
      {held.kind === 'signed_in' && held.session.second_factor_setup_required ? (
        <p>{OWES_THE_SECOND_FACTOR}</p>
      ) : null}
    </>
  );
}

/**
 * Draws the start, with what it draws once it has read them after it, on a stand-in for the shell
 * that takes each line of the log, gives the reads of the capabilities `replies`, and each ask for
 * the session `sessions`, or no session.
 */
export function started(replies: Reply[], ...sessions: SessionReply[]) {
  return startedOn(shellTakingLines(), replies, sessions);
}

/**
 * Draws the start as {@link started} does, with no session, on a stand-in for the shell which
 * `prepare` is given before the start's first drawing.
 */
export function startedOnPrepared(prepare: (shell: StandInShell) => void, replies: Reply[]) {
  const shell = shellTakingLines();
  prepare(shell);
  return startedOn(shell, replies, []);
}

/** Waits until the page shows the panel that says the server can't be reached, and gives its heading. */
export const panelShown = () => screen.findByRole('heading', { name: "Can't reach the server" });

/** Presses `Try again` of that panel, once the page shows it ({@link panelShown}). */
export async function tryAgainOnThePanel(): Promise<void> {
  await panelShown();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
}

/**
 * Has `shell` give the reads of the capabilities `replies`, in turn, and each ask for the session
 * the next of `sessions`, or no session where none is given.
 */
export function answerTheStart(shell: StandInShell, replies: Reply[], sessions: SessionReply[]): void {
  shell.replies('GET /v1/capabilities', ...replies);
  shell.sessions(...(sessions.length === 0 ? [{ kind: 'none' as const }] : sessions));
}

/** Draws the start as {@link started} says, on `shell`, with `next` as what it draws once it has read. */
export function startedOn(
  shell: StandInShell,
  replies: Reply[],
  sessions: SessionReply[],
  next: ReactNode = <Next />,
) {
  answerTheStart(shell, replies, sessions);
  const { root } = draw(<Start>{next}</Start>);
  return { shell, root };
}

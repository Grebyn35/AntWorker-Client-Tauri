// What the window tests of Confirm it's you's proof through a provider share: the reads of the ways in
// which the account signs in, the operation of the proof, and the dialog shown, and waiting for a
// provider's page.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect } from 'vitest';
import { ENDED, OTHERS, PROOF } from './answers';
import { expectDisabled } from './controls';
import { cancelButton, dialog, dialogShown, focusedControl, type Outcome, PROVED, sendOthers } from './proof';
import { pagesOn, withProviders } from './providers';
import type { Reply, SessionReply, StandInShell } from './shell';
import { signedInShown } from './sign_in';
import { read } from './start';

/** The operation of the proof through a provider, and the reads of the account's ways of signing in. */
export const PROVE_THROUGH = 'POST /v1/users/me/sessions/current/reauthenticate/provider';
export const IDENTITIES = 'GET /v1/users/me/identities';
export const SECOND_FACTORS = 'GET /v1/users/me/second-factors';

/** An answer of 200 that the stand-in gives. */
type Success = Extract<Reply, { kind: 'success' }>;

/** The answer of the identities of an account that is connected to `providers`, and has a password where `password`. */
export const identitiesOf = (password: boolean, ...providers: string[]): Success => ({
  kind: 'success',
  status: 200,
  body: {
    password: password
      ? { id: '3f2b8c1d-6a5e-4d7c-9b0a-1e2f3a4b5c6d', created_at: '2026-03-12T10:00:00Z' }
      : null,
    providers: providers.map((provider, at) => ({
      id: `3f2b8c1d-6a5e-4d7c-9b0a-1e2f3a4b5c7${at}`,
      provider,
      created_at: '2026-04-02T10:00:00Z',
    })),
  },
});

/** The answer of the second factors of an account that has an authenticator app where `app`. */
export const factorsOf = (app: boolean): Success => ({
  kind: 'success',
  status: 200,
  body: {
    totp: app ? { created_at: '2026-03-12T10:00:00Z', last_used_at: '2026-12-28T10:00:00Z' } : null,
    recovery_codes_left: app ? 8 : 0,
  },
});

/** What the account of a test has, and how the API answers the proof through a provider. */
interface Of {
  readonly identities?: Reply;
  readonly factors?: Reply;
  readonly proofs?: Reply[];
  readonly session?: SessionReply;
  readonly reads?: Reply[];
  /** Whether a screen reader presses the control that sends the request, and not a pointer or a key. */
  readonly byScreenReader?: boolean;
}

/**
 * Shows the dialog on a signed-in window of a deployment that lists the providers of the boards, as an
 * area's control that holds focus sends a request which is refused for a fresh proof, and gives the pages
 * that the window asks for, how the request ends, and the control. The account has a password and GitHub,
 * and no authenticator app, where the test says nothing else.
 */
export async function throughAsked({
  identities = identitiesOf(true, 'github'),
  factors = factorsOf(false),
  proofs = [{ kind: 'waits' }],
  session,
  reads = [read(withProviders)],
  byScreenReader = false,
}: Of = {}) {
  const drawn = await signedInShown(reads, session);
  drawn.shell.replies(OTHERS, PROOF, ENDED);
  drawn.shell.replies(IDENTITIES, identities);
  drawn.shell.replies(SECOND_FACTORS, factors);
  drawn.shell.replies(PROVE_THROUGH, ...proofs);
  const pages = pagesOn(drawn.shell);
  const control = focusedControl();
  if (byScreenReader) {
    // A click that no pointer made, as a screen reader's.
    control.click();
  }
  const outcome = sendOthers();
  await dialogShown();
  return { ...drawn, pages, outcome, control };
}

/** The button of the provider named `name` in the dialog, once it shows. */
export const throughButton = (name = 'GitHub') =>
  waitFor(() => within(dialog()).getByRole('button', { name: `Continue with ${name}` }));

/** Shows the dialog as {@link throughAsked} does, and presses GitHub's button, whose page then waits. */
export async function pageAsked(of?: Of) {
  const drawn = await throughAsked(of);
  await userEvent.click(await throughButton());
  await screen.findByText('Waiting for GitHub in your browser.');
  return drawn;
}

/** Shows the dialog as {@link pageAsked} does, and has the page give its answer. */
export async function pageCame(of?: Of) {
  const drawn = await pageAsked(of);
  await drawn.pages.came();
  return drawn;
}

/**
 * Fails unless the proof that `outcome`'s request waits for is under way, with a dialog that neither `Cancel` nor
 * Esc closes, and that request goes on once the API has answered the oldest proof that waits.
 */
export async function expectToPassOnceAnswered(shell: StandInShell, outcome: Outcome): Promise<void> {
  expectDisabled(cancelButton(), true);
  await userEvent.keyboard('{Escape}');
  expect(outcome.ended).toBe(false);
  await act(async () => shell.answerWaiting(PROVE_THROUGH, PROVED));
  await waitFor(() => expect(outcome.ended).toBe(true));
  expect(outcome.answer).toMatchObject({ status: 204 });
}

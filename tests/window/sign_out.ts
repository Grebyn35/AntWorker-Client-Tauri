// What the window tests of the sign-out of Verify your email, Set up authenticator and Accept terms
// share: the answers of the sign-out after which the window holds no session, and its failures, with
// what a test reads after each.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import { undrawAndRemoveStandInShell } from './draw';
import type { Reply, StandInShell } from './shell';
import { REFERENCE, refusal, SIGN_OUT, signOutAnswered, signOutLink } from './sign_in';

/** The sign-out's failure of the kind `answered`, as where the session ended on its way (STARTUP-007). */
export const signOutEndedOnItsWay: Extract<Reply, { kind: 'answered' }> = {
  kind: 'answered',
  code: 'request.unauthenticated',
};

/**
 * Fails unless the heading `Sign in` shows, and the page's body holds no element whose role is
 * `alert`, hidden or not, as each line that SIGN_IN-014 puts under that heading is (SIGN_IN-022).
 */
export async function expectSignInWithNoLine(): Promise<void> {
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
  expect(screen.queryByRole('alert', { hidden: true })).toBeNull();
}

/**
 * For the sign-out's 204, and then for {@link signOutEndedOnItsWay}, draws a screen as `shown` does,
 * presses its `Sign out`, which the stand-in answers so, and fails unless Sign in shows with no line,
 * as {@link expectSignInWithNoLine} reads it, and the screen sent one sign-out (SIGN_IN-022).
 */
export async function expectSignOutShowsSignInWithNoLine(
  shown: () => Promise<{ readonly shell: StandInShell }>,
): Promise<void> {
  for (const reply of [signOutAnswered, signOutEndedOnItsWay]) {
    const { shell } = await shown();
    shell.replies(SIGN_OUT, reply);

    await userEvent.click(signOutLink());

    await expectSignInWithNoLine();
    expect(shell.requestsOf(SIGN_OUT)).toEqual([{ operation: SIGN_OUT }]);
    undrawAndRemoveStandInShell();
  }
}

/**
 * The failures of the sign-out that {@link expectSignOutFails} gives, in their order, each with the
 * line of its toast: a refusal of 500, a refusal of `request.rate_limited` with a `Retry-After` of
 * 720 seconds, and no answer.
 */
const FAILURES: readonly (readonly [Reply, string])[] = [
  [
    refusal(500, 'request.internal_error'),
    `Nothing was changed. Try again, or quote reference ${REFERENCE}.`,
  ],
  [
    refusal(429, 'request.rate_limited', { retry_after: 720 }),
    'Too many tries. You can try again in 12 minutes.',
  ],
  [{ kind: 'no_answer' }, 'No connection'],
];

/**
 * Gives the sign-out of the screen whose heading is `heading` the failures of {@link FAILURES}, one
 * at each press of `Sign out`, and fails unless each shows the line of its toast and `Sign out` then
 * takes a press again, the toasts of the two refusals have the title `Couldn't sign out`, and the
 * screen stays (SIGN_IN-022).
 */
export async function expectSignOutFails(shell: StandInShell, heading: string): Promise<void> {
  shell.replies(SIGN_OUT, ...FAILURES.map(([reply]) => reply));

  for (const [, line] of FAILURES) {
    await userEvent.click(signOutLink());
    expect(await within(await screen.findByRole('region')).findByText(line)).toBeDefined();
    await waitFor(() => expect(signOutLink().getAttribute('aria-disabled')).toBeNull());
  }

  expect(within(screen.getByRole('region')).getAllByText("Couldn't sign out")).toHaveLength(2);
  expect(shell.requestsOf(SIGN_OUT)).toHaveLength(FAILURES.length);
  expect(screen.getByRole('heading', { name: heading })).toBeDefined();
}

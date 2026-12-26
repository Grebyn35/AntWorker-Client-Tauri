// What the window tests of the sign-out share, of Verify your email, Set up authenticator and
// Accept terms, and of the window's frame's account menu: the answers of the sign-out after which
// the window holds no session, and its failures, with the words that their toasts show and what a
// test reads after each.

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import { INTERNAL_ERROR, TOO_MANY } from './answers';
import { expectWaiting } from './controls';
import { settled, undrawAndRemoveStandInShell } from './draw';
import { NOTHING_CHANGED } from './reference';
import type { Reply, StandInShell } from './shell';
import { SIGN_OUT, signOutAnswered, signOutLink } from './sign_in';
import { menuSignOut } from './window_frame';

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

/** Signs out of the whole window by its account menu, which `shell` answers with the 204, and waits until Sign in shows. */
export async function signOutOfTheWindow(shell: StandInShell): Promise<void> {
  shell.replies(SIGN_OUT, signOutAnswered);
  await userEvent.click(await menuSignOut());
  await expectSignInWithNoLine();
  await settled();
}

/** What gives the `Sign out` that a test presses, once it shows. */
type SignOutControl = () => HTMLElement | Promise<HTMLElement>;

/** What a test of the sign-out gives {@link expectSignOutShowsSignInWithNoLine}, where it gives it. */
interface SignOutEnds {
  /** What gives the `Sign out` that the test presses: the screen's link where none is given. */
  readonly press?: SignOutControl;
  /** What gives what goes once Sign in shows, `null` once it went: nothing is read where none is given. */
  readonly gone?: () => Element | null;
}

/**
 * For the sign-out's 204, and then for {@link signOutEndedOnItsWay}, draws a screen as `shown` does,
 * presses the `Sign out` that `press` gives, which the stand-in answers so, and fails unless Sign in
 * shows with no line, as {@link expectSignInWithNoLine} reads it, what `gone` gives has gone, and
 * the screen sent one sign-out (SIGN_IN-022, SIGN_IN-056).
 */
export async function expectSignOutShowsSignInWithNoLine(
  shown: () => Promise<{ readonly shell: StandInShell }>,
  { press = signOutLink, gone }: SignOutEnds = {},
): Promise<void> {
  for (const reply of [signOutAnswered, signOutEndedOnItsWay]) {
    const { shell } = await shown();
    shell.replies(SIGN_OUT, reply);

    await userEvent.click(await press());

    await expectSignInWithNoLine();
    expect(shell.requestsOf(SIGN_OUT)).toEqual([{ operation: SIGN_OUT }]);
    if (gone !== undefined) {
      expect(gone()).toBeNull();
    }
    undrawAndRemoveStandInShell();
  }
}

/**
 * A failure of the sign-out that a test gives, with words that its toast shows: the line of the
 * toast of a refusal (SHELL-059, SHELL-064), or the title of the toast of no answer (SHELL-060).
 */
type Failure = readonly [Reply, string];

/** The sign-out's refusal of 500, with the line of its toast, {@link NOTHING_CHANGED} (SHELL-059). */
export const REFUSED_WITH_500: Failure = [INTERNAL_ERROR, NOTHING_CHANGED];

/**
 * The sign-out's refusal of `request.rate_limited` with a `Retry-After` of 720 seconds, with the
 * line of its toast (SHELL-064), whose words the window's frame shows under its `Sign out` in the
 * toast's place (NAVIGATION-008).
 */
export const TOO_MANY_TRIES: Failure = [TOO_MANY, 'Too many tries. You can try again in 12 minutes.'];

/** No answer to the sign-out, with the title of its toast, `No connection` (SHELL-060). */
export const NO_ANSWER: Failure = [{ kind: 'no_answer' }, 'No connection'];

/**
 * The failures of the sign-out that {@link expectSignOutFails} gives where it is given none, in
 * their order, each with words that its toast shows: {@link REFUSED_WITH_500},
 * {@link TOO_MANY_TRIES} and {@link NO_ANSWER}.
 */
const FAILURES: readonly Failure[] = [REFUSED_WITH_500, TOO_MANY_TRIES, NO_ANSWER];

/** What a test of the sign-out gives {@link expectSignOutFails}, where it gives it. */
interface SignOutFails {
  /** What gives the `Sign out` that the test presses: the screen's link where none is given. */
  readonly press?: SignOutControl;
  /**
   * The failures, in their order, each with words that its toast shows: {@link FAILURES} where none
   * are given.
   */
  readonly failures?: readonly Failure[];
  /** How many of their toasts have the title `Couldn't sign out`: 2 where none is given, those of {@link FAILURES}' refusals. */
  readonly titled?: number;
}

/**
 * Gives the sign-out `failures`, one at each press of the `Sign out` that `press` gives, and fails
 * unless each shows a toast with the words that the failure holds and that `Sign out` then takes a
 * press again, `titled` of the toasts have the title `Couldn't sign out`, the screen sent a sign-out
 * for each failure, and, where `heading` isn't `null`, the screen whose heading it is stays
 * (SIGN_IN-022, SIGN_IN-056).
 */
export async function expectSignOutFails(
  shell: StandInShell,
  heading: string | null,
  { press = signOutLink, failures = FAILURES, titled = 2 }: SignOutFails = {},
): Promise<void> {
  shell.replies(SIGN_OUT, ...failures.map(([reply]) => reply));

  for (const [, words] of failures) {
    await userEvent.click(await press());
    expect(await within(await screen.findByRole('region')).findByText(words)).toBeDefined();
    await waitFor(async () => expectWaiting(await press(), false));
  }

  expect(within(screen.getByRole('region')).getAllByText("Couldn't sign out")).toHaveLength(titled);
  expect(shell.requestsOf(SIGN_OUT)).toHaveLength(failures.length);
  if (heading !== null) {
    expect(screen.getByRole('heading', { name: heading })).toBeDefined();
  }
}

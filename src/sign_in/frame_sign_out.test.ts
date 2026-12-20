import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import { REFERENCE, refusal, SIGN_OUT, signOutAnswered } from '../../tests/window/sign_in';
import { expectSignInWithNoLine, signOutEndedOnItsWay } from '../../tests/window/sign_out';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { openAccountMenu } from '../../tests/window/window_frame';

afterEach(removeStandInShell);

/** Starts the window on a session that owes no step, and gives its stand-in once the window's frame shows. */
async function frameShown(): Promise<StandInShell> {
  const shell = shellOfTheWindow(read(), signedIn);
  await startTheWindow();
  await screen.findByRole('button', { name: 'Olivia Owner, account menu' });
  return shell;
}

/** The account menu's `Sign out`, once the menu is open, which this opens where it isn't (`openAccountMenu`). */
async function menuSignOut(): Promise<HTMLElement> {
  const menu = screen.queryByRole('dialog') ?? (await openAccountMenu());
  return within(menu).getByRole('button', { name: 'Sign out' });
}

test(
  'sign_in_056_the_sign_out_of_the_account_menu_ends_the_session_by_its_204_or_on_its_way_and_sign_in_shows',
  IMPORT_BOUND,
  async () => {
    for (const reply of [signOutAnswered, signOutEndedOnItsWay]) {
      const shell = await frameShown();
      shell.replies(SIGN_OUT, reply);

      await userEvent.click(await menuSignOut());

      await expectSignInWithNoLine();
      expect(shell.requestsOf(SIGN_OUT)).toEqual([{ operation: SIGN_OUT }]);
      expect(screen.queryByRole('button', { name: 'Olivia Owner, account menu' })).toBeNull();
      removeStandInShell();
    }
  },
);

test(
  'sign_in_056_a_sign_out_of_the_account_menu_that_fails_shows_its_toast_and_the_window_s_frame_stays',
  IMPORT_BOUND,
  async () => {
    const failures = [
      [
        refusal(500, 'request.internal_error'),
        `Nothing was changed. Try again, or quote reference ${REFERENCE}.`,
      ],
      [{ kind: 'no_answer' as const }, 'No connection'],
    ] as const;
    const shell = await frameShown();
    shell.replies(SIGN_OUT, ...failures.map(([reply]) => reply));

    for (const [, line] of failures) {
      await userEvent.click(await menuSignOut());
      expect(await within(await screen.findByRole('region')).findByText(line)).toBeDefined();
      await waitFor(async () => expect((await menuSignOut()).getAttribute('aria-disabled')).toBeNull());
    }

    expect(within(screen.getByRole('region')).getAllByText("Couldn't sign out")).toHaveLength(1);
    expect(shell.requestsOf(SIGN_OUT)).toHaveLength(failures.length);
    await userEvent.keyboard('{Escape}');
    expect(await screen.findByRole('button', { name: 'Olivia Owner, account menu' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
  },
);

test(
  'sign_in_056_a_sign_out_of_the_account_menu_refused_with_too_many_tries_and_no_retry_after_shows_its_toast_and_the_window_s_frame_stays',
  IMPORT_BOUND,
  async () => {
    const shell = await frameShown();
    shell.replies(SIGN_OUT, refusal(429, 'request.rate_limited'));

    await userEvent.click(await menuSignOut());

    const toasts = await screen.findByRole('region');
    expect(await within(toasts).findByText("Couldn't sign out")).toBeDefined();
    expect(
      within(toasts).getByText(`Nothing was changed. Try again, or quote reference ${REFERENCE}.`),
    ).toBeDefined();
    expect(screen.queryByText(/^Too many tries/)).toBeNull();
    await waitFor(async () => expect((await menuSignOut()).getAttribute('aria-disabled')).toBeNull());
    expect(shell.requestsOf(SIGN_OUT)).toHaveLength(1);
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
  },
);

test(
  'sign_in_056_a_sign_out_of_the_account_menu_refused_with_a_wait_shows_no_toast_and_gives_the_window_s_frame_its_wait',
  IMPORT_BOUND,
  async () => {
    const shell = await frameShown();
    shell.replies(SIGN_OUT, refusal(429, 'request.rate_limited', { retry_after: 720 }));

    await userEvent.click(await menuSignOut());

    expect(await screen.findByText('Too many tries. You can try again in 12 minutes.')).toBeDefined();
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByText("Couldn't sign out")).toBeNull();
    expect(shell.requestsOf(SIGN_OUT)).toHaveLength(1);
  },
);

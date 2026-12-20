import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { settled } from '../../tests/window/draw';
import { expectWorking } from '../../tests/window/page';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import { NOTHING_CHANGED, refusal, SIGN_OUT } from '../../tests/window/sign_in';
import {
  expectSignOutFails,
  expectSignOutShowsSignInWithNoLine,
  NO_ANSWER,
  REFUSED_WITH_500,
  TOO_MANY_TRIES,
} from '../../tests/window/sign_out';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { accountControlShown, accountMenuOf, menuSignOut } from '../../tests/window/window_frame';

afterEach(removeStandInShell);

/** Starts the window on a session that owes no step, and gives its stand-in once the window's frame shows. */
async function windowFrameShown(): Promise<{ readonly shell: StandInShell }> {
  const shell = shellOfTheWindow(read(), signedIn);
  await startTheWindow();
  await accountControlShown();
  return { shell };
}

test(
  'sign_in_056_the_sign_out_of_the_account_menu_ends_the_session_by_its_204_or_on_its_way_and_sign_in_shows',
  IMPORT_BOUND,
  async () => {
    await expectSignOutShowsSignInWithNoLine(windowFrameShown, {
      press: menuSignOut,
      gone: () => screen.queryByRole('button', { name: accountMenuOf() }),
    });
  },
);

test(
  'sign_in_056_the_sign_out_of_the_account_menu_ends_once_its_request_has_ended',
  IMPORT_BOUND,
  async () => {
    const { shell } = await windowFrameShown();
    shell.replies(SIGN_OUT, { kind: 'waits' });

    await userEvent.click(await menuSignOut());
    await waitFor(() => expect(shell.requestsOf(SIGN_OUT)).toHaveLength(1));
    await settled();

    expectWorking(await menuSignOut(), true);
    shell.answerWaiting(SIGN_OUT, INTERNAL_ERROR);
    expect(await within(await screen.findByRole('region')).findByText(NOTHING_CHANGED)).toBeDefined();
    await waitFor(async () => expectWorking(await menuSignOut(), false));
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
  },
);

test(
  'sign_in_056_a_sign_out_of_the_account_menu_that_fails_shows_its_toast_and_the_window_s_frame_stays',
  IMPORT_BOUND,
  async () => {
    const { shell } = await windowFrameShown();

    await expectSignOutFails(shell, null, {
      press: menuSignOut,
      failures: [REFUSED_WITH_500, NO_ANSWER],
      titled: 1,
    });

    await userEvent.keyboard('{Escape}');
    expect(await accountControlShown()).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
  },
);

test(
  'sign_in_056_a_sign_out_of_the_account_menu_refused_with_too_many_tries_and_no_retry_after_shows_its_toast_and_the_window_s_frame_stays',
  IMPORT_BOUND,
  async () => {
    const { shell } = await windowFrameShown();

    await expectSignOutFails(shell, null, {
      press: menuSignOut,
      failures: [[refusal(429, 'request.rate_limited'), NOTHING_CHANGED]],
      titled: 1,
    });

    expect(screen.queryByText(/^Too many tries/)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
  },
);

test(
  'sign_in_056_a_sign_out_of_the_account_menu_refused_with_a_wait_shows_no_toast_and_gives_the_window_s_frame_its_wait',
  IMPORT_BOUND,
  async () => {
    const { shell } = await windowFrameShown();
    const [tooManyTries, words] = TOO_MANY_TRIES;
    shell.replies(SIGN_OUT, tooManyTries);

    await userEvent.click(await menuSignOut());

    expect(await screen.findByText(words)).toBeDefined();
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByText("Couldn't sign out")).toBeNull();
    expect(shell.requestsOf(SIGN_OUT)).toHaveLength(1);
  },
);

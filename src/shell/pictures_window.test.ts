import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { SIGN_OUT } from '../../tests/window/answers';
import { isHeld, settled } from '../../tests/window/draw';
import { AVATAR_PATH, pictureBytes, pictureShownIn } from '../../tests/window/pictures';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import { signOutAnswered } from '../../tests/window/sign_in';
import { expectSignInWithNoLine } from '../../tests/window/sign_out';
import { owingTheProof, read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { accountControlShown, menuSignOut } from '../../tests/window/window_frame';
import { accountReadWith } from '../../tests/window/window_frame_reads';

afterEach(removeStandInShell);

/**
 * Starts the window on `shell`, whose frame shows the account's picture, and gives the address at
 * which the window holds the picture, once the account's control shows it.
 */
async function pictureOfTheFrame(shell: StandInShell): Promise<string> {
  shell.replies('GET /v1/users/me', accountReadWith({ avatar_url: AVATAR_PATH }));
  shell.answer('picture', () => pictureBytes('Olivia'));
  await startTheWindow();
  const control = await accountControlShown();
  await waitFor(() => expect(pictureShownIn(control)).toMatch(/^blob:/));
  return pictureShownIn(control) ?? '';
}

test(
  'shell_091_the_window_drops_the_pictures_of_the_window_s_frame_once_a_sign_out_takes_it_away',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    const address = await pictureOfTheFrame(shell);
    shell.replies(SIGN_OUT, signOutAnswered);

    await userEvent.click(await menuSignOut());

    await expectSignInWithNoLine();
    await settled();
    expect(isHeld(address)).toBe(false);
  },
);

test(
  'shell_091_the_window_drops_them_too_once_a_step_that_the_account_owes_takes_the_window_s_frame_s_place',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    const address = await pictureOfTheFrame(shell);
    shell.sessions(owingTheProof);

    await act(async () => shell.send('step_owed', null));

    await screen.findByRole('heading', { name: 'Verify your email' });
    await settled();
    expect(isHeld(address)).toBe(false);
  },
);

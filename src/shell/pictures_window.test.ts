import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { isHeld, settled } from '../../tests/window/draw';
import { accountReadWith } from '../../tests/window/frame_reads';
import { AVATAR_PATH, pictureBytes } from '../../tests/window/pictures';
import { removeStandInShell } from '../../tests/window/shell';
import { SIGN_OUT, signOutAnswered } from '../../tests/window/sign_in';
import { expectSignInWithNoLine } from '../../tests/window/sign_out';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { openAccountMenu } from '../../tests/window/window_frame';

afterEach(removeStandInShell);

test(
  'shell_091_the_window_drops_the_pictures_of_the_window_s_frame_once_a_sign_out_takes_it_away',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies('GET /v1/users/me', accountReadWith({ avatar_url: AVATAR_PATH }));
    shell.answer('picture', () => pictureBytes('Olivia'));
    await startTheWindow();
    const control = await screen.findByRole('button', { name: 'Olivia Owner, account menu' });
    await waitFor(() => expect(control.querySelector('img')?.getAttribute('src')).toMatch(/^blob:/));
    const address = control.querySelector('img')?.getAttribute('src') ?? '';
    shell.replies(SIGN_OUT, signOutAnswered);

    await userEvent.click(within(await openAccountMenu()).getByRole('button', { name: 'Sign out' }));

    await expectSignInWithNoLine();
    await settled();
    expect(isHeld(address)).toBe(false);
  },
);

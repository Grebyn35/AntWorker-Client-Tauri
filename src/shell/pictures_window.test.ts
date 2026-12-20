import { waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { SIGN_OUT } from '../../tests/window/answers';
import { isHeld, settled } from '../../tests/window/draw';
import { AVATAR_PATH, pictureBytes, pictureShownIn } from '../../tests/window/pictures';
import { removeStandInShell } from '../../tests/window/shell';
import { signOutAnswered } from '../../tests/window/sign_in';
import { expectSignInWithNoLine } from '../../tests/window/sign_out';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { accountControlShown, menuSignOut } from '../../tests/window/window_frame';
import { accountReadWith } from '../../tests/window/window_frame_reads';

afterEach(removeStandInShell);

test(
  'shell_091_the_window_drops_the_pictures_of_the_window_s_frame_once_a_sign_out_takes_it_away',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies('GET /v1/users/me', accountReadWith({ avatar_url: AVATAR_PATH }));
    shell.answer('picture', () => pictureBytes('Olivia'));
    await startTheWindow();
    const control = await accountControlShown();
    await waitFor(() => expect(pictureShownIn(control)).toMatch(/^blob:/));
    const address = pictureShownIn(control) ?? '';
    shell.replies(SIGN_OUT, signOutAnswered);

    await userEvent.click(await menuSignOut());

    await expectSignInWithNoLine();
    await settled();
    expect(isHeld(address)).toBe(false);
  },
);

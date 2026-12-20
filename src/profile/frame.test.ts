import { screen, waitFor, within } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { accountRead, accountReadWith, THE_ACCOUNT, userUpdated } from '../../tests/window/frame_reads';
import { AVATAR_PATH, picturesOfPaths } from '../../tests/window/pictures';
import { removeStandInShell } from '../../tests/window/shell';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { openAccountMenu } from '../../tests/window/window_frame';

afterEach(removeStandInShell);

/** The path of another picture of the person's, which they set on another device. */
const NEW_AVATAR_PATH = '/v1/public/avatars/2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d';

/** The address of the picture that the account's control shows, once the window's frame shows. */
async function pictureShown(): Promise<string | null | undefined> {
  const control = await screen.findByRole('button', { name: 'Olivia Owner, account menu' });
  return control.querySelector('img')?.getAttribute('src');
}

test(
  'profile_001_the_windows_frame_shows_the_name_and_the_address_that_the_read_of_the_account_holds',
  IMPORT_BOUND,
  async () => {
    shellOfTheWindow(read(), signedIn);

    await startTheWindow();

    const menu = await openAccountMenu(THE_ACCOUNT.name);
    expect(within(menu).getByText(THE_ACCOUNT.name)).toBeDefined();
    expect(within(menu).getByText(THE_ACCOUNT.email)).toBeDefined();
  },
);

test(
  'profile_002_after_a_read_again_the_windows_frame_shows_the_name_and_the_address_of_its_answer',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies(
      'GET /v1/users/me',
      accountRead,
      accountReadWith({ name: 'Olivia Smith', email: 'olivia.smith@example.com' }),
    );
    await startTheWindow();
    await screen.findByRole('button', { name: `${THE_ACCOUNT.name}, account menu` });

    await act(() => shell.frame(userUpdated));

    const menu = await openAccountMenu('Olivia Smith');
    expect(within(menu).getByText('Olivia Smith')).toBeDefined();
    expect(within(menu).getByText('olivia.smith@example.com')).toBeDefined();
    expect(within(menu).queryByText(THE_ACCOUNT.email)).toBeNull();
  },
);

test('profile_004_the_windows_frame_shows_the_picture_of_the_accounts_avatar_url', IMPORT_BOUND, async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies('GET /v1/users/me', accountReadWith({ avatar_url: AVATAR_PATH }));
  picturesOfPaths(shell);

  await startTheWindow();

  await waitFor(async () => expect(await pictureShown()).toMatch(/^blob:/));
  expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }]);
});

test(
  'profile_004_the_windows_frame_asks_for_no_picture_where_the_account_has_no_avatar_url',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    picturesOfPaths(shell);

    await startTheWindow();

    expect(await pictureShown()).toBeUndefined();
    expect(shell.inputsOf('picture')).toEqual([]);
  },
);

test(
  'profile_004_a_read_again_that_gives_another_avatar_url_has_the_window_s_frame_show_that_picture',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies(
      'GET /v1/users/me',
      accountReadWith({ avatar_url: AVATAR_PATH }),
      accountReadWith({ avatar_url: NEW_AVATAR_PATH }),
    );
    picturesOfPaths(shell);
    await startTheWindow();
    await waitFor(async () => expect(await pictureShown()).toMatch(/^blob:/));
    const first = await pictureShown();

    await act(() => shell.frame(userUpdated));

    await waitFor(() =>
      expect(shell.inputsOf('picture')).toEqual([{ path: AVATAR_PATH }, { path: NEW_AVATAR_PATH }]),
    );
    await waitFor(async () => expect(await pictureShown()).not.toBe(first));
    expect(await pictureShown()).toMatch(/^blob:/);
  },
);

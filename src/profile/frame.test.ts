import { screen, waitFor } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { THE_ACCOUNT, userUpdated } from '../../tests/window/frame_reads';
import { AVATAR_PATH, pictureBytes } from '../../tests/window/pictures';
import { removeStandInShell, type StandInShell } from '../../tests/window/shell';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';

afterEach(removeStandInShell);

/** The path of another picture of the person's, which they set on another device. */
const NEW_AVATAR_PATH = '/v1/public/avatars/2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d';

/** The address of the picture that the account's control shows, once the window's frame shows. */
async function pictureShown(): Promise<string | null | undefined> {
  const control = await screen.findByRole('button', { name: 'Olivia Owner, account menu' });
  return control.querySelector('img')?.getAttribute('src');
}

/** Has `shell` answer each ask for a picture with bytes of its own path. */
function picturesOfPaths(shell: StandInShell): void {
  shell.answer('picture', (input) => pictureBytes((input as { path: string }).path));
}

test('profile_004_the_windows_frame_shows_the_picture_of_the_accounts_avatar_url', IMPORT_BOUND, async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies('GET /v1/users/me', {
    kind: 'success',
    status: 200,
    body: { ...THE_ACCOUNT, avatar_url: AVATAR_PATH },
  });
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
  'profile_004_a_read_again_that_gives_another_avatar_url_has_the_frame_show_that_picture',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies(
      'GET /v1/users/me',
      { kind: 'success', status: 200, body: { ...THE_ACCOUNT, avatar_url: AVATAR_PATH } },
      { kind: 'success', status: 200, body: { ...THE_ACCOUNT, avatar_url: NEW_AVATAR_PATH } },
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

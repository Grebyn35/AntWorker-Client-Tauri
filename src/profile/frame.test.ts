import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { accountRead, THE_ACCOUNT, userUpdated } from '../../tests/window/frame_reads';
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

/** The account menu of the account named `name`, which a press of its control opens, once the window's frame shows. */
async function accountMenu(name: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name: `${name}, account menu` }));
  return screen.findByRole('dialog', { name: `${name}, account menu` });
}

/** Has `shell` answer each ask for a picture with bytes of its own path. */
function picturesOfPaths(shell: StandInShell): void {
  shell.answer('picture', (input) => pictureBytes((input as { path: string }).path));
}

test(
  'profile_001_the_windows_frame_shows_the_name_and_the_address_that_the_read_of_the_account_holds',
  IMPORT_BOUND,
  async () => {
    shellOfTheWindow(read(), signedIn);

    await startTheWindow();

    const menu = await accountMenu(THE_ACCOUNT.name);
    expect(within(menu).getByText(THE_ACCOUNT.name)).toBeDefined();
    expect(within(menu).getByText(THE_ACCOUNT.email)).toBeDefined();
  },
);

test(
  'profile_002_after_a_read_again_the_windows_frame_shows_the_name_and_the_address_of_its_answer',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    const changed = { ...THE_ACCOUNT, name: 'Olivia Smith', email: 'olivia.smith@example.com' };
    shell.replies('GET /v1/users/me', accountRead, { kind: 'success', status: 200, body: changed });
    await startTheWindow();
    await screen.findByRole('button', { name: `${THE_ACCOUNT.name}, account menu` });

    await act(() => shell.frame(userUpdated));

    const menu = await accountMenu('Olivia Smith');
    expect(within(menu).getByText('Olivia Smith')).toBeDefined();
    expect(within(menu).getByText('olivia.smith@example.com')).toBeDefined();
    expect(within(menu).queryByText(THE_ACCOUNT.email)).toBeNull();
  },
);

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

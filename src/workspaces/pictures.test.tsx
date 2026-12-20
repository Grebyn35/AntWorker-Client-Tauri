import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ACME,
  ACME_LABS,
  SIDE_PROJECT,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/frame_reads';
import { expectAccessible } from '../../tests/window/page';
import { pictureBytes, WORKSPACE_PICTURE_PATH } from '../../tests/window/pictures';
import type { StandInShell } from '../../tests/window/shell';
import { read, signedIn } from '../../tests/window/start';
import { control, drawControl, openSwitcher, rowsShown, shellReplying } from '../../tests/window/switcher';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import type { WorkspaceItem } from '../contract';

afterEach(undrawAndRemoveStandInShell);

/** The path of Acme Labs' picture. */
const LABS_PICTURE_PATH = '/v1/public/workspace-pictures/5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e8f';

/** The path of the picture that Acme's owner set on another device. */
const NEW_PICTURE_PATH = '/v1/public/workspace-pictures/8e9f0a1b-2c3d-4e5f-9a6b-7c8d9e0f1a2b';

/** Acme, with its picture. */
const ACME_PICTURED: WorkspaceItem = { ...ACME, picture_url: WORKSPACE_PICTURE_PATH };

/** Has `shell` answer each ask for a picture with bytes of its own path. */
function picturesOfPaths(shell: StandInShell): void {
  shell.answer('picture', (input) => pictureBytes((input as { path: string }).path));
}

/** The picture's address that `tile` shows, or `undefined` where it shows none. */
function pictureOf(tile: Element | null | undefined): string | undefined {
  return tile?.querySelector('img')?.getAttribute('src') ?? undefined;
}

/** The tile of the workspace's control of the workspace named `name`, Acme where none is given. */
function controlTile(name?: string): Element | null {
  return control(name).querySelector('.sidebar__tile');
}

/** The tiles of the switcher's rows, in their order. */
function rowTiles(switcher: HTMLElement): (Element | null)[] {
  return within(switcher)
    .getAllByRole('option')
    .map((row) => row.querySelector('[aria-hidden="true"]'));
}

test('workspaces_022_the_controls_tile_shows_the_open_workspaces_picture_once_the_window_holds_it', async () => {
  const shell = shellReplying(workspacesRead(ACME_PICTURED));
  picturesOfPaths(shell);
  await drawControl(shell, ACME_PICTURED);

  await waitFor(() => expect(pictureOf(controlTile())).toMatch(/^blob:/));

  expect(controlTile()?.textContent).toBe('');
  expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }]);
});

test('workspaces_022_the_controls_tile_shows_the_first_letter_in_capitals_while_the_picture_is_read_and_where_there_is_none', async () => {
  const shell = shellReplying(workspacesRead(ACME_PICTURED));
  shell.answer('picture', () => new Promise(() => undefined));
  await drawControl(shell, ACME_PICTURED);

  expect(pictureOf(controlTile())).toBeUndefined();
  expect(controlTile()?.textContent).toBe('A');
  undrawAndRemoveStandInShell();
  const plain = shellReplying(workspacesRead(ACME_LABS));
  plain.answer('picture', () => pictureBytes('Acme'));
  await drawControl(plain, ACME_LABS);
  expect(pictureOf(controlTile(ACME_LABS.name))).toBeUndefined();
  expect(controlTile(ACME_LABS.name)?.textContent).toBe('A');
  expect(plain.inputsOf('picture')).toEqual([]);
});

test('workspaces_022_the_controls_tile_shows_the_first_letter_where_the_window_couldnt_draw_the_picture', async () => {
  const shell = shellReplying(workspacesRead(ACME_PICTURED));
  shell.answer('picture', () => Promise.reject({ kind: 'undocumented' }));
  await drawControl(shell, ACME_PICTURED);
  await waitFor(() => expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }]));
  await act(() => new Promise((turned) => setTimeout(turned, 0)));

  expect(pictureOf(controlTile())).toBeUndefined();
  expect(controlTile()?.textContent).toBe('A');
});

test('workspaces_022_each_row_of_the_switcher_shows_its_workspaces_picture_or_its_first_letter', async () => {
  const labs: WorkspaceItem = { ...ACME_LABS, picture_url: LABS_PICTURE_PATH };
  const shell = shellReplying(workspacesRead(ACME_PICTURED, SIDE_PROJECT, labs));
  picturesOfPaths(shell);
  await drawControl(shell, ACME_PICTURED);
  await waitFor(() => expect(pictureOf(controlTile())).toMatch(/^blob:/));

  const switcher = await openSwitcher();
  expect(await rowsShown(3)).toEqual([ACME.name, SIDE_PROJECT.name, ACME_LABS.name]);
  const tiles = rowTiles(switcher);
  await waitFor(() => expect(pictureOf(tiles[2])).toMatch(/^blob:/));

  expect(pictureOf(tiles[0])).toBe(pictureOf(controlTile()));
  expect([pictureOf(tiles[1]), tiles[1]?.textContent]).toEqual([undefined, 'S']);
  expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }, { path: LABS_PICTURE_PATH }]);
  await expectAccessible(switcher);
});

test('workspaces_022_a_rows_tile_shows_the_first_letter_in_capitals_while_its_picture_is_read_where_the_window_couldnt_draw_it_and_where_it_has_none', async () => {
  const labs: WorkspaceItem = { ...ACME_LABS, picture_url: LABS_PICTURE_PATH };
  const side: WorkspaceItem = { ...SIDE_PROJECT, name: 'side project' };
  const asks = [() => new Promise(() => undefined), () => Promise.reject({ kind: 'undocumented' })];
  for (const ask of asks) {
    const shell = shellReplying(workspacesRead(labs, side));
    shell.answer('picture', ask);
    await drawControl(shell);
    const switcher = await openSwitcher();
    expect(await rowsShown(2)).toEqual([ACME_LABS.name, 'side project']);
    await waitFor(() => expect(shell.inputsOf('picture')).toEqual([{ path: LABS_PICTURE_PATH }]));
    await settled();

    const tiles = rowTiles(switcher);
    expect(tiles.map((tile) => [pictureOf(tile), tile?.textContent])).toEqual([
      [undefined, 'A'],
      [undefined, 'S'],
    ]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_022_the_switcher_opened_again_shows_its_rows_pictures_with_no_read_again', async () => {
  const labs: WorkspaceItem = { ...ACME_LABS, picture_url: LABS_PICTURE_PATH };
  const shell = shellReplying(workspacesRead(ACME_PICTURED, labs));
  picturesOfPaths(shell);
  await drawControl(shell, ACME_PICTURED);
  const first = await openSwitcher();
  await waitFor(() => expect(pictureOf(within(first).getAllByRole('option')[1])).toMatch(/^blob:/));
  const shown = pictureOf(within(first).getAllByRole('option')[1]);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  const again = await openSwitcher();
  expect(await rowsShown(2)).toEqual([ACME.name, ACME_LABS.name]);

  expect(pictureOf(within(again).getAllByRole('option')[1])).toBe(shown);
  expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }, { path: LABS_PICTURE_PATH }]);
});

test(
  'workspaces_022_a_read_again_that_gives_the_open_workspace_another_picture_has_the_control_show_it',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies('GET /v1/workspaces', workspacesRead(ACME_PICTURED));
    shell.replies(
      'GET /v1/workspaces/{workspace_id}',
      workspaceRead(ACME, { picture_url: NEW_PICTURE_PATH }),
    );
    picturesOfPaths(shell);
    await startTheWindow();
    const button = await screen.findByRole('button', { name: 'Acme, switch workspace' });
    await waitFor(() => expect(pictureOf(button.querySelector('.sidebar__tile'))).toMatch(/^blob:/));
    const first = pictureOf(button.querySelector('.sidebar__tile'));

    await act(() => shell.frame(workspaceUpdated(ACME.id)));

    await waitFor(() =>
      expect(shell.inputsOf('picture')).toEqual([
        { path: WORKSPACE_PICTURE_PATH },
        { path: NEW_PICTURE_PATH },
      ]),
    );
    await waitFor(() => expect(pictureOf(button.querySelector('.sidebar__tile'))).not.toBe(first));
    expect(pictureOf(button.querySelector('.sidebar__tile'))).toMatch(/^blob:/);
  },
);

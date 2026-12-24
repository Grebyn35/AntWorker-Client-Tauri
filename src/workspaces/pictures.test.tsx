import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import {
  pictureBytes,
  pictureShownIn,
  picturesOfPaths,
  WORKSPACE_PICTURE_PATH,
} from '../../tests/window/pictures';
import type { StandInShell } from '../../tests/window/shell';
import { answersHeld } from '../../tests/window/shows_picture';
import { read, signedIn } from '../../tests/window/start';
import { control, drawControl, openSwitcher, rowsShown, rowTiles, tileOf } from '../../tests/window/switcher';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import {
  ACME,
  ACME_LABS,
  SIDE_PROJECT,
  workspaceRead,
  workspacesRead,
  workspaceUpdated,
} from '../../tests/window/window_frame_reads';
import { BY_ID, LIST, shellReplying } from '../../tests/window/workspace_again';
import type { WorkspaceItem } from '../contract';

afterEach(undrawAndRemoveStandInShell);

/** The path of Acme Labs' picture. */
const LABS_PICTURE_PATH = '/v1/public/workspace-pictures/5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e8f';

/** The path of the picture that Acme's owner set on another device. */
const NEW_PICTURE_PATH = '/v1/public/workspace-pictures/8e9f0a1b-2c3d-4e5f-9a6b-7c8d9e0f1a2b';

/** Acme, with its picture. */
const ACME_PICTURED: WorkspaceItem = { ...ACME, picture_url: WORKSPACE_PICTURE_PATH };

/** The workspace acme labs, with its picture. */
const LABS_PICTURED: WorkspaceItem = { ...ACME_LABS, picture_url: LABS_PICTURE_PATH };

/** The tile of the workspace's control of the workspace named `name`, Acme where none is given. */
function controlTile(name?: string): Element | null {
  return tileOf(control(name));
}

/** Has `shell` fail each ask for a picture as one whose answer the copy of the contract doesn't document. */
function picturesUndocumented(shell: StandInShell): void {
  shell.answer('picture', () => Promise.reject({ kind: 'undocumented' }));
}

test('workspaces_022_the_controls_tile_shows_the_open_workspaces_picture_once_the_window_holds_it', async () => {
  const shell = shellReplying(workspacesRead(ACME_PICTURED));
  picturesOfPaths(shell);
  await drawControl(shell, ACME_PICTURED);

  await waitFor(() => expect(pictureShownIn(controlTile())).toMatch(/^blob:/));

  expect(controlTile()?.textContent).toBe('');
  expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }]);
});

test('workspaces_022_the_controls_tile_shows_the_first_letter_in_capitals_while_the_picture_is_read_and_where_there_is_none', async () => {
  const shell = shellReplying(workspacesRead(ACME_PICTURED));
  answersHeld(shell);
  await drawControl(shell, ACME_PICTURED);

  expect(pictureShownIn(controlTile())).toBeUndefined();
  expect(controlTile()?.textContent).toBe('A');
  undrawAndRemoveStandInShell();
  const plain = shellReplying(workspacesRead(ACME_LABS));
  plain.answer('picture', () => pictureBytes('Acme'));
  await drawControl(plain, ACME_LABS);
  expect(pictureShownIn(controlTile(ACME_LABS.name))).toBeUndefined();
  expect(controlTile(ACME_LABS.name)?.textContent).toBe('A');
  expect(plain.inputsOf('picture')).toEqual([]);
});

test('workspaces_022_the_controls_tile_and_a_rows_tile_show_the_first_letter_of_a_name_that_starts_with_spaces_or_with_an_emoji', async () => {
  // The copy of the contract's `WorkspaceName` is any text of 1 to 255 characters.
  for (const [name, read, letter] of [
    ['  side project', 'side project', 'S'],
    ['👩\u200d🚀 crew', '👩\u200d🚀 crew', '👩\u200d🚀'],
  ] as const) {
    const named: WorkspaceItem = { ...SIDE_PROJECT, name };
    await drawControl(shellReplying(workspacesRead(ACME, named)), named);

    expect(controlTile(read)?.textContent).toBe(letter);
    const switcher = await openSwitcher(control(read));
    await waitFor(() => expect(within(switcher).getAllByRole('option')).toHaveLength(2));
    expect(rowTiles(switcher).map((tile) => tile?.textContent)).toEqual(['A', letter]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_022_the_controls_tile_shows_the_first_letter_where_the_window_couldnt_draw_the_picture', async () => {
  const shell = shellReplying(workspacesRead(ACME_PICTURED));
  picturesUndocumented(shell);
  await drawControl(shell, ACME_PICTURED);
  await waitFor(() => expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }]));
  await settled();

  expect(pictureShownIn(controlTile())).toBeUndefined();
  expect(controlTile()?.textContent).toBe('A');
});

test('workspaces_022_each_row_of_the_switcher_shows_its_workspaces_picture_or_its_first_letter', async () => {
  const shell = shellReplying(workspacesRead(ACME_PICTURED, SIDE_PROJECT, LABS_PICTURED));
  picturesOfPaths(shell);
  await drawControl(shell, ACME_PICTURED);
  await waitFor(() => expect(pictureShownIn(controlTile())).toMatch(/^blob:/));

  const switcher = await openSwitcher();
  expect(await rowsShown(3)).toEqual([ACME.name, SIDE_PROJECT.name, ACME_LABS.name]);
  const tiles = rowTiles(switcher);
  await waitFor(() => expect(pictureShownIn(tiles[2])).toMatch(/^blob:/));

  expect(pictureShownIn(tiles[0])).toBe(pictureShownIn(controlTile()));
  expect([pictureShownIn(tiles[1]), tiles[1]?.textContent]).toEqual([undefined, 'S']);
  expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }, { path: LABS_PICTURE_PATH }]);
  await expectAccessible(switcher);
});

test('workspaces_022_a_rows_tile_shows_the_first_letter_in_capitals_while_its_picture_is_read_where_the_window_couldnt_draw_it_and_where_it_has_none', async () => {
  const side: WorkspaceItem = { ...SIDE_PROJECT, name: 'side project' };
  const answering = [answersHeld, picturesUndocumented];
  for (const answerPictures of answering) {
    const shell = shellReplying(workspacesRead(side, LABS_PICTURED));
    answerPictures(shell);
    await drawControl(shell);
    const switcher = await openSwitcher();
    expect(await rowsShown(2)).toEqual(['side project', ACME_LABS.name]);
    await waitFor(() => expect(shell.inputsOf('picture')).toEqual([{ path: LABS_PICTURE_PATH }]));
    await settled();

    const tiles = rowTiles(switcher);
    expect(tiles.map((tile) => [pictureShownIn(tile), tile?.textContent])).toEqual([
      [undefined, 'S'],
      [undefined, 'A'],
    ]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_022_the_switcher_opened_again_shows_its_rows_pictures_with_no_read_again', async () => {
  const shell = shellReplying(workspacesRead(ACME_PICTURED, LABS_PICTURED));
  picturesOfPaths(shell);
  await drawControl(shell, ACME_PICTURED);
  const first = await openSwitcher();
  await waitFor(() => expect(pictureShownIn(within(first).getAllByRole('option')[1])).toMatch(/^blob:/));
  const shown = pictureShownIn(within(first).getAllByRole('option')[1]);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  const again = await openSwitcher();
  expect(await rowsShown(2)).toEqual([ACME.name, ACME_LABS.name]);

  expect(pictureShownIn(within(again).getAllByRole('option')[1])).toBe(shown);
  expect(shell.inputsOf('picture')).toEqual([{ path: WORKSPACE_PICTURE_PATH }, { path: LABS_PICTURE_PATH }]);
});

test(
  'workspaces_022_a_read_again_that_gives_the_open_workspace_another_picture_has_the_control_show_it',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies(LIST, workspacesRead(ACME_PICTURED));
    shell.replies(BY_ID, workspaceRead(ACME, { picture_url: NEW_PICTURE_PATH }));
    picturesOfPaths(shell);
    await startTheWindow();
    await waitFor(() => expect(pictureShownIn(controlTile())).toMatch(/^blob:/));
    const first = pictureShownIn(controlTile());

    await act(() => shell.frame(workspaceUpdated(ACME.id)));

    await waitFor(() =>
      expect(shell.inputsOf('picture')).toEqual([
        { path: WORKSPACE_PICTURE_PATH },
        { path: NEW_PICTURE_PATH },
      ]),
    );
    await waitFor(() => expect(pictureShownIn(controlTile())).not.toBe(first));
    expect(pictureShownIn(controlTile())).toMatch(/^blob:/);
  },
);

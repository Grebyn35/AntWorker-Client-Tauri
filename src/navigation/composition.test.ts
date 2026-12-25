import { screen, waitFor } from '@testing-library/dom';
import { expect, test } from 'vitest';
import { read, signedIn } from '../../tests/window/start';
import { chooseInTheSwitcher, control } from '../../tests/window/switcher';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { ACME, SIDE_PROJECT, workspacesRead } from '../../tests/window/window_frame_reads';

test('navigation_018_the_composition_file_gives_the_window_s_frame_the_open_workspaces_key_so_another_opens_at_its_top', async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies('GET /v1/workspaces', workspacesRead(ACME, SIDE_PROJECT));
  await startTheWindow();
  await waitFor(() => expect(control()).toBeDefined());
  screen.getByRole('main').scrollTop = 300;

  await chooseInTheSwitcher(SIDE_PROJECT.name);

  expect(screen.getByRole('main').scrollTop).toBe(0);
});

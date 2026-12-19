import { screen, within } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { ACME, workspacesRead } from '../../tests/window/frame_reads';
import { removeStandInShell } from '../../tests/window/shell';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';

afterEach(removeStandInShell);

/** The sidebar of the window's frame, once the frame shows. */
async function sidebar(): Promise<HTMLElement> {
  await screen.findByRole('button', { name: 'Olivia Owner, account menu' });
  const aside = document.querySelector('aside');
  if (aside === null) {
    throw new Error('the window shows no sidebar');
  }
  return aside;
}

test('workspaces_002_the_workspaces_control_shows_the_open_workspaces_name', IMPORT_BOUND, async () => {
  shellOfTheWindow(read(), signedIn);

  await startTheWindow();

  const control = within(await sidebar()).getByRole('button', { name: ACME.name });
  expect(control.dataset.placeholder).toBeUndefined();
  expect(within(await sidebar()).queryByRole('button', { name: 'No workspace' })).toBeNull();
});

test(
  'workspaces_002_where_no_workspace_is_open_the_control_is_the_placeholder_no_workspace',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.replies('GET /v1/workspaces', workspacesRead());

    await startTheWindow();

    const control = within(await sidebar()).getByRole('button', { name: 'No workspace' });
    expect(control.dataset.placeholder).toBe('true');
  },
);

test('workspaces_003_where_no_workspace_is_open_the_column_shows_no_workspace', IMPORT_BOUND, async () => {
  const shell = shellOfTheWindow(read(), signedIn);
  shell.replies('GET /v1/workspaces', workspacesRead());

  await startTheWindow();
  await sidebar();

  const column = screen.getByRole('main');
  expect(within(column).getByRole('heading', { level: 1, name: "You're not in a workspace" })).toBeDefined();
  expect(within(column).getByText('Ask the person who runs this to add you to a workspace.')).toBeDefined();
});

test('workspaces_003_where_a_workspace_is_open_the_column_shows_no_no_workspace', IMPORT_BOUND, async () => {
  shellOfTheWindow(read(), signedIn);

  await startTheWindow();
  await sidebar();

  expect(screen.queryByRole('heading', { name: "You're not in a workspace" })).toBeNull();
});

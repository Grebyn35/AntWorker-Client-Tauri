import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { expectAccessible, testPage } from '../../tests/window/page';
import { removeStandInShell, StandInShell } from '../../tests/window/shell';
import { start } from './index';

afterEach(removeStandInShell);

/** Starts the window's code on a stand-in for the shell that answers the status with `ready`. */
function started(ready: { version: string } | null): { shell: StandInShell; root: HTMLElement } {
  const shell = new StandInShell();
  shell.answer('update_status', () => ready);
  shell.answer('log', () => null);
  const { page, root } = testPage();
  start(page, root);
  return { shell, root };
}

test('shell_015_no_line_shows_while_no_update_is_ready', async () => {
  const { shell, root } = started(null);

  await shell.sentTimes('update_status', 1);

  expect(screen.queryByText('A new version is ready.')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('');
  await expectAccessible(root);
});

test('shell_015_an_update_that_is_ready_at_the_start_shows_the_line_and_its_button', async () => {
  const { root } = started({ version: '1.5.0' });

  expect(await screen.findByText('A new version is ready.')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Restart to update' })).toBeDefined();
  await expectAccessible(root);
});

test('shell_015_an_update_that_gets_ready_later_shows_the_line_and_its_button', async () => {
  const { shell } = started(null);
  await shell.sentTimes('update_status', 1);

  await shell.send('update_ready', { version: '1.5.0' });

  expect(await screen.findByText('A new version is ready.')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Restart to update' })).toBeDefined();
});

test('shell_015_a_screen_reader_hears_the_version_as_a_status_and_not_the_line', async () => {
  started({ version: '1.5.0' });

  const line = await screen.findByText('A new version is ready.');

  expect(screen.getByRole('status').textContent).toContain('Version 1.5.0 is ready');
  expect(line.getAttribute('aria-hidden')).toBe('true');
});

test('shell_016_a_press_asks_the_shell_to_restart', async () => {
  const { shell } = started({ version: '1.5.0' });
  shell.answer('restart_to_update', () => new Promise(() => {}));

  await userEvent.click(await screen.findByRole('button', { name: 'Restart to update' }));

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
});

test('shell_016_a_second_press_while_the_restart_is_under_way_asks_nothing_more', async () => {
  const { shell } = started({ version: '1.5.0' });
  shell.answer('restart_to_update', () => new Promise(() => {}));
  const button = await screen.findByRole('button', { name: 'Restart to update' });

  await userEvent.click(button);
  await userEvent.click(button);

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
});

test('shell_016_a_restart_that_failed_takes_a_press_again', async () => {
  const { shell } = started({ version: '1.5.0' });
  shell.answer('restart_to_update', () => Promise.reject(new Error('install_failed')));
  const button = await screen.findByRole('button', { name: 'Restart to update' });

  await userEvent.click(button);
  await shell.sentTimes('restart_to_update', 1);
  await userEvent.click(button);

  await shell.sentTimes('restart_to_update', 2);
  expect(screen.getByText('A new version is ready.')).toBeDefined();
});

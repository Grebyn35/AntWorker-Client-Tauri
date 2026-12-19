import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { expectAccessible } from '../../tests/window/page';
import { removeStandInShell, type StandInShell, startOnStandIn } from '../../tests/window/shell';
import { showUpdateLine } from './index';

afterEach(removeStandInShell);

/**
 * Shows the line on a stand-in for the shell that answers the status with `ready`, once `arrange`
 * has arranged the stand-in.
 */
const started = (ready: { version: string } | null, arrange?: (shell: StandInShell) => void) =>
  startOnStandIn((_page, root) => showUpdateLine(root), ready, arrange);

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

test('shell_015_an_update_that_is_ready_at_the_start_shows_the_line_where_the_window_can_t_listen_for_the_message', async () => {
  started({ version: '1.5.0' }, (shell) => shell.refuse('plugin:event|listen'));

  expect(await screen.findByText('A new version is ready.')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Restart to update' })).toBeDefined();
});

test('shell_015_an_update_that_gets_ready_later_shows_the_line_and_its_button', async () => {
  const { shell, root } = started(null);
  await shell.sentTimes('update_status', 1);

  await shell.send('update_ready', { version: '2.3.4' });

  expect(await screen.findByText('A new version is ready.')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Restart to update' })).toBeDefined();
  expect(screen.getByRole('status').textContent).toContain('Version 2.3.4 is ready');
  await expectAccessible(root);
});

test('shell_015_the_status_stays_in_the_page_while_it_takes_its_words', async () => {
  const { shell, root } = started(null);
  await shell.sentTimes('update_status', 1);
  const status = screen.getByRole('status');
  const removed: Node[] = [];
  const watching = new MutationObserver((changes) => {
    for (const change of changes) {
      removed.push(...change.removedNodes);
    }
  });
  watching.observe(root, { childList: true });

  await shell.send('update_ready', { version: '1.5.0' });
  await screen.findByText('A new version is ready.');

  watching.disconnect();
  expect(removed).not.toContain(status);
  expect(screen.getByRole('status')).toBe(status);
});

test('shell_015_a_screen_reader_hears_the_version_as_a_status_and_not_the_line', async () => {
  started({ version: '1.5.0' });

  const line = await screen.findByText('A new version is ready.');

  expect(screen.getByRole('status').textContent).toContain('Version 1.5.0 is ready');
  expect(line.getAttribute('aria-hidden')).toBe('true');
});

test('shell_016_a_press_asks_the_shell_to_restart', async () => {
  const { shell, root } = started({ version: '1.5.0' });
  shell.answer('restart_to_update', () => new Promise(() => {}));

  await userEvent.click(await screen.findByRole('button', { name: 'Restart to update' }));

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  await expectAccessible(root);
});

test('shell_016_a_second_press_while_the_restart_is_under_way_asks_nothing_more', async () => {
  const { shell } = started({ version: '1.5.0' });
  shell.answer('restart_to_update', () => new Promise(() => {}));
  const button = await screen.findByRole('button', { name: 'Restart to update' });

  await userEvent.click(button);
  await userEvent.click(button);

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
});

test('shell_016_the_shell_saying_again_that_the_update_is_ready_gives_no_press_during_the_restart', async () => {
  const { shell } = started({ version: '1.5.0' });
  shell.answer('restart_to_update', () => new Promise(() => {}));
  await userEvent.click(await screen.findByRole('button', { name: 'Restart to update' }));

  await shell.send('update_ready', { version: '1.5.0' });
  await userEvent.click(screen.getByRole('button', { name: 'Restart to update' }));

  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
});

test('shell_016_a_restart_that_failed_takes_a_press_again', async () => {
  const { shell, root } = started({ version: '1.5.0' });
  shell.answer('restart_to_update', () => Promise.reject(new Error('install_failed')));
  const button = await screen.findByRole('button', { name: 'Restart to update' });

  await userEvent.click(button);
  await shell.sentTimes('restart_to_update', 1);
  await userEvent.click(button);

  await shell.sentTimes('restart_to_update', 2);
  expect(screen.getByText('A new version is ready.')).toBeDefined();
  await expectAccessible(root);
});

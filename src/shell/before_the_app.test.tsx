import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { draw, settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, tabTo, toastOf } from '../../tests/window/page';
import {
  columnOf,
  heardUnder,
  restartThatFails,
  screenBeforeTheApp,
  updateShell,
} from '../../tests/window/update';
import { Spinner } from '../components';
import { BeforeTheApp, HeldUpdate } from './index';

afterEach(undrawAndRemoveStandInShell);

/** The link `Restart to update`, once it shows. */
const restartLink = () => screen.findByRole('link', { name: 'Restart to update' });

test('shell_015_no_line_shows_while_no_update_is_ready', async () => {
  const shell = updateShell(null);
  const { root } = draw(screenBeforeTheApp());

  await shell.sentTimes('update_status', 1);

  expect(screen.queryByText('A new version is ready.')).toBeNull();
  expect(screen.queryByRole('link')).toBeNull();
  expect(heardUnder().textContent).toBe('');
  await expectAccessible(root);
});

test('shell_015_an_update_that_is_ready_shows_the_line_and_its_link_under_the_panel', async () => {
  updateShell({ version: '1.5.0' });
  const { root } = draw(screenBeforeTheApp());

  const link = await restartLink();

  const line = link.closest('p');
  const column = columnOf();
  const panel = screen.getByRole('heading', { name: 'Sign in' }).parentElement;
  expect(column.firstElementChild).toBe(panel);
  expect(column.lastElementChild).toBe(line);
  expect(screen.getByText('A new version is ready.').closest('p')).toBe(line);
  expect(panel?.contains(link)).toBe(false);
  await expectAccessible(root);
});

test('shell_015_the_line_shows_under_what_the_column_before_the_app_holds_such_as_the_start_up_screen_s_spinner', async () => {
  updateShell({ version: '1.5.0' });
  const { root } = draw(
    <HeldUpdate>
      <BeforeTheApp>
        <Spinner size="lg" aria-label="Starting" />
      </BeforeTheApp>
    </HeldUpdate>,
  );

  const link = await restartLink();

  const spinner = screen.getByRole('status', { name: 'Starting' });
  const column = link.closest('p')?.parentElement;
  expect(column?.firstElementChild?.contains(spinner)).toBe(true);
  expect(column?.lastElementChild).toBe(link.closest('p'));
  await expectAccessible(root);
});

test('shell_015_an_update_that_gets_ready_later_shows_the_line_and_its_link', async () => {
  const shell = updateShell(null);
  const { root } = draw(screenBeforeTheApp());
  await shell.sentTimes('update_status', 1);

  await shell.send('update_ready', { version: '2.3.4' });

  expect(await restartLink()).toBeDefined();
  expect(screen.getByText('A new version is ready.')).toBeDefined();
  expect(heardUnder().textContent).toBe('Version 2.3.4 is ready');
  await expectAccessible(root);
});

test('shell_015_the_status_stays_under_the_panel_while_it_takes_its_words', async () => {
  const shell = updateShell(null);
  draw(screenBeforeTheApp());
  await shell.sentTimes('update_status', 1);
  const status = heardUnder();
  const removed: Node[] = [];
  const watching = new MutationObserver((changes) => {
    for (const change of changes) {
      removed.push(...change.removedNodes);
    }
  });
  watching.observe(columnOf(), { childList: true });

  await shell.send('update_ready', { version: '1.5.0' });
  await restartLink();

  watching.disconnect();
  expect(removed).not.toContain(status);
  expect(heardUnder()).toBe(status);
});

test('shell_015_a_screen_reader_hears_the_version_as_a_status_and_not_the_line_s_words', async () => {
  updateShell({ version: '1.5.0' });
  draw(screenBeforeTheApp());

  const link = await restartLink();

  const status = heardUnder();
  expect(status.textContent).toBe('Version 1.5.0 is ready');
  expect(screen.getByText('A new version is ready.').getAttribute('aria-hidden')).toBe('true');
  expect(status.contains(link)).toBe(false);
  expect(link.closest('[aria-hidden="true"]')).toBeNull();
});

test('shell_016_a_press_asks_for_the_restart_and_the_link_takes_no_press_while_it_is_under_way', async () => {
  const shell = updateShell({ version: '1.5.0' });
  const { root } = draw(screenBeforeTheApp());
  const link = await restartLink();

  await userEvent.click(link);
  await userEvent.click(link);

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  expect(link.getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByText('A new version is ready.')).toBeDefined();
  await expectAccessible(root);
});

test('shell_016_enter_on_the_link_asks_for_the_restart', async () => {
  const shell = updateShell({ version: '1.5.0' });
  draw(screenBeforeTheApp());
  await tabTo(await restartLink());

  await userEvent.keyboard('{Enter}');

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
});

test('shell_016_the_shell_saying_again_that_the_update_is_ready_gives_the_link_no_press_while_the_restart_is_under_way', async () => {
  const shell = updateShell({ version: '1.5.0' });
  draw(screenBeforeTheApp());
  await userEvent.click(await restartLink());

  await shell.send('update_ready', { version: '1.5.0' });
  await userEvent.click(await restartLink());

  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
});

test('shell_016_a_restart_that_failed_shows_the_toast_and_the_line_whose_link_takes_a_press_again', async () => {
  const shell = updateShell({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  const { root } = draw(screenBeforeTheApp());
  const link = await restartLink();
  await userEvent.click(link);

  fail();

  const failed = await waitFor(() => toastOf("Couldn't install the update"));
  expect(
    within(failed).getByText('The app is still on version 1.4.2. Press Restart to try again.'),
  ).toBeDefined();
  await waitFor(() => expect(link.getAttribute('aria-disabled')).toBeNull());
  expect(screen.getByText('A new version is ready.')).toBeDefined();
  expect(heardUnder().textContent).toBe('Version 1.5.0 is ready');
  await userEvent.click(link);
  expect(shell.inputsOf('restart_to_update')).toHaveLength(2);
  await expectAccessible(root);
});

test('shell_016_once_a_restart_failed_focus_goes_to_the_link_where_the_page_s_body_holds_it', async () => {
  const shell = updateShell({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  draw(screenBeforeTheApp());
  const link = await restartLink();
  await tabTo(link);
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(link.getAttribute('aria-disabled')).toBe('true'));
  link.blur();
  expect(document.activeElement).toBe(document.body);

  fail();

  await waitFor(() => expect(document.activeElement).toBe(link));
});

test('shell_016_where_no_restart_failed_focus_stays_on_the_page_s_body_as_another_screen_draws_the_line', async () => {
  updateShell({ version: '1.5.0' });
  const { redraw } = draw(screenBeforeTheApp('Sign in'));
  await restartLink();
  expect(document.activeElement).toBe(document.body);

  redraw(screenBeforeTheApp('Verify your email'));

  expect(await restartLink()).toBe(within(columnOf('Verify your email')).getByRole('link'));
  await settled();
  expect(document.activeElement).toBe(document.body);
});

test('shell_016_once_a_restart_failed_focus_that_is_on_another_control_stays_there', async () => {
  const shell = updateShell({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  draw(screenBeforeTheApp());
  const link = await restartLink();
  await userEvent.click(link);
  const other = screen.getByRole('button', { name: 'Continue' });
  other.focus();

  fail();

  await waitFor(() => expect(link.getAttribute('aria-disabled')).toBeNull());
  await settled();
  expect(document.activeElement).toBe(other);
});

import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { draw, settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { expectAccessible, expectInOrder, tabTo, toastOf, tooltip } from '../../tests/window/page';
import type { StandInShell } from '../../tests/window/shell';
import { holdingRestarts, restartLink, restartThatFails } from '../../tests/window/update';
import {
  accountMenuOf,
  heardOf,
  ofTheLine,
  startWindowFrameTest,
  toAccount,
  windowFrameOf,
  windowFrameProps,
  windowFrameShell,
} from '../../tests/window/window_frame';
import { HeldUpdate, Panel, Toasts } from '../shell';
import { showChosen } from './chosen';
import { WindowFrame } from './window_frame';

beforeEach(startWindowFrameTest);
afterEach(undrawAndRemoveStandInShell);

/** The window's frame of the workspace Acme and the account of Olivia Owner, with the region of the toasts. */
function windowFrame() {
  return (
    <>
      {windowFrameOf()}
      <Toasts />
    </>
  );
}

/**
 * A stand-in for the shell that answers the window's frame (`windowFrameShell`), with `ready` as
 * the ready update of the update that the window holds, and holds each restart under way
 * (`holdingRestarts`).
 */
function shellOfTheWindowFrame(ready: { version: string } | null): StandInShell {
  return holdingRestarts(windowFrameShell(), ready);
}

/** The button `Restart`, once it shows. */
function restartButton(): Promise<HTMLElement> {
  return screen.findByRole('button', { name: 'Restart' });
}

test('navigation_010_while_no_update_is_ready_the_sidebar_shows_no_line', async () => {
  const shell = shellOfTheWindowFrame(null);
  const { root } = draw(windowFrame());

  await shell.sentTimes('update_status', 1);

  expect(screen.queryByText('Update ready')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Restart' })).toBeNull();
  expect(heardOf('update').textContent).toBe('');
  await expectAccessible(root);
});

test('navigation_010_an_update_that_the_window_holds_shows_the_line_under_the_sections_above_the_account', async () => {
  shellOfTheWindowFrame({ version: '1.5.0' });
  const { root } = draw(windowFrame());

  const restart = await restartButton();

  const line = screen.getByText('Update ready');
  const sidebar = screen.getByRole('complementary', { name: 'Sidebar' });
  expectInOrder(
    within(sidebar).getByRole('navigation', { name: 'Every workspace' }),
    line,
    restart,
    within(sidebar).getByRole('button', { name: accountMenuOf() }),
  );
  expect(line.closest('.sidebar__line')?.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
  expect(line.closest('.motion-fade-in')).not.toBeNull();
  await expectAccessible(root);
});

test('navigation_010_an_update_that_the_shell_says_is_ready_later_shows_the_line_which_fades_in', async () => {
  const shell = shellOfTheWindowFrame(null);
  draw(windowFrame());
  await shell.sentTimes('update_status', 1);
  expect(ofTheLine('update', '.motion-fade-in')).toBeNull();

  await shell.send('update_ready', { version: '2.3.4' });

  expect((await restartButton()).closest('.motion-fade-in')).not.toBeNull();
  expect(screen.getByText('Update ready')).toBeDefined();
  expect(heardOf('update').textContent).toBe('Version 2.3.4 is ready');
});

test('navigation_010_the_account_sidebar_shows_the_line_above_the_account', async () => {
  shellOfTheWindowFrame({ version: '1.5.0' });
  draw(windowFrame());
  await restartButton();

  await toAccount();

  const sidebar = await screen.findByRole('complementary', { name: 'Account sidebar' });
  const restart = within(sidebar).getByRole('button', { name: 'Restart' });
  const account = within(sidebar).getByRole('navigation', { name: 'Account' });
  expectInOrder(account, restart, within(sidebar).getByRole('button', { name: accountMenuOf() }));
  expect(within(sidebar).getByText('Update ready')).toBeDefined();
});

test('navigation_010_the_line_fades_in_once_and_not_again_as_the_sidebar_folds_or_shows_account', async () => {
  shellOfTheWindowFrame({ version: '1.5.0' });
  draw(windowFrame());
  const fading = (await restartButton()).closest('.motion-fade-in');
  expect(fading).not.toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' });
  expect(ofTheLine('update', '.motion-fade-in')).toBe(fading);
  await toAccount();
  await screen.findByRole('complementary', { name: 'Account sidebar' });

  expect((await restartButton()).closest('.motion-fade-in')).toBe(fading);
});

test('navigation_011_a_screen_reader_hears_the_version_as_a_status_and_not_the_line_s_words', async () => {
  shellOfTheWindowFrame({ version: '1.5.0' });
  draw(windowFrame());

  await restartButton();

  expect(heardOf('update').textContent).toBe('Version 1.5.0 is ready');
  expect(screen.getByText('Update ready').closest('[aria-hidden="true"]')).not.toBeNull();
});

test('navigation_011_the_status_is_in_the_window_s_frame_before_it_says_anything', async () => {
  const shell = shellOfTheWindowFrame(null);
  draw(windowFrame());
  await shell.sentTimes('update_status', 1);
  const status = heardOf('update');

  await shell.send('update_ready', { version: '1.5.0' });
  await restartButton();

  expect(heardOf('update')).toBe(status);
  expect(status.textContent).toBe('Version 1.5.0 is ready');
});

test('navigation_011_on_the_rail_the_line_is_its_icon_as_a_button_with_the_tooltip_restart_to_update', async () => {
  shellOfTheWindowFrame({ version: '1.5.0' });
  showChosen(window, { theme: 'system', sidebar_folded: true });
  const { root } = draw(windowFrame());

  const button = await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' });

  expect(screen.queryByText('Update ready')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Restart' })).toBeNull();
  expect(button.querySelector('svg')).not.toBeNull();
  expect(heardOf('update').textContent).toBe('Version 1.5.0 is ready');
  await tabTo(button);
  expect(tooltip()).toBe('Restart to update');
  await expectAccessible(root);
});

test('navigation_012_a_press_of_restart_asks_for_the_restart_and_the_line_says_it_is_restarting', async () => {
  const shell = shellOfTheWindowFrame({ version: '1.5.0' });
  const { root } = draw(windowFrame());

  await userEvent.click(await restartButton());

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  const restarting = await screen.findByText('Restarting to update', { selector: '[aria-hidden="true"]' });
  const line = restarting.closest('.sidebar__line') as HTMLElement;
  expect(within(line).getByRole('status', { hidden: true })).toBeDefined();
  expect(within(line).queryByRole('button')).toBeNull();
  expect(screen.queryByText('Update ready')).toBeNull();
  expect(heardOf('update').textContent).toBe('Restarting to update');
  await expectAccessible(root);
});

/** Presses `key` on `Restart` of the line of an update that is ready, from the keyboard, and gives the stand-in. */
async function restartKey(key: string): Promise<StandInShell> {
  const shell = shellOfTheWindowFrame({ version: '1.5.0' });
  draw(windowFrame());
  await tabTo(await restartButton());
  await userEvent.keyboard(key);
  return shell;
}

test('navigation_012_enter_on_restart_asks_for_the_restart', async () => {
  const shell = await restartKey('{Enter}');

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  expect(heardOf('update').textContent).toBe('Restarting to update');
});

test('navigation_012_space_on_restart_asks_for_the_restart', async () => {
  const shell = await restartKey(' ');

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  expect(heardOf('update').textContent).toBe('Restarting to update');
});

test('navigation_012_on_the_rail_a_press_asks_for_the_restart_and_the_rail_shows_the_spinner_alone', async () => {
  const shell = shellOfTheWindowFrame({ version: '1.5.0' });
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(windowFrame());

  await userEvent.click(await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' }));

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  await waitFor(() => expect(heardOf('update').textContent).toBe('Restarting to update'));
  const line = ofTheLine('update', '.sidebar__line') as HTMLElement;
  expect(line.children).toHaveLength(1);
  expect(within(line).getByRole('status', { hidden: true })).toBeDefined();
  expect(line.textContent).toBe('');
  expect(screen.queryByRole('button', { name: /Restart/ })).toBeNull();
});

/** Presses `key` on the rail's button of an update that is ready, from the keyboard, and gives the stand-in. */
async function railKey(key: string): Promise<StandInShell> {
  const shell = shellOfTheWindowFrame({ version: '1.5.0' });
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(windowFrame());
  await tabTo(await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' }));
  await userEvent.keyboard(key);
  return shell;
}

test('navigation_012_enter_on_the_rail_s_button_asks_for_the_restart', async () => {
  const shell = await railKey('{Enter}');

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  expect(heardOf('update').textContent).toBe('Restarting to update');
});

test('navigation_012_space_on_the_rail_s_button_asks_for_the_restart', async () => {
  const shell = await railKey(' ');

  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
  expect(heardOf('update').textContent).toBe('Restarting to update');
});

/**
 * Draws a screen before the app inside the update that the window holds, and gives what draws the
 * window's frame in its place, inside the same update.
 */
function drawBeforeTheApp(): () => void {
  const { redraw } = draw(
    <HeldUpdate>
      <Panel>
        <h1>Can't reach the server</h1>
      </Panel>
    </HeldUpdate>,
  );
  return () =>
    redraw(
      <HeldUpdate>
        <WindowFrame {...windowFrameProps()} />
      </HeldUpdate>,
    );
}

test('navigation_012_a_restart_that_the_line_before_the_app_asked_for_shows_restarting_in_the_window_s_frame_with_no_button', async () => {
  const shell = shellOfTheWindowFrame({ version: '1.5.0' });
  const drawWindowFrame = drawBeforeTheApp();
  await userEvent.click(await restartLink());

  drawWindowFrame();

  expect(await screen.findByText('Restarting to update', { selector: '[aria-hidden="true"]' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Restart' })).toBeNull();
  expect(heardOf('update').textContent).toBe('Restarting to update');
  expect(shell.inputsOf('restart_to_update')).toHaveLength(1);
});

test('navigation_013_a_line_drawn_where_no_restart_failed_takes_no_focus', async () => {
  shellOfTheWindowFrame({ version: '1.5.0' });
  const drawWindowFrame = drawBeforeTheApp();
  await restartLink();

  drawWindowFrame();

  await restartButton();
  expect(document.activeElement).toBe(document.body);
});

test('navigation_013_a_restart_that_failed_shows_the_toast_and_the_line_again_whose_button_takes_a_press', async () => {
  const shell = shellOfTheWindowFrame({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  const { root } = draw(windowFrame());
  await userEvent.click(await restartButton());
  await screen.findByText('Restarting to update', { selector: '[aria-hidden="true"]' });

  fail();

  const failed = await waitFor(() => toastOf("Couldn't install the update"));
  expect(
    within(failed).getByText('The app is still on version 1.4.2. Press Restart to try again.'),
  ).toBeDefined();
  expect(await restartButton()).toBeDefined();
  expect(screen.getByText('Update ready')).toBeDefined();
  expect(screen.queryByText('Restarting to update', { selector: '[aria-hidden="true"]' })).toBeNull();
  expect(heardOf('update').textContent).toBe('Version 1.5.0 is ready');
  await userEvent.click(await restartButton());
  expect(screen.getByText('Restarting to update', { selector: '[aria-hidden="true"]' })).toBeDefined();
  expect(shell.inputsOf('restart_to_update')).toHaveLength(2);
  await expectAccessible(root);
});

test('navigation_013_once_a_restart_pressed_by_the_keyboard_failed_focus_goes_to_restart', async () => {
  const shell = shellOfTheWindowFrame({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  draw(windowFrame());
  await tabTo(await restartButton());
  await userEvent.keyboard('{Enter}');
  await screen.findByText('Restarting to update', { selector: '[aria-hidden="true"]' });
  expect(document.activeElement).toBe(document.body);

  fail();

  const restart = await restartButton();
  await waitFor(() => expect(document.activeElement).toBe(restart));
});

test('navigation_013_once_a_restart_pressed_by_the_keyboard_on_the_rail_failed_focus_goes_to_its_button', async () => {
  const shell = shellOfTheWindowFrame({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  showChosen(window, { theme: 'system', sidebar_folded: true });
  draw(windowFrame());
  await tabTo(await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' }));
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(heardOf('update').textContent).toBe('Restarting to update'));
  expect(document.activeElement).toBe(document.body);

  fail();

  const button = await screen.findByRole('button', { name: 'Restart to update to version 1.5.0' });
  await waitFor(() => expect(document.activeElement).toBe(button));
});

test('navigation_013_once_a_restart_failed_focus_that_is_on_another_control_stays_there', async () => {
  const shell = shellOfTheWindowFrame({ version: '1.5.0' });
  const fail = restartThatFails(shell);
  draw(windowFrame());
  await userEvent.click(await restartButton());
  const collapse = screen.getByRole('button', { name: 'Collapse sidebar' });
  await tabTo(collapse);

  fail();

  await screen.findByRole('button', { name: 'Restart' });
  await settled();
  expect(document.activeElement).toBe(collapse);
});

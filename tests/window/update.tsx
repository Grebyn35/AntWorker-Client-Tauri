// What the window tests of the update that the window holds share (TEST-07): what the stand-in for
// the shell answers its asks, a screen before the app inside it, the line's link and its status
// that a screen reader hears, how a test reads that the line stands under what a screen before the
// app shows, a restart that fails when the test says, and that screen drawn with no update ready,
// with one, and with its restart under way.

import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect } from 'vitest';
import { HeldUpdate, Panel, Toasts } from '../../src/shell';
import { draw } from './draw';
import { deferred } from './page';
import { type StandInShell, shellTakingLines } from './shell';

/**
 * Has `shell` answer the ask for the ready update of the update that the window holds with `ready`
 * (SHELL-080), and the ask for the version that runs, which the toast of a restart that failed and
 * the account menu show, with `1.4.2` (SHELL-075, SHELL-076).
 */
export function answerTheUpdate(shell: StandInShell, ready: { version: string } | null): void {
  shell.answer('update_status', () => ready);
  shell.answer('version', () => '1.4.2');
}

/**
 * Has `shell` answer the update's asks as {@link answerTheUpdate} does with `ready`, and hold each
 * restart under way, and gives `shell`.
 */
export function holdingRestarts(shell: StandInShell, ready: { version: string } | null): StandInShell {
  answerTheUpdate(shell, ready);
  shell.answer('restart_to_update', () => new Promise(() => undefined));
  return shell;
}

/**
 * A stand-in for the shell that takes each line of the log, and answers the update's asks, with
 * `ready`, and holds each restart, as {@link holdingRestarts} has it.
 */
export function updateShell(ready: { version: string } | null): StandInShell {
  return holdingRestarts(shellTakingLines(), ready);
}

/** The link `Restart to update` of the line under a screen before the app, once it shows. */
export function restartLink(): Promise<HTMLElement> {
  return screen.findByRole('link', { name: 'Restart to update' });
}

/**
 * Fails unless the line that says an update is ready shows under the panel, or the spinner, that
 * holds `shown`: the line, which holds {@link restartLink}'s link, is the last of the column whose
 * first holds `shown`.
 */
export async function expectLineUnder(shown: HTMLElement): Promise<void> {
  const line = (await restartLink()).closest('p');
  const column = line?.parentElement;
  expect(column?.lastElementChild).toBe(line);
  expect(column?.firstElementChild?.contains(shown)).toBe(true);
}

/**
 * A screen before the app, the panel with the heading `heading` and the button `Continue`, inside
 * the update that the window holds, as the window's composition file draws every screen, with the
 * region of the toasts.
 */
export function screenBeforeTheApp(heading = 'Sign in') {
  return (
    <>
      <HeldUpdate>
        <Panel key={heading}>
          <h1>{heading}</h1>
          <button type="button">Continue</button>
        </Panel>
      </HeldUpdate>
      <Toasts />
    </>
  );
}

/** The column of the screen before the app whose heading is `heading`, which holds its panel and the line under it. */
export function columnOf(heading = 'Sign in'): HTMLElement {
  const column = screen.getByRole('heading', { name: heading }).parentElement?.parentElement;
  if (column === null || column === undefined) {
    throw new Error(`the heading ${heading} stands in no column`);
  }
  return column;
}

/** The status that a screen reader hears of the update, under the panel of the screen whose heading is `heading`. */
export function heardUnder(heading = 'Sign in'): HTMLElement {
  return within(columnOf(heading)).getByRole('status');
}

/** Makes the shell's restart fail once the function that it gives is called. */
export function restartThatFails(shell: StandInShell): () => void {
  let fail = (): void => undefined;
  shell.answer('restart_to_update', () => {
    const restart = deferred<never>();
    fail = () => restart.reject(new Error('install_failed'));
    return restart.promise;
  });
  return () => act(() => fail());
}

/**
 * Draws {@link screenBeforeTheApp} on an {@link updateShell} with no update ready, and waits until the
 * window has asked which one is. Gives the stand-in, and what `draw` gives.
 */
export async function drawnWithNoUpdate() {
  const shell = updateShell(null);
  const drawn = draw(screenBeforeTheApp());
  await shell.sentTimes('update_status', 1);
  return { shell, ...drawn };
}

/**
 * Draws {@link screenBeforeTheApp} on an {@link updateShell} with the update 1.5.0 ready, and waits
 * until the line shows. Gives the stand-in, the line's link, and what `draw` gives.
 */
export async function drawnWithAnUpdate() {
  const shell = updateShell({ version: '1.5.0' });
  const drawn = draw(screenBeforeTheApp());
  return { shell, link: await restartLink(), ...drawn };
}

/**
 * Draws a screen before the app with the line, as {@link drawnWithAnUpdate} does, and presses its
 * link, whose restart is under way until `fail`, which this gives beside what `drawnWithAnUpdate`
 * gives, makes it fail ({@link restartThatFails}).
 */
export async function drawnRestarting() {
  const drawn = await drawnWithAnUpdate();
  const fail = restartThatFails(drawn.shell);
  await userEvent.click(drawn.link);
  return { ...drawn, fail };
}

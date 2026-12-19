// What the window tests of the update that the window holds share (TEST-07): a stand-in for the
// shell that answers its ask, a screen before the app inside it, the line's status that a screen
// reader hears, and a restart that fails when the test says.

import { screen, within } from '@testing-library/dom';
import { act } from 'react';
import { HeldUpdate, Panel, Toasts } from '../../src/shell';
import { type StandInShell, shellTakingLines } from './shell';

/**
 * A stand-in for the shell that takes each line of the log, answers the ask for the ready update
 * with `ready`, and the version that runs with `1.4.2`, and holds each restart under way.
 */
export function updateShell(ready: { version: string } | null): StandInShell {
  const shell = shellTakingLines();
  shell.answer('update_status', () => ready);
  shell.answer('version', () => '1.4.2');
  shell.answer('restart_to_update', () => new Promise(() => undefined));
  return shell;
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
  shell.answer(
    'restart_to_update',
    () =>
      new Promise((_done, failed) => {
        fail = () => failed(new Error('install_failed'));
      }),
  );
  return () => act(() => fail());
}

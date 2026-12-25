// What the window tests of the reference of a refusal's trace ID and of the buttons that copy share:
// the reference that the window quotes, the line of the toast of a refusal that quotes it, a button
// that copies on a page that the test drew, or that it has this file draw, and the steps that show
// that a press of a button that copies has the shell copy its value and says `Copied` for 2 seconds
// after each copy, and that a copy that fails leaves the button as it was and shows the toast that
// says so, which stays until it is closed, as SHELL-061 says of the button `Copy reference` of a
// toast, SHELL-066 and SHELL-069 say of the line's and the note's by citing it, and SHELL-068 says of
// `CopyButton`, with the accessibility check of what holds the button while it says `Copied`, and of
// the region of the toasts once a copy failed (UI-11), and the steps that show that a button drawn
// again with another value copies that value.

import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { expect } from 'vitest';
import { moveClock, personWithClock } from './clock';
import { draw } from './draw';
import { expectAccessible, expectToastToGoOnceClosed, toastOf } from './page';
import { type StandInShell, shellTakingLines, TRACE_ID } from './shell';

/** The first 6 characters of the stand-in's trace ID, as the window quotes them. */
export const REFERENCE = TRACE_ID.slice(0, 6);

/**
 * The line of the toast of a request that the API refused, but for a refusal of SHELL-064, which
 * quotes {@link REFERENCE} (SHELL-059).
 */
export const NOTHING_CHANGED = `Nothing was changed. Try again, or quote reference ${REFERENCE}.`;

/** A button that copies a value, on the page that a test drew. */
export interface CopyingButton {
  /** The stand-in for the shell that the page is drawn on. */
  readonly shell: StandInShell;
  /** A person whose clock the test moves, as `personWithClock` gave one before the page was drawn. */
  readonly person: ReturnType<typeof personWithClock>;
  /** What gives the element that holds the button, read anew at each step. */
  readonly holder: () => HTMLElement;
  /** The button's words. */
  readonly words: string;
  /** The command by which the window asks the shell for the copy: `copy_secret` for a secret (SHELL-071), and `copy` where none is given. */
  readonly command?: 'copy' | 'copy_secret';
}

/**
 * Draws what `show` draws, on a stand-in for the shell that takes each line of the log, as a person
 * whose clock the test moves, and gives the button `words` in what `holder` gives.
 */
export function copyingButton(show: () => void, holder: () => HTMLElement, words: string): CopyingButton {
  const shell = shellTakingLines();
  const person = personWithClock();
  show();
  return { shell, person, holder, words };
}

/**
 * Has the shell take each copy, presses `button`, and presses it again a second later. Fails unless
 * the shell was asked to copy `value` at each press, by the button's command, the button says
 * `Copied` after the first, and until 2 seconds have passed since the second, and then its words
 * again, and unless what holds the button passes the accessibility check while it says `Copied`.
 */
export async function expectPressToCopy(button: CopyingButton, value: string): Promise<void> {
  const { shell, person, holder, words, command = 'copy' } = button;
  shell.answer(command, () => null);

  await person.click(within(holder()).getByRole('button', { name: words }));

  expect(shell.inputsOf(command)).toEqual([{ text: value }]);
  expect(within(holder()).getByRole('button', { name: 'Copied' })).toBeDefined();
  await expectAccessible(holder());
  moveClock(1_000);
  await person.click(within(holder()).getByRole('button', { name: 'Copied' }));
  expect(shell.inputsOf(command)).toEqual([{ text: value }, { text: value }]);
  moveClock(1_999);
  expect(within(holder()).getByRole('button', { name: 'Copied' })).toBeDefined();
  moveClock(1);
  expect(within(holder()).getByRole('button', { name: words })).toBeDefined();
}

/** The trace ID of a refusal other than the stand-in's, {@link TRACE_ID}. */
export const OTHER_TRACE_ID = '0af7651916cd43dd8448eb211c80319c';

/**
 * Draws `node` of `first`, on a stand-in for the shell that takes each copy, then `node` of `second`
 * in its place, and presses the button `words`. Fails unless the shell was asked to copy `copied`,
 * the value that `second` gives the button, alone.
 */
export async function expectTheValueDrawnLastToBeCopied<T>(
  node: (value: T) => ReactNode,
  first: T,
  second: T,
  words: string,
  copied: string,
): Promise<void> {
  const shell = shellTakingLines();
  shell.answer('copy', () => null);
  const { redraw } = draw(node(first));
  redraw(node(second));

  await userEvent.click(screen.getByRole('button', { name: words }));

  expect(shell.inputsOf('copy')).toEqual([{ text: copied }]);
}

/**
 * Presses `Copy reference` in what `holder` gives, once `show` has drawn it ({@link copyingButton}),
 * as {@link expectPressToCopy} does, and fails unless the shell was asked to copy the whole of
 * {@link TRACE_ID} at each press.
 */
export async function expectCopyReferenceToCopy(show: () => void, holder: () => HTMLElement): Promise<void> {
  await expectPressToCopy(copyingButton(show, holder, 'Copy reference'), TRACE_ID);
}

/**
 * Has the shell refuse each copy, and presses `button`. Fails unless the button keeps its words, the
 * toast `title` shows with the line `Nothing was changed. Try again.`, and stays, the region of the
 * toasts passes the accessibility check then, and the toast goes once it is closed, as
 * {@link expectToastToGoOnceClosed} reads it.
 */
export async function expectFailedCopy(button: CopyingButton, title: string): Promise<void> {
  const { shell, person, holder, words, command = 'copy' } = button;
  shell.refuse(`plugin:shell|${command}`);

  await person.click(within(holder()).getByRole('button', { name: words }));
  moveClock(60_000);

  expect(within(holder()).getByRole('button', { name: words })).toBeDefined();
  const failed = toastOf(title);
  expect(within(failed).getByText('Nothing was changed. Try again.')).toBeDefined();
  await expectAccessible(screen.getByRole('region'));
  await expectToastToGoOnceClosed(person, title);
}

/**
 * Presses `Copy reference` in what `holder` gives, once `show` has drawn it ({@link copyingButton}),
 * as {@link expectFailedCopy} does, and fails as it does, with the toast
 * `Couldn't copy the reference`.
 */
export async function expectFailedCopyOfTheReference(
  show: () => void,
  holder: () => HTMLElement,
): Promise<void> {
  await expectFailedCopy(copyingButton(show, holder, 'Copy reference'), "Couldn't copy the reference");
}

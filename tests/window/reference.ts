// What the window tests of the reference of a refusal's trace ID and of the button `Copy reference`
// share: the reference that the window quotes, the line of the toast of a refusal that quotes it,
// and the steps that show that a press of the button copies the whole of a refusal's trace ID and
// says `Copied` for 2 seconds, and that a copy that fails leaves the button as it was and shows the
// toast that says so, which stays until it is closed, as SHELL-061 says of the button of a toast,
// and SHELL-066 and SHELL-069 say of the line's and the note's by citing it, with the
// accessibility check of what holds the button while it says `Copied`, and of the region of the
// toasts once a copy failed (UI-11).

import { screen, within } from '@testing-library/dom';
import { expect } from 'vitest';
import { expectAccessible, expectToastToGoOnceClosed, moveClock, personWithClock, toastOf } from './page';
import { shellTakingLines, TRACE_ID } from './shell';

/** The first 6 characters of the stand-in's trace ID, as the window quotes them. */
export const REFERENCE = TRACE_ID.slice(0, 6);

/**
 * The line of the toast of a request that the API refused, but for a refusal of SHELL-064, which
 * quotes {@link REFERENCE} (SHELL-059).
 */
export const NOTHING_CHANGED = `Nothing was changed. Try again, or quote reference ${REFERENCE}.`;

/**
 * Draws what `show` draws, on a stand-in for the shell that takes each copy, as a person whose
 * clock the test moves, and presses `Copy reference` in what `holder` gives, which holds the
 * button. Fails unless the shell was asked to copy the whole of {@link TRACE_ID}, the button says
 * `Copied` until 2 seconds have passed, and then `Copy reference` again, and unless what `holder`
 * gives passes the accessibility check while the button says `Copied`.
 */
export async function expectCopyReferenceToCopy(show: () => void, holder: () => HTMLElement): Promise<void> {
  const shell = shellTakingLines();
  shell.answer('copy', () => null);
  const person = personWithClock();
  show();

  await person.click(within(holder()).getByRole('button', { name: 'Copy reference' }));

  expect(shell.inputsOf('copy')).toEqual([{ text: TRACE_ID }]);
  expect(within(holder()).getByRole('button', { name: 'Copied' })).toBeDefined();
  await expectAccessible(holder());
  moveClock(1_999);
  expect(within(holder()).getByRole('button', { name: 'Copied' })).toBeDefined();
  moveClock(1);
  expect(within(holder()).getByRole('button', { name: 'Copy reference' })).toBeDefined();
}

/**
 * Draws what `show` draws, on a stand-in for the shell that refuses each copy, as a person whose
 * clock the test moves, and presses `Copy reference` in what `holder` gives, which holds the
 * button. Fails unless the button stays `Copy reference`, the toast `Couldn't copy the reference`
 * shows with the line `Nothing was changed. Try again.`, and stays, the region of the toasts passes
 * the accessibility check then, and the toast goes once it is closed, as
 * {@link expectToastToGoOnceClosed} reads it.
 */
export async function expectFailedCopyOfTheReference(
  show: () => void,
  holder: () => HTMLElement,
): Promise<void> {
  const shell = shellTakingLines();
  shell.refuse('plugin:shell|copy');
  const person = personWithClock();
  show();

  await person.click(within(holder()).getByRole('button', { name: 'Copy reference' }));
  moveClock(60_000);

  expect(within(holder()).getByRole('button', { name: 'Copy reference' })).toBeDefined();
  const failed = toastOf("Couldn't copy the reference");
  expect(within(failed).getByText('Nothing was changed. Try again.')).toBeDefined();
  await expectAccessible(screen.getByRole('region'));
  await expectToastToGoOnceClosed(person, "Couldn't copy the reference");
}

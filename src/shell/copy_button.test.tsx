import { screen, within } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible, moveClock, personWithClock } from '../../tests/window/page';
import { removeStandInShell, shellTakingLines } from '../../tests/window/shell';
import { CopyButton, Toasts } from './index';

afterEach(removeStandInShell);

/** A value that an area offers to copy, as an authenticator's key. */
const VALUE = 'JBSWY3DPEHPK3PXP';

/** The title of the toast of a copy of {@link VALUE} that failed, in the words of the button. */
const FAILED = "Couldn't copy the key";

/** Draws the button that copies {@link VALUE} as `Copy key`, beside the region of the toasts. */
function shown() {
  return draw(
    <>
      <CopyButton value={VALUE} failedTitle={FAILED} size="sm">
        Copy key
      </CopyButton>
      <Toasts />
    </>,
  );
}

test('shell_068_a_press_copies_the_value_and_the_button_says_copied_for_2_seconds', async () => {
  const shell = shellTakingLines();
  shell.answer('copy', () => null);
  const person = personWithClock();
  const { root } = shown();

  await person.click(screen.getByRole('button', { name: 'Copy key' }));

  expect(shell.inputsOf('copy')).toEqual([{ text: VALUE }]);
  expect(shell.inputsOf('copy_secret')).toEqual([]);
  expect(screen.getByRole('button', { name: 'Copied' })).toBeDefined();
  await expectAccessible(root);
  moveClock(1_999);
  expect(screen.getByRole('button', { name: 'Copied' })).toBeDefined();
  moveClock(1);
  expect(screen.getByRole('button', { name: 'Copy key' })).toBeDefined();
});

test('shell_068_a_button_of_a_secret_asks_the_shell_to_copy_it_as_a_secret', async () => {
  const shell = shellTakingLines();
  shell.answer('copy', () => null);
  shell.answer('copy_secret', () => null);
  const person = personWithClock();
  draw(
    <CopyButton value={VALUE} secret failedTitle={FAILED} size="sm">
      Copy key
    </CopyButton>,
  );

  await person.click(screen.getByRole('button', { name: 'Copy key' }));

  expect(shell.inputsOf('copy_secret')).toEqual([{ text: VALUE }]);
  expect(shell.inputsOf('copy')).toEqual([]);
  expect(screen.getByRole('button', { name: 'Copied' })).toBeDefined();
});

test('shell_068_a_copy_that_fails_leaves_the_button_as_it_was_and_shows_the_toast_of_its_title', async () => {
  const shell = shellTakingLines();
  shell.refuse('plugin:shell|copy');
  const person = personWithClock();
  shown();

  await person.click(screen.getByRole('button', { name: 'Copy key' }));
  moveClock(60_000);

  expect(screen.getByRole('button', { name: 'Copy key' })).toBeDefined();
  const failed = within(screen.getByRole('region')).getByText(FAILED).closest('[data-slot="toast"]');
  if (!(failed instanceof HTMLElement)) {
    throw new Error('no toast holds the title of the copy that failed');
  }
  expect(within(failed).getByText('Nothing was changed. Try again.')).toBeDefined();
});

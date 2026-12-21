import { screen } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible, personWithClock } from '../../tests/window/page';
import {
  expectFailedCopy,
  expectPressToCopy,
  expectTheValueDrawnLastToBeCopied,
} from '../../tests/window/reference';
import { removeStandInShell, shellTakingLines } from '../../tests/window/shell';
import { CopyButton, Toasts } from './index';

afterEach(removeStandInShell);

/** A value that an area offers to copy, as an authenticator's key. */
const VALUE = 'JBSWY3DPEHPK3PXP';

/** The title of the toast of a copy of {@link VALUE} that failed, in the words of the button. */
const FAILED = "Couldn't copy the key";

/** The button that copies `value` as `Copy key`, beside the region of the toasts. */
function button(value: string) {
  return (
    <>
      <CopyButton value={value} failedTitle={FAILED} size="sm">
        Copy key
      </CopyButton>
      <Toasts />
    </>
  );
}

/** Draws {@link button} of {@link VALUE}. */
function shown() {
  return draw(button(VALUE));
}

test('shell_068_a_press_copies_the_value_and_the_button_says_copied_for_2_seconds', async () => {
  // The element that the button is drawn in, once the helper has drawn it, before it reads the button.
  let root = document.body;

  const shell = await expectPressToCopy(
    () => {
      root = shown().root;
    },
    () => root,
    'Copy key',
    VALUE,
  );

  expect(shell.inputsOf('copy_secret')).toEqual([]);
});

test('shell_068_a_button_of_a_secret_asks_the_shell_to_copy_it_as_a_secret', async () => {
  const shell = shellTakingLines();
  shell.answer('copy', () => null);
  shell.answer('copy_secret', () => null);
  const person = personWithClock();
  const { root } = draw(
    <CopyButton value={VALUE} secret failedTitle={FAILED} size="sm">
      Copy key
    </CopyButton>,
  );

  await person.click(screen.getByRole('button', { name: 'Copy key' }));

  expect(shell.inputsOf('copy_secret')).toEqual([{ text: VALUE }]);
  expect(shell.inputsOf('copy')).toEqual([]);
  expect(screen.getByRole('button', { name: 'Copied' })).toBeDefined();
  await expectAccessible(root);
});

test('shell_068_a_copy_that_fails_leaves_the_button_as_it_was_and_shows_the_toast_of_its_title', async () => {
  await expectFailedCopy(shown, () => document.body, 'Copy key', FAILED);
});

test('shell_068_a_button_drawn_again_with_another_value_copies_that_value', async () => {
  await expectTheValueDrawnLastToBeCopied(button, VALUE, 'KRSXG5DSNFXGOZLS', 'Copy key', 'KRSXG5DSNFXGOZLS');
});

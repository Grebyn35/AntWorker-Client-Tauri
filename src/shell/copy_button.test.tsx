import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { draw } from '../../tests/window/draw';
import { deferred } from '../../tests/window/page';
import {
  copyingButton,
  expectFailedCopy,
  expectPressToCopy,
  expectTheValueDrawnLastToBeCopied,
} from '../../tests/window/reference';
import { shellTakingLines } from '../../tests/window/shell';
import { Modal } from '../components';
import { CopyButton, Toasts } from './index';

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
  // The element that the button is drawn in, once the helper has drawn it, before the button is read.
  let root = document.body;

  const button = copyingButton(
    () => {
      root = shown().root;
    },
    () => root,
    'Copy key',
  );

  await expectPressToCopy(button, VALUE);

  expect(button.shell.inputsOf('copy_secret')).toEqual([]);
});

test('shell_068_a_button_of_a_secret_asks_the_shell_to_copy_it_as_a_secret', async () => {
  const shell = shellTakingLines();
  const person = personWithClock();
  const { root } = draw(
    <CopyButton value={VALUE} secret failedTitle={FAILED} size="sm">
      Copy key
    </CopyButton>,
  );

  await expectPressToCopy(
    { shell, person, holder: () => root, words: 'Copy key', command: 'copy_secret' },
    VALUE,
  );

  expect(shell.inputsOf('copy')).toEqual([]);
});

test('shell_068_a_copy_that_fails_leaves_the_button_as_it_was_and_shows_the_toast_of_its_title', async () => {
  await expectFailedCopy(
    copyingButton(shown, () => document.body, 'Copy key'),
    FAILED,
  );
});

test('shell_068_a_button_drawn_again_with_another_value_copies_that_value', async () => {
  await expectTheValueDrawnLastToBeCopied(button, VALUE, 'KRSXG5DSNFXGOZLS', 'Copy key', 'KRSXG5DSNFXGOZLS');
});

test('shell_068_a_screen_reader_hears_the_copy_as_a_status_also_from_a_dialog_until_the_button_says_its_words_again_or_goes', async () => {
  const shell = shellTakingLines();
  shell.answer('copy', () => null);
  const person = personWithClock();
  const inDialog = (shown: boolean) => (
    <>
      <Modal.Backdrop isOpen={shown}>
        <Modal.Container size="sm">
          <Modal.Dialog aria-label="A key">
            <CopyButton value={VALUE} failedTitle={FAILED}>
              Copy key
            </CopyButton>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
      <Toasts />
    </>
  );
  const { redraw } = draw(inDialog(true));
  const heard = () => screen.queryAllByRole('status').map((status) => status.textContent);
  expect(heard()).toEqual(['']);
  const copied = () => person.click(within(screen.getByRole('dialog')).getByRole('button'));

  await copied();
  expect(heard()).toEqual(['Copied']);
  moveClock(2_000);
  expect(heard()).toEqual(['']);
  await copied();
  redraw(inDialog(false));

  expect(heard()).toEqual(['']);
});

test('shell_068_a_screen_reader_hears_nothing_of_a_copy_that_ends_once_its_button_has_gone', async () => {
  const shell = shellTakingLines();
  const answer = deferred<null>();
  shell.answer('copy', () => answer.promise);
  const { redraw } = draw(button(VALUE));
  await userEvent.click(screen.getByRole('button', { name: 'Copy key' }));
  redraw(<Toasts />);

  await act(async () => answer.resolve(null));

  expect(shell.inputsOf('copy')).toHaveLength(1);
  expect(screen.getByRole('status').textContent).toBe('');
});

test('shell_068_a_screen_reader_hears_the_copy_of_the_button_that_copied_last_also_once_another_says_its_words_again_and_goes', async () => {
  const shell = shellTakingLines();
  shell.answer('copy', () => null);
  const person = personWithClock();
  const withKey = (shown: boolean) => (
    <>
      {shown ? (
        <CopyButton value={VALUE} failedTitle={FAILED}>
          Copy key
        </CopyButton>
      ) : null}
      <CopyButton value="123456" failedTitle={FAILED}>
        Copy code
      </CopyButton>
      <Toasts />
    </>
  );
  const { redraw } = draw(withKey(true));
  const heard = () => screen.getByRole('status').textContent;
  await person.click(screen.getByRole('button', { name: 'Copy key' }));
  moveClock(1_000);
  await person.click(screen.getByRole('button', { name: 'Copy code' }));

  moveClock(1_000);

  expect(screen.getByRole('button', { name: 'Copy key' })).toBeDefined();
  expect(heard()).toBe('Copied');
  redraw(withKey(false));
  expect(heard()).toBe('Copied');
  moveClock(1_000);
  expect(heard()).toBe('');
});

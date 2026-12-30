import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { closedFading, focusComesBackTo, withNoFrameDrawn } from '../../tests/window/controls';
import {
  cancelButton,
  ENDED,
  focusedControl,
  OTHERS,
  PROOF,
  passwordOf,
  proofAsked,
  sendOthers,
} from '../../tests/window/proof';

/** Closes the dialog, whose fade goes on, and gives focus to another control. Gives that control, and what ends the fade. */
async function fadingUnderAnother() {
  const { shell } = await proofAsked([]);
  shell.replies(OTHERS, PROOF, ENDED);
  const endTheFade = await closedFading(() => userEvent.keyboard('{Escape}'));
  act(() => passwordOf().blur());
  return { endTheFade, control: focusedControl() };
}

test('sign_in_030_focus_goes_back_to_what_held_it_as_the_dialog_opened_also_where_the_one_before_still_fades_out', async () => {
  const { endTheFade, control } = await fadingUnderAnother();

  sendOthers();
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
  await endTheFade();
  await userEvent.click(cancelButton());

  await focusComesBackTo(() => control);
});

test('sign_in_030_focus_goes_back_to_what_held_it_before_a_dialog_that_still_fades_out_with_it', async () => {
  const { shell, control } = await proofAsked([]);
  shell.replies(OTHERS, PROOF, ENDED);
  const endTheFade = await closedFading(() => userEvent.keyboard('{Escape}'));
  expect(document.activeElement).toBe(passwordOf());

  sendOthers();
  await waitFor(() => expect(shell.requestsOf(OTHERS)).toHaveLength(2));
  await endTheFade();
  await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
  await userEvent.keyboard('{Escape}');

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await focusComesBackTo(() => control);
});

test('sign_in_030_focus_goes_back_to_the_last_that_held_it_also_where_no_frame_is_drawn_while_the_next_is_open', async () => {
  const { endTheFade, control } = await fadingUnderAnother();

  await withNoFrameDrawn(async () => {
    sendOthers();
    await waitFor(() => expect(document.activeElement).toBe(passwordOf()));
    await endTheFade();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  await focusComesBackTo(() => control);
});

import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { focusComesBackTo } from '../../tests/window/controls';
import { toastOf } from '../../tests/window/page';
import { changeEmailLink, dialog, NEW_EMAIL, SEND_CODE } from '../../tests/window/profile';
import { addressChanged, dialogOverVerifyEmail } from '../../tests/window/profile_window';

test('sign_in_057_change_email_address_opens_the_dialog_over_the_screen_and_its_close_gives_the_focus_back', async () => {
  const shell = await dialogOverVerifyEmail();

  expect(within(dialog()).getByRole('heading', { name: 'Change email address' })).toBeDefined();
  await userEvent.keyboard('{Escape}');

  await focusComesBackTo(changeEmailLink);
  expect(screen.getByRole('heading', { name: 'Verify your email' })).toBeDefined();
  expect(shell.requestsOf(SEND_CODE)).toEqual([]);
});

test('sign_in_057_once_the_address_has_changed_the_session_owes_no_proof_and_the_app_opens', async () => {
  await addressChanged();

  expect(screen.queryByRole('heading', { name: 'Verify your email' })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(
    within(toastOf('Email address changed')).getByText(`You now sign in with ${NEW_EMAIL}.`),
  ).toBeDefined();
});

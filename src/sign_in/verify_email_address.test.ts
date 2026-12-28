import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { focusComesBackTo } from '../../tests/window/controls';
import { toastOf } from '../../tests/window/page';
import {
  CODE_SENT,
  CONFIRM_CHANGE,
  changeEmailLink,
  codeField,
  dialog,
  EMAIL_CHANGED,
  NEW_EMAIL,
  newEmailField,
  SEND_CODE,
  TYPED,
  TYPED_CODE,
} from '../../tests/window/profile';
import type { StandInShell } from '../../tests/window/shell';
import { owingTheProof, read, signedIn } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { accountControlShown } from '../../tests/window/window_frame';

/** Starts the window of a person whose account owes the proof of its address, and opens the dialog that changes it. */
async function dialogOpened(): Promise<StandInShell> {
  const shell = shellOfTheWindow(read(), owingTheProof, signedIn);
  await startTheWindow();
  await screen.findByRole('heading', { name: 'Verify your email' });
  await userEvent.click(changeEmailLink());
  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
  return shell;
}

/** Changes the address in the dialog that {@link dialogOpened} opens, and waits until the app shows. */
async function addressChanged(): Promise<StandInShell> {
  const shell = await dialogOpened();
  shell.replies(SEND_CODE, CODE_SENT);
  shell.replies(CONFIRM_CHANGE, EMAIL_CHANGED);
  await userEvent.keyboard(`${TYPED}{Enter}`);
  await waitFor(() => expect(document.activeElement).toBe(codeField()));
  await userEvent.keyboard(`${TYPED_CODE}{Enter}`);
  await accountControlShown();
  return shell;
}

test('sign_in_057_change_email_address_opens_the_dialog_over_the_screen_and_its_close_gives_the_focus_back', async () => {
  const shell = await dialogOpened();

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

test('profile_022_the_toast_of_the_new_address_goes_as_the_session_ends', async () => {
  const shell = await addressChanged();
  reduceMotion();
  expect(toastOf('Email address changed')).toBeDefined();

  await act(() => shell.send('session_ended', null));

  await screen.findByRole('heading', { name: 'Sign in' });
  expect(screen.queryByText('Email address changed')).toBeNull();
});

// What the window tests share that change the email address in the whole window (TEST-07): the dialog over
// Verify your email, and the change of the address in it, after which the app opens.

import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import {
  CODE_SENT,
  CONFIRM_CHANGE,
  changeEmailLink,
  codeField,
  EMAIL_CHANGED,
  newEmailField,
  SEND_CODE,
  TYPED,
  TYPED_CODE,
} from './profile';
import type { StandInShell } from './shell';
import { owingTheProof, read, signedIn } from './start';
import { shellOfTheWindow, startTheWindow } from './window';
import { accountControlShown } from './window_frame';

/** Starts the window of a person whose account owes the proof of its address, and opens the dialog that changes it. */
export async function dialogOverVerifyEmail(): Promise<StandInShell> {
  const shell = shellOfTheWindow(read(), owingTheProof, signedIn);
  await startTheWindow();
  await screen.findByRole('heading', { name: 'Verify your email' });
  await userEvent.click(changeEmailLink());
  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
  return shell;
}

/** Changes the address in the dialog that {@link dialogOverVerifyEmail} opens, and waits until the app shows. */
export async function addressChanged(): Promise<StandInShell> {
  const shell = await dialogOverVerifyEmail();
  shell.replies(SEND_CODE, CODE_SENT);
  shell.replies(CONFIRM_CHANGE, EMAIL_CHANGED);
  await userEvent.keyboard(`${TYPED}{Enter}`);
  await waitFor(() => expect(document.activeElement).toBe(codeField()));
  await userEvent.keyboard(`${TYPED_CODE}{Enter}`);
  await accountControlShown();
  return shell;
}

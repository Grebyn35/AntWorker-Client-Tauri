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
import type { Reply, SessionReply, StandInShell } from './shell';
import { owingTheProof, read, signedIn } from './start';
import { shellOfTheWindow, startTheWindow } from './window';
import { accountControlShown } from './window_frame';

/**
 * Starts the window of a person whose account owes the proof of its address, and opens the dialog that
 * changes it. Each later read of the session gives `later`.
 */
export async function dialogOverVerifyEmail(later: SessionReply = signedIn): Promise<StandInShell> {
  const shell = shellOfTheWindow(read(), owingTheProof, later);
  await startTheWindow();
  await screen.findByRole('heading', { name: 'Verify your email' });
  await userEvent.click(changeEmailLink());
  await waitFor(() => expect(document.activeElement).toBe(newEmailField()));
  return shell;
}

/** Types a code in the dialog that {@link dialogOverVerifyEmail} opens, with `later`, and sends the change, which gets `reply`. */
export async function changeSent(reply: Reply, later?: SessionReply): Promise<StandInShell> {
  const shell = await dialogOverVerifyEmail(later);
  shell.replies(SEND_CODE, CODE_SENT);
  shell.replies(CONFIRM_CHANGE, reply);
  await userEvent.keyboard(`${TYPED}{Enter}`);
  await waitFor(() => expect(document.activeElement).toBe(codeField()));
  await userEvent.keyboard(`${TYPED_CODE}{Enter}`);
  return shell;
}

/** Changes the address, as {@link changeSent} does, with `later`, and waits until the app shows. */
export async function addressChanged(later?: SessionReply): Promise<StandInShell> {
  const shell = await changeSent(EMAIL_CHANGED, later);
  await accountControlShown();
  return shell;
}
